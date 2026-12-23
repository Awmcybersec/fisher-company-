import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { FisheriesStore } from './server/db';
import { createApiRouter } from './server/routes';
import {
  corsMiddleware,
  createRateLimiter,
  requestLoggerMiddleware,
  securityHeadersMiddleware,
} from './server/security';
import { createConfiguredStore } from './server/storeFactory';
import type { IFisheriesStore } from './server/storeInterface';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getErrorDetails(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('400')) {
    return { status: 400, message: 'Gemini API key is invalid or rejected. Check Settings > Secrets.' };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return { status: 403, message: 'Gemini API access denied. Check Settings > Secrets.' };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return { status: 429, message: 'Gemini quota limit reached. Please try again later or upgrade billing in Settings > Secrets.' };
  }
  return { status: 500, message: raw || 'Failed to reach AI service.' };
}

export function createExpressApp(store?: IFisheriesStore) {
  const activeStore: IFisheriesStore = store ?? new FisheriesStore();
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1') {
    app.set('trust proxy', 1);
  }

  app.use(securityHeadersMiddleware(isProduction));
  app.use(corsMiddleware());
  app.use(requestLoggerMiddleware());
  app.use(express.json({ limit: '5mb' }));

  const globalApiLimit = Number(process.env.RATE_LIMIT_MAX || 240);
  app.use('/api', createRateLimiter({ name: 'api', windowMs: 60_000, max: globalApiLimit }));
  app.use('/api/auth/login', createRateLimiter({ name: 'auth_login', windowMs: 15 * 60_000, max: 30 }));
  app.use('/api/auth/register', createRateLimiter({ name: 'auth_register', windowMs: 15 * 60_000, max: 20 }));
  app.use('/api/auth/admin-claim', createRateLimiter({ name: 'admin_claim', windowMs: 15 * 60_000, max: 10 }));
  app.use('/api/auth/request-reset', createRateLimiter({ name: 'auth_reset', windowMs: 15 * 60_000, max: 10 }));
  app.use('/api/payments/submit', createRateLimiter({ name: 'payment_submit', windowMs: 15 * 60_000, max: 30 }));

  app.get('/api/health', async (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    try {
      const bootstrap = await activeStore.getBootstrapStatus();
      res.json({
        ok: true,
        aiConfigured: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
        ...bootstrap,
      });
    } catch {
      res.status(503).json({ ok: false, error: 'Storage health check failed.' });
    }
  });

  app.get('/api/health/ready', async (_req, res) => {
    const ping = await activeStore.ping();
    res.status(ping.ok ? 200 : 503).json({
      ok: ping.ok,
      driver: ping.driver,
      latencyMs: ping.latencyMs,
      ...(ping.error ? { error: ping.error } : {}),
    });
  });

  app.use('/api', createApiRouter(activeStore));

  // 1. AI Match Explanations — strictly grounded in provided verified matches
  app.post('/api/ai/match-insights', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI explanations.',
      });
    }

    const { language = 'en', userRole, matches } = req.body ?? {};
    if (!Array.isArray(matches) || matches.length === 0) {
      return res.status(400).json({ error: 'No verified matches supplied for analysis.' });
    }

    const trimmedMatches = matches.slice(0, 6).map((m) => ({
      matchId: String(m.matchId ?? ''),
      species: String(m.species ?? ''),
      location: String(m.location ?? ''),
      listingLocation: String(m.listingLocation ?? ''),
      availableKg: Number(m.availableKg ?? 0),
      requestedKg: Number(m.requestedKg ?? 0),
      pricePerKgUsd: Number(m.pricePerKgUsd ?? 0),
      maxPriceUsd: m.maxPriceUsd !== undefined ? Number(m.maxPriceUsd) : null,
      score: Number(m.score ?? 0),
      factors: Array.isArray(m.factors) ? m.factors.slice(0, 6).map(String) : [],
      counterpartyName: String(m.counterpartyName ?? ''),
      availabilityStatus: String(m.availabilityStatus ?? ''),
    }));

    const langInstruction =
      language === 'so'
        ? 'Respond strictly in clear, natural Somali (Af-Soomaali).'
        : 'Respond strictly in clear, natural English.';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          `You are a Somali seafood marketplace analyst assisting a ${String(userRole || 'user')}. ` +
          `Only reference the verified numeric records provided in the input JSON. ` +
          `Never invent prices, weights, fish availability, suppliers, delivery times, or market forecasts. ` +
          `Clearly distinguish verified listing figures from practical next-step advice. ${langInstruction}`,
        input: `Explain why each verified match below is suitable or what to check before ordering. Return concise 1-2 sentence explanations per match and a brief 2-sentence overall recommendation.\n\n${JSON.stringify(trimmedMatches)}`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              caution: { type: 'string' },
              explanations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    matchId: { type: 'string' },
                    explanation: { type: 'string' },
                    nextStep: { type: 'string' },
                  },
                  required: ['matchId', 'explanation', 'nextStep'],
                },
              },
            },
            required: ['summary', 'caution', 'explanations'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'AI service returned an empty response.' });
      }
      return res.json({ data: JSON.parse(rawText) });
    } catch (err) {
      const details = getErrorDetails(err);
      return res.status(details.status).json({ error: details.message });
    }
  });

  // 2. Smart Fish Search — parses natural language query into marketplace filter parameters
  app.post('/api/ai/smart-search', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Standard filters remain fully active.',
      });
    }

    const { query = '', language = 'en', availableSpecies = [], availableLocations = [] } = req.body ?? {};
    const cleanQuery = String(query).trim();
    if (!cleanQuery) {
      return res.status(400).json({ error: 'Search query cannot be empty.' });
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'Convert a seafood marketplace search query (English or Somali) into structured filter fields. ' +
          'Match species/location only against the provided lists when possible; otherwise use null or empty string. ' +
          'Never invent prices or stock availability. ' +
          (language === 'so'
            ? 'Write the interpretation sentence in clear Somali.'
            : 'Write the interpretation sentence in clear English.'),
        input: JSON.stringify({
          query: cleanQuery,
          availableSpecies,
          availableLocations,
          categories: ['pelagic', 'reef', 'shellfish', 'crustacean', 'dried'],
        }),
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              keyword: { type: 'string' },
              category: { type: 'string' },
              location: { type: 'string' },
              maxPriceUsd: { type: 'number' },
              minQtyKg: { type: 'number' },
              interpretation: { type: 'string' },
            },
            required: ['keyword', 'category', 'location', 'interpretation'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'AI service returned an empty search response.' });
      }
      return res.json({ data: JSON.parse(rawText) });
    } catch (err) {
      const details = getErrorDetails(err);
      return res.status(details.status).json({ error: details.message });
    }
  });

  // 3. Market & Sales Summary — grounded strictly in real aggregated database metrics
  app.post('/api/ai/market-summary', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Numeric analytics above remain verified.',
      });
    }

    const { language = 'en', role = 'buyer', snapshot } = req.body ?? {};
    if (!snapshot || typeof snapshot !== 'object') {
      return res.status(400).json({ error: 'Verified database snapshot is required.' });
    }

    const langInstruction =
      language === 'so'
        ? 'Write strictly in clear, natural Somali (Af-Soomaali).'
        : 'Write strictly in clear, natural English.';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          `You summarize verified Somali seafood marketplace records for a ${String(role)}. ` +
          `Use ONLY the numbers provided in the snapshot JSON. Explicitly mention when sample size is small or demo data. ` +
          `Do NOT fabricate external Somalia market prices, historical trends not in the snapshot, or guaranteed demand forecasts. ` +
          langInstruction,
        input: JSON.stringify(snapshot),
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              observations: {
                type: 'array',
                items: { type: 'string' },
              },
              recommendations: {
                type: 'array',
                items: { type: 'string' },
              },
              dataNote: { type: 'string' },
            },
            required: ['headline', 'observations', 'recommendations', 'dataNote'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'AI service returned an empty summary response.' });
      }
      return res.json({ data: JSON.parse(rawText) });
    } catch (err) {
      const details = getErrorDetails(err);
      return res.status(details.status).json({ error: details.message });
    }
  });

  return app;
}

async function startServer() {
  const store = await createConfiguredStore();
  const app = createExpressApp(store);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Keep Vite client exports (updateStyle, removeStyle, createHotContext) intact
    // while preventing WebSocket connection errors when HMR is disabled.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed?.code) return next();
        const patched = transformed.code
          .replaceAll('await wsTransport.connect(handlers);', 'return;')
          .replaceAll(
            'ws.send(JSON.stringify(data));',
            'if (ws && ws.readyState === 1) ws.send(JSON.stringify(data));'
          );
        res.setHeader('Content-Type', 'application/javascript');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(JSON.stringify({ level: 'info', event: 'server_started', port: PORT, driver: store.driver, isProduction }));
  });

  const shutdown = async () => {
    httpServer.close(async () => {
      await store.close();
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Server startup failed:', err);
    process.exit(1);
  });
}
