import crypto from 'crypto';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import type { ServerStoreState } from '../server/db';
import { buildPoolConfig } from '../server/postgresStore';

dotenv.config();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Deterministic RFC-4122-style UUID v5-like hash so repeated migrations map IDs identically
export function toDeterministicUuid(rawId: string): string {
  if (UUID_RE.test(rawId)) return rawId.toLowerCase();
  const hex = crypto.createHash('sha256').update(`ai-fisheries:${rawId}`).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

export interface MigrationAuditReport {
  sourcePath: string;
  sourceCounts: Record<string, number>;
  integrityIssues: string[];
  readyForMigration: boolean;
  dryRun: boolean;
  targetCounts?: Record<string, number>;
  countsMatch?: boolean;
}

export function auditSourceStore(state: ServerStoreState, sourcePath: string): MigrationAuditReport {
  const issues: string[] = [];
  const userIds = new Set(state.users.map((u) => u.id));
  const listingIds = new Set(state.listings.map((l) => l.id));
  const orderIds = new Set(state.orders.map((o) => o.id));
  const paymentIds = new Set(state.payments.map((p) => p.id));

  const seenTx = new Set<string>();
  for (const p of state.payments) {
    const key = p.txRef.trim().toUpperCase();
    if (seenTx.has(key)) issues.push(`Duplicate payment txRef detected: ${key}`);
    seenTx.add(key);
    if (!orderIds.has(p.orderId)) issues.push(`Orphan payment ${p.id} references missing order ${p.orderId}`);
  }

  for (const l of state.listings) {
    if (!userIds.has(l.sellerId)) issues.push(`Orphan listing ${l.id} references missing seller ${l.sellerId}`);
  }

  for (const [userId, items] of Object.entries(state.cartByUser ?? {})) {
  if (!userIds.has(userId)) {
    issues.push(`Orphan cart references missing user ${userId}`);
  }

  for (const item of items) {
    if (!listingIds.has(item.listingId)) {
      issues.push(`Cart item ${item.id} references missing listing ${item.listingId}`);
    }

    if (!Number.isFinite(item.quantityKg) || item.quantityKg <= 0) {
      issues.push(`Cart item ${item.id} has invalid quantity`);
    }
  }
}

  const seenOrderRef = new Set<string>();
  for (const o of state.orders) {
    if (seenOrderRef.has(o.orderRef)) issues.push(`Duplicate orderRef detected: ${o.orderRef}`);
    seenOrderRef.add(o.orderRef);
    if (!userIds.has(o.buyerId)) issues.push(`Orphan order ${o.id} references missing buyer ${o.buyerId}`);
    if (!userIds.has(o.sellerId)) issues.push(`Orphan order ${o.id} references missing seller ${o.sellerId}`);
    if (!listingIds.has(o.listingId)) issues.push(`Orphan order ${o.id} references missing listing ${o.listingId}`);
    if (Math.abs(o.totalPayable - (o.subtotal + o.deliveryFee)) > 0.01) {
      issues.push(`Order ${o.orderRef} total mismatch: ${o.totalPayable} != ${o.subtotal} + ${o.deliveryFee}`);
    }
    if (['processing', 'ready_for_delivery', 'completed'].includes(o.status) && o.paymentStatus !== 'verified') {
      issues.push(`Payment-gate violation on order ${o.orderRef}: status=${o.status}, paymentStatus=${o.paymentStatus}`);
    }
  }

  for (const a of state.paymentAuditLogs) {
    if (!paymentIds.has(a.paymentId)) issues.push(`Orphan audit log ${a.id} references missing payment ${a.paymentId}`);
  }

  const conversationIds = new Set(state.conversations.map((c) => c.id));

  for (const c of state.conversations) {
    if (c.participantIds.length < 2) {
      issues.push(`Conversation ${c.id} has fewer than two participants`);
    }
    for (const id of c.participantIds) {
      if (!userIds.has(id)) issues.push(`Conversation ${c.id} references missing participant ${id}`);
    }
    if (c.listingId && !listingIds.has(c.listingId)) {
      issues.push(`Conversation ${c.id} references missing listing ${c.listingId}`);
    }
    if (c.orderId && !orderIds.has(c.orderId)) {
      issues.push(`Conversation ${c.id} references missing order ${c.orderId}`);
    }
  }

  for (const m of state.messages) {
    if (!conversationIds.has(m.conversationId)) {
      issues.push(`Message ${m.id} references missing conversation ${m.conversationId}`);
    }
    if (!userIds.has(m.senderId)) {
      issues.push(`Message ${m.id} references missing sender ${m.senderId}`);
    }
    for (const id of m.readBy) {
      if (!userIds.has(id)) issues.push(`Message ${m.id} readBy references missing user ${id}`);
    }
  }

  for (const n of state.notifications) {
    if (!userIds.has(n.userId)) {
      issues.push(`Notification ${n.id} references missing user ${n.userId}`);
    }
  }

  for (const r of state.reports) {
    if (!userIds.has(r.reporterId)) {
      issues.push(`Report ${r.id} references missing reporter ${r.reporterId}`);
    }
    if (r.targetType === 'user' && !userIds.has(r.targetId)) {
      issues.push(`Report ${r.id} references missing target user ${r.targetId}`);
    }
    if (r.targetType === 'listing' && !listingIds.has(r.targetId)) {
      issues.push(`Report ${r.id} references missing target listing ${r.targetId}`);
    }
  }

  return {
    sourcePath,
    sourceCounts: {
      users: state.users.length,
      listings: state.listings.length,
      cart_items: Object.values(state.cartByUser ?? {}).reduce(
        (total, items) => total + items.length,
        0
      ),
      purchase_requests: state.requests.length,
      orders: state.orders.length,
      order_history: state.orders.reduce((s, o) => s + o.history.length, 0),
      payments: state.payments.length,
      payment_audit_logs: state.paymentAuditLogs.length,
      conversations: state.conversations.length,
      messages: state.messages.length,
      notifications: state.notifications.length,
      reports: state.reports.length,
    },
    integrityIssues: issues,
    readyForMigration: issues.length === 0,
    dryRun: true,
  };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has('--dry-run');
  const includeDemo = args.has('--include-demo');
  const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
  const sourcePath = path.join(dataDir, 'store.json');

  if (!fs.existsSync(sourcePath)) {
    console.error(`Source file not found: ${sourcePath}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(sourcePath, 'utf8')) as ServerStoreState;
  const isKeptUser = (id: string) =>
    raw.users.some((u) => u.id === id && (!u.isDemo || u.role === 'admin'));

  const isKeptListing = (id: string) =>
    raw.listings.some((l) => l.id === id && !l.isDemo);

  const isKeptOrder = (id: string) =>
    raw.orders.some((o) => o.id === id && !o.isDemo);

  const isKeptConversation = (c: ServerStoreState['conversations'][number]) =>
    c.participantIds.length >= 2 &&
    c.participantIds.every(isKeptUser) &&
    (!c.listingId || isKeptListing(c.listingId)) &&
    (!c.orderId || isKeptOrder(c.orderId));
  const filtered: ServerStoreState = includeDemo
    ? raw
    : {
        ...raw,
        users: raw.users.filter((u) => !u.isDemo || u.role === 'admin'),
        cartByUser: Object.fromEntries(
          Object.entries(raw.cartByUser ?? {})
            .filter(([userId]) =>
              raw.users.some((u) => u.id === userId && (!u.isDemo || u.role === 'admin'))
            )
            .map(([userId, items]) => [
              userId,
              items.filter((item) =>
                raw.listings.some((l) => l.id === item.listingId && !l.isDemo)
              ),
            ])
        ),
        listings: raw.listings.filter((l) => !l.isDemo),
        requests: raw.requests.filter((r) => !r.isDemo),
        orders: raw.orders.filter((o) => !o.isDemo),
        payments: raw.payments.filter((p) => !p.isDemo),
        paymentAuditLogs: raw.paymentAuditLogs.filter((a) =>
          raw.payments.some((p) => p.id === a.paymentId && !p.isDemo)
        ),
        conversations: raw.conversations.filter(isKeptConversation),
        messages: raw.messages
          .filter((m) =>
            raw.conversations.some(
              (c) => c.id === m.conversationId && isKeptConversation(c)
            ) && isKeptUser(m.senderId)
          )
          .map((m) => ({
            ...m,
            readBy: m.readBy.filter(isKeptUser),
          })),
        notifications: raw.notifications.filter((n) => isKeptUser(n.userId)),
        reports: raw.reports.filter(
          (r) =>
            isKeptUser(r.reporterId) &&
            (r.targetType === 'user'
              ? isKeptUser(r.targetId)
              : isKeptListing(r.targetId))
        ),
      };

  const report = auditSourceStore(filtered, sourcePath);
  if (dryRun) {
    console.log(JSON.stringify({ ...report, includeDemo }, null, 2));
    if (!report.readyForMigration) process.exit(1);
    return;
  }

  if (!report.readyForMigration) {
    console.error('Migration aborted due to source integrity issues:', JSON.stringify(report.integrityIssues, null, 2));
    process.exit(1);
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error('Error: DATABASE_URL is required for non-dry-run migration. Run with --dry-run to audit store.json without a database.');
    process.exit(1);
  }

  const pool = new Pool(buildPoolConfig(databaseUrl));
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const u of filtered.users) {
      await client.query(
        `INSERT INTO users (id, full_name, email, phone, password_hash, role, business_name, location, bio, verified, account_status, is_demo, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (id) DO NOTHING`,
        [
          toDeterministicUuid(u.id),
          u.fullName,
          u.email,
          u.phone,
          u.passwordHash,
          u.role,
          u.businessName,
          u.location,
          u.bio,
          u.verified,
          u.accountStatus,
          u.isDemo,
          u.createdAt,
        ]
      );
    }

    const s = filtered.businessPaymentSettings;
    if (s) {
      await client.query(
        `INSERT INTO business_payment_settings (id, business_name, evc_receiving_number, instructions_en, instructions_so, supported_currencies, sos_per_usd_rate, verification_method, updated_at, updated_by)
         VALUES (1,$1,$2,$3,$4,$5::currency_code[],$6,'manual_admin',$7,$8)
         ON CONFLICT (id) DO NOTHING`,
        [s.businessName, s.evcReceivingNumber, s.instructionsEn, s.instructionsSo, s.supportedCurrencies, s.sosPerUsdRate, s.updatedAt, s.updatedBy]
      );
    }

    for (const l of filtered.listings) {
      await client.query(
        `INSERT INTO listings (id, seller_id, title, species, category, description, quantity_kg, min_order_qty_kg, price_per_kg, currency, delivery_fee, location, quality_grade, delivery_option, catch_date, status, image_url, is_demo, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
         ON CONFLICT (id) DO NOTHING`,
        [toDeterministicUuid(l.id), toDeterministicUuid(l.sellerId), l.title, l.species, l.category, l.description, l.quantityKg, l.minOrderQtyKg, l.pricePerKg, l.currency, l.deliveryFee, l.location, l.qualityGrade, l.deliveryOption, l.catchDate, l.status, l.imageUrl, l.isDemo, l.createdAt, l.updatedAt]
      );
    }

    for (const [userId, items] of Object.entries(filtered.cartByUser ?? {})) {
      for (const item of items) {
        await client.query(
          `INSERT INTO cart_items (id, user_id, listing_id, quantity_kg, delivery_option, added_at)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (user_id, listing_id) DO UPDATE SET
             quantity_kg = EXCLUDED.quantity_kg,
             delivery_option = EXCLUDED.delivery_option,
             added_at = EXCLUDED.added_at`,
          [
            toDeterministicUuid(item.id),
            toDeterministicUuid(userId),
            toDeterministicUuid(item.listingId),
            item.quantityKg,
            item.deliveryOption,
            item.addedAt,
          ]
        );
      }
    }
    for (const r of filtered.requests) {
      await client.query(
        `INSERT INTO purchase_requests (id, buyer_id, species, category, quantity_kg, min_price, max_price, currency, preferred_location, delivery_option, notes, status, linked_listing_id, is_demo, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (id) DO NOTHING`,
        [toDeterministicUuid(r.id), toDeterministicUuid(r.buyerId), r.species, r.category, r.quantityKg, r.minPrice, r.maxPrice, r.currency, r.preferredLocation, r.deliveryOption, r.notes, r.status, r.linkedListingId ? toDeterministicUuid(r.linkedListingId) : null, r.isDemo, r.createdAt]
      );
    }

    for (const o of filtered.orders) {
      await client.query(
        `INSERT INTO orders (id, order_ref, listing_id, request_id, buyer_id, seller_id, species_snapshot, listing_title_snapshot, image_snapshot, location_snapshot, quantity_kg, unit_price, currency, subtotal, delivery_fee, total_payable, delivery_option, delivery_note, stock_deducted, status, payment_status, is_demo, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
         ON CONFLICT (id) DO NOTHING`,
        [toDeterministicUuid(o.id), o.orderRef, toDeterministicUuid(o.listingId), o.requestId ? toDeterministicUuid(o.requestId) : null, toDeterministicUuid(o.buyerId), toDeterministicUuid(o.sellerId), o.speciesSnapshot, o.listingTitleSnapshot, o.imageSnapshot, o.locationSnapshot, o.quantityKg, o.unitPrice, o.currency, o.subtotal, o.deliveryFee, o.totalPayable, o.deliveryOption, o.deliveryNote, o.stockDeducted, o.status, o.paymentStatus, o.isDemo, o.createdAt, o.updatedAt]
      );
      for (const [index, h] of o.history.entries()) {
        const historyId = toDeterministicUuid(`order-history:${o.id}:${index}:${h.timestamp}:${h.status}`);
        await client.query(
          `INSERT INTO order_history (id, order_id, status, note, actor_name, created_at) VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (id) DO NOTHING`,
          [historyId, toDeterministicUuid(o.id), h.status, h.note, h.actorName, h.timestamp]
        );
      }
    }

    for (const p of filtered.payments) {
      await client.query(
        `INSERT INTO payments (id, order_id, order_ref, buyer_id, evc_sender_phone, tx_ref, amount_sent, expected_amount, currency, paid_at, receipt_image_url, status, admin_note, verified_by_admin_id, verified_by_admin_name, verified_at, is_demo, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
         ON CONFLICT (id) DO NOTHING`,
        [toDeterministicUuid(p.id), toDeterministicUuid(p.orderId), p.orderRef, toDeterministicUuid(p.buyerId), p.evcSenderPhone, p.txRef, p.amountSent, p.expectedAmount, p.currency, p.paidAt, p.receiptImageUrl ?? null, p.status, p.adminNote, p.verifiedByAdminId ? toDeterministicUuid(p.verifiedByAdminId) : null, p.verifiedByAdminName ?? null, p.verifiedAt ?? null, p.isDemo, p.createdAt, p.updatedAt]
      );
    }

    for (const o of filtered.orders) {
      if (o.latestPaymentId) {
        await client.query(`UPDATE orders SET latest_payment_id = $1 WHERE id = $2`, [
          toDeterministicUuid(o.latestPaymentId),
          toDeterministicUuid(o.id),
        ]);
      }
    }

    for (const a of filtered.paymentAuditLogs) {
      await client.query(
        `INSERT INTO payment_audit_logs (id, payment_id, order_id, order_ref, tx_ref, admin_id, admin_name, prev_status, next_status, amount_sent, expected_amount, currency, note, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (id) DO NOTHING`,
        [toDeterministicUuid(a.id), toDeterministicUuid(a.paymentId), toDeterministicUuid(a.orderId), a.orderRef, a.txRef, toDeterministicUuid(a.adminId), a.adminName, a.prevStatus, a.nextStatus, a.amountSent, a.expectedAmount, a.currency, a.note, a.timestamp]
      );
    }

    for (const c of filtered.conversations) {
      await client.query(
        `INSERT INTO conversations (id, participant_ids, listing_id, order_id, subject, updated_at)
         VALUES ($1,$2::uuid[],$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
        [toDeterministicUuid(c.id), c.participantIds.map(toDeterministicUuid), c.listingId ? toDeterministicUuid(c.listingId) : null, c.orderId ? toDeterministicUuid(c.orderId) : null, c.subject, c.updatedAt]
      );
    }

    for (const m of filtered.messages) {
      await client.query(
        `INSERT INTO messages (id, conversation_id, sender_id, body, read_by, created_at)
         VALUES ($1,$2,$3,$4,$5::uuid[],$6) ON CONFLICT (id) DO NOTHING`,
        [toDeterministicUuid(m.id), toDeterministicUuid(m.conversationId), toDeterministicUuid(m.senderId), m.body, m.readBy.map(toDeterministicUuid), m.createdAt]
      );
    }

    for (const n of filtered.notifications) {
      await client.query(
        `INSERT INTO notifications (id, user_id, type, title_en, title_so, body_en, body_so, target_screen, target_id, is_read, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (id) DO NOTHING`,
        [toDeterministicUuid(n.id), toDeterministicUuid(n.userId), n.type, n.titleEn, n.titleSo, n.bodyEn, n.bodySo, n.targetScreen ?? null, n.targetId ?? null, n.read, n.createdAt]
      );
    }

    for (const rep of filtered.reports) {
      await client.query(
        `INSERT INTO reports (id, reporter_id, target_type, target_id, reason, status, admin_note, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING`,
        [toDeterministicUuid(rep.id), toDeterministicUuid(rep.reporterId), rep.targetType, toDeterministicUuid(rep.targetId), rep.reason, rep.status, rep.adminNote, rep.createdAt]
      );
    }

    // Verify target counts inside same transaction before COMMIT
    const expectedIds: Record<string, string[]> = {
      users: filtered.users.map((u) => toDeterministicUuid(u.id)),
      listings: filtered.listings.map((l) => toDeterministicUuid(l.id)),
      purchase_requests: filtered.requests.map((r) => toDeterministicUuid(r.id)),
      orders: filtered.orders.map((o) => toDeterministicUuid(o.id)),
      order_history: filtered.orders.flatMap((o) =>
        o.history.map((h, index) =>
          toDeterministicUuid(`order-history:${o.id}:${index}:${h.timestamp}:${h.status}`)
        )
      ),
      payments: filtered.payments.map((p) => toDeterministicUuid(p.id)),
      payment_audit_logs: filtered.paymentAuditLogs.map((a) => toDeterministicUuid(a.id)),
      conversations: filtered.conversations.map((c) => toDeterministicUuid(c.id)),
      messages: filtered.messages.map((m) => toDeterministicUuid(m.id)),
      notifications: filtered.notifications.map((n) => toDeterministicUuid(n.id)),
      reports: filtered.reports.map((r) => toDeterministicUuid(r.id)),
      cart_items: Object.values(filtered.cartByUser ?? {}).flat().map((item) =>
        toDeterministicUuid(item.id)
      ),
    };

    const tables = Object.keys(expectedIds);
    const targetCounts: Record<string, number> = {};

    for (const table of tables) {
      const ids = expectedIds[table];

      if (ids.length === 0) {
        targetCounts[table] = 0;
        continue;
      }

      const res = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM ${table} WHERE id = ANY($1::uuid[])`,
        [ids]
      );

      targetCounts[table] = res.rows[0].cnt;
    }

    const countsMatch = tables.every(
      (table) => targetCounts[table] === report.sourceCounts[table]
    );    if (!countsMatch) {
      throw new Error(`Count verification failed: source=${JSON.stringify(report.sourceCounts)} target=${JSON.stringify(targetCounts)}`);
    }

    await client.query('COMMIT');
    console.log(JSON.stringify({ ...report, dryRun: false, targetCounts, countsMatch }, null, 2));
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Data migration rolled back:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]).endsWith('migrate-to-postgres.ts');
if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
