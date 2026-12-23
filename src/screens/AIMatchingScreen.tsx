import React, { useMemo, useState } from 'react';
import { CheckCircle2, MessageSquare, ShoppingCart, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isBuyerRole, t } from '../i18n/translations';
import type { AIMatchInsightResponse } from '../types';
import { generateMatchesForUser } from '../utils/matching';
import { convertCurrency, formatMoney } from '../utils/pricing';
import { EmptyState, FishImage } from '../components/common/CommonUI';

export const AIMatchingScreen: React.FC = () => {
  const { db, currentUser, lang, navigate, openConversationWithUser } = useApp();

  const [aiResult, setAiResult] = useState<AIMatchInsightResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const sosRate = db.businessPaymentSettings.sosPerUsdRate;
  const actsAsBuyer = currentUser ? isBuyerRole(currentUser.role) && currentUser.role !== 'trader' : false;

  const matches = useMemo(() => {
    if (!currentUser) return [];
    return generateMatchesForUser(currentUser, db.listings, db.requests, db.users, sosRate);
  }, [currentUser, db.listings, db.requests, db.users, sosRate]);

  const handleGenerateAi = async () => {
    if (!currentUser || matches.length === 0) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const payload = matches.slice(0, 6).map((m) => ({
        matchId: m.matchId,
        species: m.listing.species,
        listingLocation: m.listing.location,
        location: m.request?.preferredLocation ?? currentUser.location,
        availableKg: m.listing.quantityKg,
        requestedKg: m.request?.quantityKg ?? 0,
        pricePerKgUsd: convertCurrency(m.listing.pricePerKg, m.listing.currency, 'USD', sosRate),
        maxPriceUsd: m.request
          ? convertCurrency(m.request.maxPrice, m.request.currency, 'USD', sosRate)
          : undefined,
        score: m.score,
        factors: m.factors.map((f) => `${f.labelEn}: ${f.summaryEn}`),
        counterpartyName: actsAsBuyer
          ? m.seller.businessName
          : m.buyer?.businessName ?? 'Prospective buyer',
        availabilityStatus: m.listing.status,
      }));

      const res = await fetch('/api/ai/match-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: lang,
          userRole: currentUser.role,
          matches: payload,
        }),
      });
      const json = (await res.json()) as { data?: AIMatchInsightResponse; error?: string };
      if (!res.ok || !json.data) {
        setAiError(json.error ?? 'Could not generate AI explanations.');
        return;
      }
      setAiResult(json.data);
    } catch {
      setAiError('Unable to reach server AI service. Verified numeric scores below remain accurate.');
    } finally {
      setAiLoading(false);
    }
  };

  if (!currentUser) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold text-[#073B5C] lg:text-3xl">{t(lang, 'aiMatchTitle')}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#4A6577]">{t(lang, 'aiMatchSub')}</p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerateAi()}
          disabled={aiLoading || matches.length === 0}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#073B5C] px-5 text-sm font-semibold text-white hover:bg-[#052A42] disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          <Sparkles className="h-4 w-4 text-[#20B8B0]" />
          <span>{aiLoading ? t(lang, 'generatingAi') : t(lang, 'generateAiInsights')}</span>
        </button>
      </div>

      {aiError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {aiError}
        </div>
      )}

      {aiResult && (
        <div className="rounded-2xl border border-[#20B8B0]/50 bg-white p-5 space-y-2">
          <p className="text-xs font-semibold text-[#087EAA]">{t(lang, 'aiGeneratedLabel')} · Gemini</p>
          <p className="text-sm leading-relaxed text-[#073B5C]">{aiResult.summary}</p>
          <p className="text-xs text-[#4A6577]">{aiResult.caution}</p>
        </div>
      )}

      {matches.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title={t(lang, 'noMatchesYet')}
          action={
            <button
              type="button"
              onClick={() => navigate(actsAsBuyer ? 'purchase_requests' : 'add_listing')}
              className="min-h-[44px] rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white cursor-pointer"
            >
              {actsAsBuyer ? t(lang, 'newRequestTitle') : t(lang, 'postNewCatch')}
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {matches.map((m) => {
            const aiEntry = aiResult?.explanations.find((e) => e.matchId === m.matchId);
            const contactTarget = actsAsBuyer ? m.seller : m.buyer;

            return (
              <article key={m.matchId} className="overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
                <div className="grid gap-4 p-5 lg:grid-cols-12 lg:items-start">
                  <div className="flex gap-4 lg:col-span-5">
                    <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F4F8FA]">
                      <FishImage src={m.listing.imageUrl} alt={m.listing.species} className="h-full w-full" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#087EAA]">{t(lang, 'verifiedDataLabel')}</p>
                      <h2 className="mt-0.5 font-bold text-[#073B5C]">{m.listing.species}</h2>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-[#4A6577]">
                        <span className="truncate">{contactTarget?.businessName ?? m.seller.businessName}</span>
                        {(contactTarget?.verified ?? m.seller.verified) && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#20B8B0]" />
                        )}
                      </p>
                      <p className="mt-1 font-mono text-xs text-[#073B5C] tabular-nums">
                        {formatMoney(m.listing.pricePerKg, m.listing.currency)}/kg · {m.listing.quantityKg} kg ·{' '}
                        {m.listing.location}
                      </p>
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#4A6577]">
                        {t(lang, 'verifiedScoreTitle')}
                      </span>
                      <span className="font-mono text-lg font-bold text-[#073B5C] tabular-nums">
                        {m.score}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F8FA]">
                      <div
                        className="h-full rounded-full bg-[#087EAA]"
                        style={{ width: `${Math.min(100, m.score)}%` }}
                      />
                    </div>
                    <p className="text-xs leading-relaxed text-[#4A6577]">
                      {lang === 'so' ? m.verifiedSummarySo : m.verifiedSummaryEn}
                    </p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 pt-1 text-[11px] text-[#4A6577] sm:grid-cols-3">
                      {m.factors.map((f) => (
                        <div key={f.key} className="flex items-center justify-between gap-1">
                          <span>{lang === 'so' ? f.labelSo : f.labelEn}</span>
                          <span className="font-mono font-semibold text-[#073B5C] tabular-nums">
                            {f.score}/{f.maxScore}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 lg:col-span-2 lg:flex-col">
                    <button
                      type="button"
                      onClick={() => navigate('product_detail', m.listing.id)}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#087EAA] px-3 text-xs font-semibold text-white hover:bg-[#066387] cursor-pointer"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      {lang === 'so' ? 'Eeg' : 'View'}
                    </button>
                    {contactTarget && contactTarget.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          const cid = await openConversationWithUser(
                            contactTarget.id,
                            `Match: ${m.listing.species}`,
                            m.listing.id
                          );
                          if (cid) navigate('messages', cid);
                        }}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DCE6EC] bg-white px-3 text-xs font-semibold text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[#087EAA]" />
                        {lang === 'so' ? 'Fariin' : 'Message'}
                      </button>
                    )}
                  </div>
                </div>

                {aiEntry && (
                  <div className="border-t border-[#DCE6EC] bg-[#F4F8FA] px-5 py-3.5 text-xs leading-relaxed text-[#073B5C]">
                    <span className="font-semibold text-[#087EAA]">{t(lang, 'aiGeneratedLabel')}:</span>{' '}
                    {aiEntry.explanation}{' '}
                    <span className="text-[#4A6577]">{aiEntry.nextStep}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
