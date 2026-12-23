import fs from 'fs';

const file = 'tests/postgres-adapter.test.ts';
let source = fs.readFileSync(file, 'utf8');

const oldBlock = `  it('enables SSL automatically for Supabase/managed PostgreSQL URLs', () => {
    const supa = buildPoolConfig('postgresql://user:pass@aws-0-eu-west-1.pooler.supabase.com:6543/postgres');
    assert.deepEqual(supa.ssl, { rejectUnauthorized: true });

    const local = buildPoolConfig('postgresql://postgres:postgres@localhost:5432/fisheries');
    assert.equal(local.ssl, false);
  });`;

const newBlock = `  it('enables SSL automatically for Supabase/managed PostgreSQL URLs', () => {
    const previousSsl = process.env.DATABASE_SSL;
    const previousRejectUnauthorized = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED;

    delete process.env.DATABASE_SSL;
    delete process.env.DATABASE_SSL_REJECT_UNAUTHORIZED;

    try {
      const supa = buildPoolConfig('postgresql://user:pass@aws-0-eu-west-1.pooler.supabase.com:6543/postgres');
      assert.deepEqual(supa.ssl, { rejectUnauthorized: true });

      const local = buildPoolConfig('postgresql://postgres:postgres@localhost:5432/fisheries');
      assert.equal(local.ssl, false);
    } finally {
      if (previousSsl === undefined) delete process.env.DATABASE_SSL;
      else process.env.DATABASE_SSL = previousSsl;

      if (previousRejectUnauthorized === undefined) delete process.env.DATABASE_SSL_REJECT_UNAUTHORIZED;
      else process.env.DATABASE_SSL_REJECT_UNAUTHORIZED = previousRejectUnauthorized;
    }
  });`;

if (!source.includes(oldBlock)) {
  console.error('ERROR: Expected test block not found. No changes made.');
  process.exit(1);
}

fs.writeFileSync(file, source.replace(oldBlock, newBlock), 'utf8');
console.log('SUCCESS: SSL test isolated from .env settings.');
