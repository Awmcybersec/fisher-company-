import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { Pool, PoolClient, QueryResult } from 'pg';
import { FisheriesStore, StoreError } from '../server/db';
import { PostgresFisheriesStore, buildPoolConfig } from '../server/postgresStore';
import { createExpressApp } from '../server';
import { auditSourceStore, toDeterministicUuid } from '../scripts/migrate-to-postgres';
import type { UserAccount } from '../src/types';

function makeFakePool(handler: (sql: string, params: unknown[]) => QueryResult | never): {
  pool: Pool;
  queries: Array<{ sql: string; params: unknown[] }>;
  events: string[];
} {
  const queries: Array<{ sql: string; params: unknown[] }> = [];
  const events: string[] = [];

  const run = async (sql: string, params: unknown[] = []) => {
    queries.push({ sql: sql.trim(), params });
    if (sql.trim() === 'BEGIN' || sql.trim() === 'COMMIT' || sql.trim() === 'ROLLBACK') {
      events.push(sql.trim());
      return { rows: [], rowCount: 0, command: sql.trim(), oid: 0, fields: [] } as QueryResult;
    }
    return handler(sql, params);
  };

  const client = {
    query: run,
    release: () => {
      events.push('RELEASE');
    },
  } as unknown as PoolClient;

  const pool = {
    query: run,
    connect: async () => client,
    end: async () => {
      events.push('END');
    },
  } as unknown as Pool;

  return { pool, queries, events };
}

