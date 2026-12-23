import 'dotenv/config';
import { Pool } from 'pg';
import { buildPoolConfig } from './server/postgresStore.ts';

async function main() {
  const pool = new Pool(buildPoolConfig(process.env.DATABASE_URL!));
  try {
    const result = await pool.query(
      'SELECT table_name FROM information_schema.tables WHERE table_schema = $1 AND table_type = $2 ORDER BY table_name',
      ['public', 'BASE TABLE']
    );
    console.log('EXISTING PUBLIC TABLES:');
    console.log(result.rows.length
      ? result.rows.map(row => row.table_name).join(', ')
      : 'NONE');
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error('DATABASE CHECK FAILED:', error.message);
  process.exitCode = 1;
});
