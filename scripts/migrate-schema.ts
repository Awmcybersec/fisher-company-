import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { buildPoolConfig } from '../server/postgresStore';

dotenv.config();

async function main() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error('Error: DATABASE_URL is not set. Provide your PostgreSQL/Supabase connection string in the environment.');
    process.exit(1);
  }

  const schemaPath = path.resolve(process.cwd(), 'docs/sql/001_initial_schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  const pool = new Pool(buildPoolConfig(databaseUrl));

  try {
    console.log('Checking PostgreSQL connectivity...');
    await pool.query('SELECT 1');

    const exists = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users') AS exists`
    );
    if (exists.rows[0]?.exists) {
      console.log('Schema already initialized (table public.users exists). Skipping 001_initial_schema.sql.');
      return;
    }

    console.log('Applying docs/sql/001_initial_schema.sql...');
    await pool.query(sql);
    console.log('PostgreSQL schema migration completed successfully.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Schema migration failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