describe('PostgreSQL Adapter (Simulated Pool), Migration Audit & Security Middleware', () => {
  it('enables SSL automatically for Supabase/managed PostgreSQL URLs', () => {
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
  });

  it('uses parameterized queries and maps unique tx_ref violation (23505) to HTTP 409 with ROLLBACK', async () => {
    const orderId = '11111111-1111-4111-8111-111111111111';
    const buyerId = '22222222-2222-4222-8222-222222222222';
    const { pool, queries, events } = makeFakePool((sql) => {
      if (sql.includes('SELECT * FROM orders WHERE id = $1')) {
        return {
          rows: [{ id: orderId, order_ref: 'AIF-2026-1', buyer_id: buyerId, total_payable: 210, currency: 'USD' }],
          rowCount: 1,
          command: 'SELECT',
          oid: 0,
          fields: [],
        } as QueryResult;
      }
      if (sql.includes('INSERT INTO payments')) {
        const err = Object.assign(new Error('duplicate key value violates unique constraint'), {
          code: '23505',
          constraint: 'uq_payments_tx_ref_upper',
        });
        throw err;
      }
      return { rows: [], rowCount: 0, command: '', oid: 0, fields: [] } as QueryResult;
    });

    const pgStore = new PostgresFisheriesStore({ pool, enableDemoSeed: false });
    const buyer: UserAccount = {
      id: buyerId,
      fullName: 'Buyer Test',
      email: 'b@test.so',
      phone: '+252615000001',
      passwordHash: '',
      role: 'buyer',
      businessName: 'Test Buyer',
      location: 'Mogadishu',
      bio: '',
      verified: true,
      accountStatus: 'active',
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    await assert.rejects(
      () =>
        pgStore.submitPayment(buyer, {
          orderId,
          evcSenderPhone: '+252615000001',
          txRef: 'DUP-REF-123',
          amountSent: 210,
        }),
      (err: unknown) => err instanceof StoreError && err.status === 409
    );

    assert.deepEqual(events, ['BEGIN', 'ROLLBACK', 'RELEASE']);
    const insertQuery = queries.find((q) => q.sql.includes('INSERT INTO payments'));
    assert(insertQuery);
    assert(insertQuery.sql.includes('$1') && !insertQuery.sql.includes('DUP-REF-123'));
  });

  it('locks rows with FOR UPDATE, enforces admin-only payment verification, and writes immutable audit log inside a transaction', async () => {
    const payId = '33333333-3333-4333-8333-333333333333';
    const orderId = '44444444-4444-4444-8444-444444444444';
    const listingId = '55555555-5555-4555-8555-555555555555';
    const buyerId = '66666666-6666-4666-8666-666666666666';
    const sellerId = '77777777-7777-4777-8777-777777777777';
    const adminId = '88888888-8888-4888-8888-888888888888';

    const { pool, queries, events } = makeFakePool((sql) => {
      if (sql.includes('FROM payments WHERE id = $1 FOR UPDATE')) {
        return {
          rows: [{ id: payId, order_id: orderId, buyer_id: buyerId, tx_ref: 'EVC-OK-1', amount_sent: 210, expected_amount: 210, currency: 'USD', status: 'payment_submitted' }],
          rowCount: 1, command: 'SELECT', oid: 0, fields: [],
        } as QueryResult;
      }
      if (sql.includes('FROM orders WHERE id = $1 FOR UPDATE')) {
        return {
          rows: [{ id: orderId, order_ref: 'AIF-2026-99', listing_id: listingId, buyer_id: buyerId, seller_id: sellerId, quantity_kg: 50, stock_deducted: false, status: 'payment_submitted' }],
          rowCount: 1, command: 'SELECT', oid: 0, fields: [],
        } as QueryResult;
      }
      if (sql.includes('UPDATE payments')) {
        return {
          rows: [{ id: payId, order_id: orderId, order_ref: 'AIF-2026-99', buyer_id: buyerId, evc_sender_phone: '+252615000001', tx_ref: 'EVC-OK-1', amount_sent: 210, expected_amount: 210, currency: 'USD', paid_at: new Date(), status: 'verified', admin_note: 'Confirmed', created_at: new Date(), updated_at: new Date() }],
          rowCount: 1, command: 'UPDATE', oid: 0, fields: [],
        } as QueryResult;
      }
      if (sql.includes('INSERT INTO payment_audit_logs')) {
        return {
          rows: [{ id: '99999999-9999-4999-8999-999999999999', payment_id: payId, order_id: orderId, order_ref: 'AIF-2026-99', tx_ref: 'EVC-OK-1', admin_id: adminId, admin_name: 'Admin', prev_status: 'payment_submitted', next_status: 'verified', amount_sent: 210, expected_amount: 210, currency: 'USD', note: 'Confirmed', created_at: new Date() }],
          rowCount: 1, command: 'INSERT', oid: 0, fields: [],
        } as QueryResult;
      }
      return { rows: [], rowCount: 0, command: '', oid: 0, fields: [] } as QueryResult;
    });

    const pgStore = new PostgresFisheriesStore({ pool, enableDemoSeed: false });
    const admin: UserAccount = {
      id: adminId,
      fullName: 'Admin',
      email: 'admin@test.so',
      phone: '+252610000001',
      passwordHash: '',
      role: 'admin',
      businessName: 'Desk',
      location: 'Mogadishu',
      bio: '',
      verified: true,
      accountStatus: 'active',
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    const res = await pgStore.adminReviewPayment(admin, payId, 'verified', 'Confirmed on statement');
    assert.equal(res.payment.status, 'verified');
    assert.equal(res.auditEntry.nextStatus, 'verified');
    assert.equal(Object.isFrozen(res.auditEntry), true);
    assert.deepEqual(events, ['BEGIN', 'COMMIT', 'RELEASE']);
    assert(queries.some((q) => q.sql.includes('INSERT INTO payment_audit_logs')));
  });

  it('produces deterministic UUIDs and detects migration integrity issues', () => {
    const idA = toDeterministicUuid('u_admin_1');
    const idB = toDeterministicUuid('u_admin_1');
    assert.equal(idA, idB);
    assert.match(idA, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);

    const badReport = auditSourceStore(
      {
        version: 3,
        adminClaimed: true,
        demoEnabled: false,
        users: [],
        listings: [],
        cartByUser: {},
        requests: [],
        orders: [
          {
            id: 'o_1',
            orderRef: 'AIF-1',
            listingId: 'missing_l',
            buyerId: 'missing_b',
            sellerId: 'missing_s',
            speciesSnapshot: 'Tuna',
            listingTitleSnapshot: 'Tuna',
            imageSnapshot: '',
            locationSnapshot: 'Mogadishu',
            quantityKg: 10,
            unitPrice: 4,
            currency: 'USD',
            subtotal: 40,
            deliveryFee: 10,
            totalPayable: 999, // intentional mismatch
            deliveryOption: 'local_delivery',
            deliveryNote: '',
            stockDeducted: false,
            status: 'processing', // intentional payment-gate violation
            paymentStatus: 'unpaid',
            history: [],
            isDemo: false,
            createdAt: '',
            updatedAt: '',
          },
        ],
        payments: [],
        paymentAuditLogs: [],
        businessPaymentSettings: {
          businessName: '',
          evcReceivingNumber: '',
          instructionsEn: '',
          instructionsSo: '',
          supportedCurrencies: ['USD'],
          sosPerUsdRate: 26000,
          verificationMethod: 'manual_admin',
          updatedAt: '',
          updatedBy: '',
        },
        conversations: [],
        messages: [],
        notifications: [],
        reports: [],
        resetTokens: [],
      },
      'virtual://store.json'
    );
    assert.equal(badReport.readyForMigration, false);
    assert(badReport.integrityIssues.length >= 4);
  });

  it('serves production security headers, readiness probe, and enforces rate limiting headers', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-fisheries-sec-'));
    const store = new FisheriesStore({ dataDir: tmpDir, enableDemoSeed: false });
    const app = createExpressApp(store);
    const server = app.listen(0, '127.0.0.1');
    await new Promise<void>((r) => server.once('listening', r));
    const addr = server.address();
    assert(addr && typeof addr === 'object');
    const url = `http://127.0.0.1:${addr.port}`;

    try {
      const ready = await fetch(`${url}/api/health/ready`);
      assert.equal(ready.status, 200);
      assert.equal(ready.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(ready.headers.get('x-frame-options'), 'DENY');
      assert(ready.headers.get('x-request-id'));
      assert(ready.headers.get('x-ratelimit-limit'));
      const json = (await ready.json()) as { ok: boolean; driver: string };
      assert.equal(json.ok, true);
      assert.equal(json.driver, 'file_atomic');
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
