import { FisheriesStore } from './db';
import { PostgresFisheriesStore } from './postgresStore';
import type { IFisheriesStore } from './storeInterface';

export async function createConfiguredStore(): Promise<IFisheriesStore> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    const pgStore = new PostgresFisheriesStore({ connectionString: databaseUrl });
    const ping = await pgStore.ping();
    if (!ping.ok) {
      await pgStore.close();
      throw new Error(`Failed to connect to PostgreSQL (DATABASE_URL): ${ping.error || 'unknown error'}`);
    }
    await pgStore.initialize();
    console.log(JSON.stringify({ level: 'info', event: 'store_initialized', driver: 'postgresql', latencyMs: ping.latencyMs }));
    return pgStore;
  }

  const fileStore = new FisheriesStore();
  console.log(
    JSON.stringify({
      level: 'info',
      event: 'store_initialized',
      driver: 'file_atomic',
      note: 'DATABASE_URL not set; using server-side atomic JSON storage.',
    })
  );
  return fileStore;
}
