import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Pool, type PoolClient, type PoolConfig } from 'pg';
import type {
  AccountStatus,
  AppDatabase,
  BusinessPaymentSettings,
  CartItem,
  Conversation,
  CurrencyCode,
  DeliveryOption,
  FishCategory,
  FishListing,
  ListingStatus,
  Message,
  NotificationItem,
  NotificationType,
  Order,
  OrderHistoryEvent,
  OrderStatus,
  PaymentAuditLog,
  PaymentRecord,
  PaymentStatus,
  PurchaseRequest,
  QualityGrade,
  ReportItem,
  RequestStatus,
  ScreenId,
  UserAccount,
  UserRole,
} from '../src/types';
import { calculateOrderPricing } from '../src/utils/pricing';
import { hashPassword, isBuyerRole, isSellerRole, sanitizeUser } from './auth';
import { StoreError } from './db';
import type { BootstrapStatusInfo, IFisheriesStore, StorageDriver, StoreAnalytics } from './storeInterface';

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isPgError(err: unknown): err is { code?: string; constraint?: string; detail?: string; message?: string } {
  return Boolean(err && typeof err === 'object' && 'code' in err);
}

function mapPgError(err: unknown): never {
  if (err instanceof StoreError) throw err;
  if (isPgError(err)) {
    if (err.code === '23505') {
      if (err.constraint?.includes('tx_ref')) {
        throw new StoreError(
          409,
          'This Transaction ID has already been submitted. Duplicate references are blocked.'
        );
      }
      if (err.constraint?.includes('email') || err.constraint?.includes('phone')) {
        throw new StoreError(409, 'Phone number or email is already registered.');
      }
      throw new StoreError(409, 'A record with this unique identifier already exists.');
    }
    if (err.code === '23514') {
      if (err.message?.includes('payment_status') || err.constraint?.includes('orders')) {
        throw new StoreError(409, 'Order constraint violation (verify payment status and pricing totals).');
      }
      throw new StoreError(400, 'Submitted values failed database integrity checks.');
    }
    if (err.code === '23503') {
      throw new StoreError(400, 'Referenced record does not exist.');
    }
    if (err.code === '22P02') {
      throw new StoreError(400, 'Invalid identifier or value format.');
    }
  }
  throw err;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function isoDate(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  return String(val ?? new Date().toISOString());
}

function ymdDate(val: unknown): string {
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val ?? '').slice(0, 10);
}

function num(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function mapUser(row: Record<string, unknown>): UserAccount {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    email: String(row.email),
    phone: String(row.phone),
    passwordHash: String(row.password_hash ?? ''),
    role: row.role as UserRole,
    businessName: String(row.business_name),
    location: String(row.location),
    bio: String(row.bio ?? ''),
    verified: Boolean(row.verified),
    accountStatus: row.account_status as AccountStatus,
    isDemo: Boolean(row.is_demo),
    createdAt: isoDate(row.created_at),
  };
}

function mapListing(row: Record<string, unknown>): FishListing {
  return {
    id: String(row.id),
    sellerId: String(row.seller_id),
    title: String(row.title),
    species: String(row.species),
    category: row.category as FishCategory,
    description: String(row.description ?? ''),
    quantityKg: num(row.quantity_kg),
    minOrderQtyKg: num(row.min_order_qty_kg),
    pricePerKg: num(row.price_per_kg),
    currency: row.currency as CurrencyCode,
    deliveryFee: num(row.delivery_fee),
    location: String(row.location),
    qualityGrade: row.quality_grade as QualityGrade,
    deliveryOption: row.delivery_option as DeliveryOption,
    catchDate: ymdDate(row.catch_date),
    status: row.status as ListingStatus,
    imageUrl: String(row.image_url),
    isDemo: Boolean(row.is_demo),
    createdAt: isoDate(row.created_at),
    updatedAt: isoDate(row.updated_at),
  };
}

function mapRequest(row: Record<string, unknown>): PurchaseRequest {
  return {
    id: String(row.id),
    buyerId: String(row.buyer_id),
    species: String(row.species),
    category: row.category as FishCategory,
    quantityKg: num(row.quantity_kg),
    minPrice: num(row.min_price),
    maxPrice: num(row.max_price),
    currency: row.currency as CurrencyCode,
    preferredLocation: String(row.preferred_location),
    deliveryOption: row.delivery_option as DeliveryOption,
    notes: String(row.notes ?? ''),
    status: row.status as RequestStatus,
    linkedListingId: row.linked_listing_id ? String(row.linked_listing_id) : undefined,
    isDemo: Boolean(row.is_demo),
    createdAt: isoDate(row.created_at),
  };
}

function mapPayment(row: Record<string, unknown>): PaymentRecord {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    orderRef: String(row.order_ref),
    buyerId: String(row.buyer_id),
    evcSenderPhone: String(row.evc_sender_phone),
    txRef: String(row.tx_ref),
    amountSent: num(row.amount_sent),
    expectedAmount: num(row.expected_amount),
    currency: row.currency as CurrencyCode,
    paidAt: isoDate(row.paid_at),
    receiptImageUrl: row.receipt_image_url ? String(row.receipt_image_url) : undefined,
    status: row.status as PaymentStatus,
    adminNote: String(row.admin_note ?? ''),
    verifiedByAdminId: row.verified_by_admin_id ? String(row.verified_by_admin_id) : undefined,
    verifiedByAdminName: row.verified_by_admin_name ? String(row.verified_by_admin_name) : undefined,
    verifiedAt: row.verified_at ? isoDate(row.verified_at) : undefined,
    isDemo: Boolean(row.is_demo),
    createdAt: isoDate(row.created_at),
    updatedAt: isoDate(row.updated_at),
  };
}

function mapAudit(row: Record<string, unknown>): PaymentAuditLog {
  return Object.freeze({
    id: String(row.id),
    paymentId: String(row.payment_id),
    orderId: String(row.order_id),
    orderRef: String(row.order_ref),
    txRef: String(row.tx_ref),
    adminId: String(row.admin_id),
    adminName: String(row.admin_name),
    prevStatus: row.prev_status as PaymentStatus,
    nextStatus: row.next_status as PaymentStatus,
    amountSent: num(row.amount_sent),
    expectedAmount: num(row.expected_amount),
    currency: row.currency as CurrencyCode,
    note: String(row.note),
    timestamp: isoDate(row.created_at),
  });
}

function mapSettings(row: Record<string, unknown> | undefined): BusinessPaymentSettings {
  if (!row) {
    return {
      businessName: 'AI Fisheries Marketplace Desk',
      evcReceivingNumber: '',
      instructionsEn:
        'Configure your official EVC Plus business receiving number in Admin Business Payment Settings.',
      instructionsSo:
        'Ku dejiso lambarka rasmiga ah ee EVC Plus qaybta Dejinta Lacag-bixinta Maamulka.',
      supportedCurrencies: ['USD', 'SOS'],
      sosPerUsdRate: 26000,
      verificationMethod: 'manual_admin',
      updatedAt: new Date().toISOString(),
      updatedBy: 'System',
    };
  }
  return {
    businessName: String(row.business_name),
    evcReceivingNumber: String(row.evc_receiving_number),
    instructionsEn: String(row.instructions_en),
    instructionsSo: String(row.instructions_so),
    supportedCurrencies: Array.isArray(row.supported_currencies)
      ? (row.supported_currencies as CurrencyCode[])
      : ['USD', 'SOS'],
    sosPerUsdRate: num(row.sos_per_usd_rate) || 26000,
    verificationMethod: 'manual_admin',
    updatedAt: isoDate(row.updated_at),
    updatedBy: String(row.updated_by),
  };
}

function mapOrder(row: Record<string, unknown>, history: OrderHistoryEvent[]): Order {
  return {
    id: String(row.id),
    orderRef: String(row.order_ref),
    listingId: String(row.listing_id),
    requestId: row.request_id ? String(row.request_id) : undefined,
    buyerId: String(row.buyer_id),
    sellerId: String(row.seller_id),
    speciesSnapshot: String(row.species_snapshot),
    listingTitleSnapshot: String(row.listing_title_snapshot),
    imageSnapshot: String(row.image_snapshot),
    locationSnapshot: String(row.location_snapshot),
    quantityKg: num(row.quantity_kg),
    unitPrice: num(row.unit_price),
    currency: row.currency as CurrencyCode,
    subtotal: num(row.subtotal),
    deliveryFee: num(row.delivery_fee),
    totalPayable: num(row.total_payable),
    deliveryOption: row.delivery_option as DeliveryOption,
    deliveryNote: String(row.delivery_note ?? ''),
    stockDeducted: Boolean(row.stock_deducted),
    status: row.status as OrderStatus,
    paymentStatus: row.payment_status as PaymentStatus,
    latestPaymentId: row.latest_payment_id ? String(row.latest_payment_id) : undefined,
    history,
    isDemo: Boolean(row.is_demo),
    createdAt: isoDate(row.created_at),
    updatedAt: isoDate(row.updated_at),
  };
}

export interface PostgresStoreOptions {
  connectionString?: string;
  pool?: Pool;
  uploadsDir?: string;
  enableDemoSeed?: boolean;
  adminBootstrapPasscode?: string;
  ssl?: boolean | { rejectUnauthorized: boolean };
  maxPoolSize?: number;
}

export function buildPoolConfig(connectionString: string, opts: { ssl?: boolean | { rejectUnauthorized: boolean }; maxPoolSize?: number } = {}): PoolConfig {
  const envSsl = process.env.DATABASE_SSL?.trim().toLowerCase();
  const isRemoteManaged =
    /supabase\.co|pooler\.supabase\.com|neon\.tech|rds\.amazonaws\.com|sslmode=require/i.test(connectionString);

  let ssl: PoolConfig['ssl'] = false;
  if (opts.ssl !== undefined) {
    ssl = opts.ssl;
  } else if (envSsl === 'true' || envSsl === '1' || (envSsl !== 'false' && isRemoteManaged)) {
    ssl = { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' };
  }

  return {
    connectionString,
    ssl,
    max: opts.maxPoolSize ?? Number(process.env.DATABASE_POOL_MAX || 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  };
}

export class PostgresFisheriesStore implements IFisheriesStore {
  readonly driver: StorageDriver = 'postgresql';
  readonly enableDemoSeed: boolean;
  readonly uploadsDir: string;
  private readonly pool: Pool;
  private readonly ownsPool: boolean;
  private readonly adminBootstrapPasscode: string;

  constructor(options: PostgresStoreOptions = {}) {
    if (options.pool) {
      this.pool = options.pool;
      this.ownsPool = false;
    } else {
      const connectionString = (options.connectionString ?? process.env.DATABASE_URL ?? '').trim();
      if (!connectionString) {
        throw new Error('DATABASE_URL is required to initialize PostgresFisheriesStore.');
      }
      this.pool = new Pool(buildPoolConfig(connectionString, { ssl: options.ssl, maxPoolSize: options.maxPoolSize }));
      this.ownsPool = true;
    }
    this.uploadsDir = path.resolve(
      options.uploadsDir || path.join(process.env.DATA_DIR || path.join(process.cwd(), 'data'), 'uploads')
    );
    fs.mkdirSync(this.uploadsDir, { recursive: true });
    this.enableDemoSeed =
      options.enableDemoSeed !== undefined
        ? options.enableDemoSeed
        : process.env.ENABLE_DEMO_SEED !== 'false';
    this.adminBootstrapPasscode = (
      options.adminBootstrapPasscode ?? process.env.ADMIN_BOOTSTRAP_PASSCODE ?? ''
    ).trim();
  }

  private async withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      mapPgError(err);
    } finally {
      client.release();
    }
  }

  private async safeQuery<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    try {
      const res = await this.pool.query(sql, params);
      return res.rows as T[];
    } catch (err) {
      mapPgError(err);
    }
  }

  private async appendNotification(
    client: PoolClient,
    userId: string,
    type: NotificationType,
    titleEn: string,
    titleSo: string,
    bodyEn: string,
    bodySo: string,
    targetScreen?: ScreenId,
    targetId?: string
  ): Promise<void> {
    await client.query(
      `INSERT INTO notifications (user_id, type, title_en, title_so, body_en, body_so, target_screen, target_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [userId, type, titleEn, titleSo, bodyEn, bodySo, targetScreen ?? null, targetId ?? null]
    );
  }

  async initialize(): Promise<void> {
    if (this.adminBootstrapPasscode.length >= 6) {
      await this.withTransaction(async (client) => {
        const existing = await client.query(
          `SELECT id, password_hash FROM users WHERE role = 'admin' LIMIT 1 FOR UPDATE`
        );
        if (existing.rows.length === 0) {
          await client.query(
            `INSERT INTO users (full_name, email, phone, password_hash, role, business_name, location, bio, verified, account_status, is_demo)
             VALUES ($1, $2, $3, $4, 'admin', $5, 'Mogadishu', 'Official platform administrator account.', TRUE, 'active', FALSE)`,
            [
              'Platform Administrator',
              'admin@fisheries.local',
              '+252610000001',
              hashPassword(this.adminBootstrapPasscode),
              'AI Fisheries Administration',
            ]
          );
        } else if (!existing.rows[0].password_hash) {
          await client.query(
            `UPDATE users SET password_hash = $1, verified = TRUE, account_status = 'active', updated_at = now() WHERE id = $2`,
            [hashPassword(this.adminBootstrapPasscode), existing.rows[0].id]
          );
        }
      });
    }
  }

  async ping(): Promise<{ ok: boolean; driver: StorageDriver; latencyMs: number; error?: string }> {
    const start = Date.now();
    try {
      await this.pool.query('SELECT 1 AS ok');
      return { ok: true, driver: 'postgresql', latencyMs: Date.now() - start };
    } catch (err) {
      return {
        ok: false,
        driver: 'postgresql',
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : 'Database ping failed',
      };
    }
  }

  async close(): Promise<void> {
    if (this.ownsPool) {
      await this.pool.end();
    }
  }

  saveUploadImage(dataUrl: string, prefix = 'img'): string {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      throw new StoreError(400, 'Upload must be a valid JPG, PNG, or WebP image data URL.');
    }
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx <= 0) throw new StoreError(400, 'Malformed image upload payload.');
    const mimeMatch = dataUrl.slice(5, commaIdx).match(/^(image\/(?:jpeg|jpg|png|webp));base64$/i);
    if (!mimeMatch) {
      throw new StoreError(400, 'Only base64-encoded JPG, PNG, or WebP images are accepted.');
    }
    const ext = ALLOWED_IMAGE_MIMES[mimeMatch[1].toLowerCase()];
    const buffer = Buffer.from(dataUrl.slice(commaIdx + 1), 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      throw new StoreError(400, 'Image exceeds maximum allowed size (3.5 MB).');
    }
    const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, '').slice(0, 16) || 'img';
    const filename = `${safePrefix}_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const resolved = path.resolve(this.uploadsDir, filename);
    if (!resolved.startsWith(this.uploadsDir + path.sep)) {
      throw new StoreError(400, 'Invalid upload path.');
    }
    fs.mkdirSync(this.uploadsDir, { recursive: true });
    fs.writeFileSync(resolved, buffer, { mode: 0o600 });
    return `/api/uploads/${filename}`;
  }

  resolveUploadPath(filename: string): string {
    if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(filename)) {
      throw new StoreError(400, 'Invalid file identifier.');
    }
    const resolved = path.resolve(this.uploadsDir, filename);
    if (!resolved.startsWith(this.uploadsDir + path.sep)) {
      throw new StoreError(403, 'Access denied.');
    }
    if (!fs.existsSync(resolved)) {
      throw new StoreError(404, 'File not found.');
    }
    return resolved;
  }

  private normalizeImageInput(raw: string | undefined, prefix: string): string | undefined {
    if (!raw || !raw.trim()) return undefined;
    const val = raw.trim();
    if (val.startsWith('data:image/')) return this.saveUploadImage(val, prefix);
    if (
      val.startsWith('/api/uploads/') ||
      val.startsWith('/assets/') ||
      val.startsWith('/src/assets/') ||
      val.startsWith('https://') ||
      val.startsWith('http://')
    ) {
      return val;
    }
    throw new StoreError(400, 'Unsupported image URL or format.');
  }

  async getBootstrapStatus(): Promise<BootstrapStatusInfo> {
    const rows = await this.safeQuery<{ has_admin: boolean; claimed: boolean }>(
      `SELECT
         COUNT(*) > 0 AS has_admin,
         COUNT(*) FILTER (WHERE char_length(password_hash) > 0) > 0 AS claimed
       FROM users WHERE role = 'admin'`
    );
    const hasAdmin = Boolean(rows[0]?.has_admin);
    const claimed = Boolean(rows[0]?.claimed);
    return {
      needsAdminClaim: !claimed,
      hasAdminAccount: hasAdmin,
      demoEnabled: this.enableDemoSeed,
      storageBackend: 'postgresql',
      storageDriver: 'postgresql',
      databaseConnected: true,
      sqlMigrationReady: true,
    };
  }

  async claimAdminPassword(input: {
    fullName?: string;
    email?: string;
    phone?: string;
    password: string;
  }): Promise<UserAccount> {
    const password = String(input.password ?? '');
    if (password.length < 8) {
      throw new StoreError(400, 'Administrator password must be at least 8 characters.');
    }

    return this.withTransaction(async (client) => {
      const existing = await client.query(
        `SELECT * FROM users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1 FOR UPDATE`
      );
      if (existing.rows.length > 0 && String(existing.rows[0].password_hash ?? '').length > 0) {
        throw new StoreError(409, 'Administrator password has already been claimed.');
      }

      const hash = hashPassword(password);
      if (existing.rows.length > 0) {
        const cur = existing.rows[0];
        const res = await client.query(
          `UPDATE users
           SET password_hash = $1,
               full_name = $2,
               email = $3,
               phone = $4,
               verified = TRUE,
               account_status = 'active',
               updated_at = now()
           WHERE id = $5
           RETURNING *`,
          [
            hash,
            input.fullName?.trim() || cur.full_name,
            input.email?.trim().toLowerCase() || cur.email,
            input.phone?.trim().replace(/\s+/g, '') || cur.phone,
            cur.id,
          ]
        );
        return mapUser(res.rows[0]);
      }

      const email = (input.email ?? 'admin@fisheries.local').trim().toLowerCase();
      const phone = (input.phone ?? '+252610000001').trim().replace(/\s+/g, '');
      const res = await client.query(
        `INSERT INTO users (full_name, email, phone, password_hash, role, business_name, location, bio, verified, account_status, is_demo)
         VALUES ($1, $2, $3, $4, 'admin', 'AI Fisheries Administration', 'Mogadishu', 'Official platform administrator account.', TRUE, 'active', FALSE)
         RETURNING *`,
        [input.fullName?.trim() || 'Platform Administrator', email, phone, hash]
      );
      return mapUser(res.rows[0]);
    });
  }

  async getUserById(userId: string): Promise<UserAccount | undefined> {
    if (!UUID_RE.test(userId)) return undefined;
    const rows = await this.safeQuery(`SELECT * FROM users WHERE id = $1 LIMIT 1`, [userId]);
    return rows[0] ? mapUser(rows[0]) : undefined;
  }

  async findUserByIdentifier(identifier: string): Promise<UserAccount | undefined> {
    const clean = identifier.trim().toLowerCase().replace(/\s+/g, '');
    if (!clean) return undefined;
    const rows = await this.safeQuery(
      `SELECT * FROM users WHERE lower(email) = $1 OR replace(phone, ' ', '') = $1 LIMIT 1`,
      [clean]
    );
    return rows[0] ? mapUser(rows[0]) : undefined;
  }

  async getDemoUserByRole(role: UserRole): Promise<UserAccount> {
    if (!this.enableDemoSeed) {
      throw new StoreError(403, 'Demo login is disabled in production mode.');
    }
    const rows = await this.safeQuery(
      `SELECT * FROM users WHERE role = $1 AND is_demo = TRUE AND account_status <> 'suspended' ORDER BY created_at ASC LIMIT 1`,
      [role]
    );
    if (!rows[0]) throw new StoreError(404, `No demo account found for role ${role}.`);
    return mapUser(rows[0]);
  }

  async registerUser(input: {
    fullName: string;
    email?: string;
    phone: string;
    password: string;
    role: UserRole;
    businessName?: string;
    location: string;
    bio?: string;
  }): Promise<{ user: UserAccount; verificationCode: string }> {
    if (input.role === 'admin') {
      throw new StoreError(403, 'Administrator accounts cannot be self-registered.');
    }
    const allowedRoles: UserRole[] = ['fisherman', 'supplier', 'trader', 'buyer', 'restaurant_hotel'];
    if (!allowedRoles.includes(input.role)) {
      throw new StoreError(400, 'Invalid account role selected.');
    }
    const fullName = String(input.fullName ?? '').trim();
    const cleanPhone = String(input.phone ?? '').trim().replace(/\s+/g, '');
    const cleanEmail = String(input.email ?? '').trim().toLowerCase() || `${cleanPhone.replace(/\+/g, '')}@phone.so`;
    const password = String(input.password ?? '');
    if (!fullName || cleanPhone.length < 7 || password.length < 6) {
      throw new StoreError(400, 'Complete full name, phone number, and password (min 6 characters).');
    }

    const code = String(crypto.randomInt(100000, 999999));
    const user = await this.withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO users (full_name, email, phone, password_hash, role, business_name, location, bio, verified, account_status, is_demo)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, 'pending_verification', FALSE)
         RETURNING *`,
        [
          fullName,
          cleanEmail,
          cleanPhone,
          hashPassword(password),
          input.role,
          String(input.businessName ?? '').trim() || fullName,
          String(input.location ?? 'Mogadishu').trim() || 'Mogadishu',
          String(input.bio ?? '').trim(),
        ]
      );
      const created = mapUser(res.rows[0]);
      await client.query(
        `INSERT INTO verification_tokens (user_id, purpose, token_hash, expires_at)
         VALUES ($1, 'account_verify', $2, now() + interval '24 hours')`,
        [created.id, sha256Hex(code)]
      );
      await this.appendNotification(
        client,
        created.id,
        'system',
        'Account created — verify your profile',
        'Akoonka waa la sameeyay — xaqiiji xogtaada',
        `Verification code: ${code}`,
        `Koodhka xaqiijinta: ${code}`,
        'profile'
      );
      return created;
    });
    return { user, verificationCode: code };
  }

  async verifyUserAccount(actor: UserAccount, targetUserId: string, code: string): Promise<UserAccount> {
    if (actor.id !== targetUserId && actor.role !== 'admin') {
      throw new StoreError(403, 'You can only verify your own account.');
    }
    return this.withTransaction(async (client) => {
      const userRes = await client.query(`SELECT * FROM users WHERE id = $1 FOR UPDATE`, [targetUserId]);
      if (!userRes.rows[0]) throw new StoreError(404, 'Account not found.');

      if (actor.role !== 'admin') {
        const tokRes = await client.query(
          `SELECT id FROM verification_tokens
           WHERE user_id = $1 AND purpose = 'account_verify' AND token_hash = $2 AND consumed_at IS NULL AND expires_at > now()
           LIMIT 1`,
          [targetUserId, sha256Hex(code.trim())]
        );
        if (!tokRes.rows[0]) {
          throw new StoreError(400, 'Invalid or expired verification code.');
        }
        await client.query(`UPDATE verification_tokens SET consumed_at = now() WHERE id = $1`, [tokRes.rows[0].id]);
      }

      const upd = await client.query(
        `UPDATE users SET verified = TRUE, account_status = 'active', updated_at = now() WHERE id = $1 RETURNING *`,
        [targetUserId]
      );
      return mapUser(upd.rows[0]);
    });
  }

  async requestPasswordReset(identifier: string): Promise<{ sent: boolean; devResetCode?: string }> {
    const user = await this.findUserByIdentifier(identifier);
    if (!user) return { sent: true };
    const code = String(crypto.randomInt(100000, 999999));
    await this.withTransaction(async (client) => {
      await client.query(
        `DELETE FROM verification_tokens WHERE user_id = $1 AND purpose = 'password_reset'`,
        [user.id]
      );
      await client.query(
        `INSERT INTO verification_tokens (user_id, purpose, token_hash, expires_at)
         VALUES ($1, 'password_reset', $2, now() + interval '15 minutes')`,
        [user.id, sha256Hex(code)]
      );
      await this.appendNotification(
        client,
        user.id,
        'system',
        'Password reset code issued',
        'Koodhka beddelka furaha sirta',
        'A 15-minute password reset code was issued.',
        'Koodhka beddelka (15 daqiiqo) waa la soo saaray.',
        'settings'
      );
    });
    return { sent: true, ...(this.enableDemoSeed ? { devResetCode: code } : {}) };
  }

  async resetPassword(params: {
    actor?: UserAccount | null;
    identifier?: string;
    resetCode?: string;
    newPassword: string;
  }): Promise<void> {
    const newPassword = String(params.newPassword ?? '');
    if (newPassword.length < 6) {
      throw new StoreError(400, 'Password must be at least 6 characters.');
    }

    await this.withTransaction(async (client) => {
      if (
        params.actor &&
        (!params.identifier ||
          params.actor.email === params.identifier ||
          params.actor.phone === params.identifier)
      ) {
        await client.query(`UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2`, [
          hashPassword(newPassword),
          params.actor.id,
        ]);
        return;
      }

      const cleanId = String(params.identifier ?? '').trim().toLowerCase().replace(/\s+/g, '');
      const uRes = await client.query(
        `SELECT id FROM users WHERE lower(email) = $1 OR replace(phone, ' ', '') = $1 LIMIT 1 FOR UPDATE`,
        [cleanId]
      );
      if (!uRes.rows[0]) throw new StoreError(400, 'Invalid account or reset code.');

      const userId = String(uRes.rows[0].id);
      const tokRes = await client.query(
        `SELECT id FROM verification_tokens
         WHERE user_id = $1 AND purpose = 'password_reset' AND token_hash = $2 AND consumed_at IS NULL AND expires_at > now()
         LIMIT 1`,
        [userId, sha256Hex(String(params.resetCode ?? '').trim())]
      );
      if (!tokRes.rows[0]) {
        throw new StoreError(400, 'Valid reset code required. Request a reset code first.');
      }

      await client.query(`UPDATE verification_tokens SET consumed_at = now() WHERE id = $1`, [tokRes.rows[0].id]);
      await client.query(`UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2`, [
        hashPassword(newPassword),
        userId,
      ]);
    });
  }

  async updateProfile(
    userId: string,
    patch: Partial<Pick<UserAccount, 'fullName' | 'phone' | 'businessName' | 'location' | 'bio'>>
  ): Promise<UserAccount> {
    const cleanPhone = patch.phone !== undefined ? String(patch.phone).trim().replace(/\s+/g, '') : undefined;
    const rows = await this.safeQuery(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           phone = COALESCE($2, phone),
           business_name = COALESCE($3, business_name),
           location = COALESCE($4, location),
           bio = COALESCE($5, bio),
           updated_at = now()
       WHERE id = $6
       RETURNING *`,
      [
        patch.fullName?.trim() || null,
        cleanPhone || null,
        patch.businessName !== undefined ? patch.businessName.trim() : null,
        patch.location?.trim() || null,
        patch.bio !== undefined ? patch.bio.trim() : null,
        userId,
      ]
    );
    if (!rows[0]) throw new StoreError(404, 'Account not found.');
    return mapUser(rows[0]);
  }

  private async loadOrderHistoryMap(orderIds: string[]): Promise<Map<string, OrderHistoryEvent[]>> {
    const map = new Map<string, OrderHistoryEvent[]>();
    if (orderIds.length === 0) return map;
    const rows = await this.safeQuery(
      `SELECT order_id, status, note, actor_name, created_at
       FROM order_history WHERE order_id = ANY($1::uuid[]) ORDER BY created_at ASC`,
      [orderIds]
    );
    for (const r of rows) {
      const id = String(r.order_id);
      const list = map.get(id) ?? [];
      list.push({
        status: r.status as OrderStatus,
        timestamp: isoDate(r.created_at),
        note: String(r.note),
        actorName: String(r.actor_name),
      });
      map.set(id, list);
    }
    return map;
  }

  async getClientState(viewer: UserAccount | null): Promise<AppDatabase> {
    const isAdmin = viewer?.role === 'admin';
    const viewerId = viewer?.id ?? null;

    const [userRows, listingRows, settingsRows] = await Promise.all([
      this.safeQuery(`SELECT * FROM users ORDER BY created_at DESC`),
      this.safeQuery(`SELECT * FROM listings ORDER BY created_at DESC`),
      this.safeQuery(`SELECT * FROM business_payment_settings WHERE id = 1 LIMIT 1`),
    ]);

    const users = userRows.map((r) => sanitizeUser(mapUser(r), viewerId, isAdmin));
    const listings = listingRows.map(mapListing);
    const businessPaymentSettings = mapSettings(settingsRows[0]);

    if (!viewer) {
      return {
        version: 3,
        users,
        listings,
        cart: [],
        requests: [],
        orders: [],
        payments: [],
        paymentAuditLogs: [],
        businessPaymentSettings,
        conversations: [],
        messages: [],
        notifications: [],
        reports: [],
        settings: { language: 'so', onboardingDone: false, activeUserId: null },
      };
    }

    const [cartRows, requestRows, orderRows, convRows, notifRows, reportRows] = await Promise.all([
      this.safeQuery(`SELECT * FROM cart_items WHERE user_id = $1 ORDER BY added_at ASC`, [viewer.id]),
      isAdmin || isSellerRole(viewer.role)
        ? this.safeQuery(`SELECT * FROM purchase_requests ORDER BY created_at DESC`)
        : this.safeQuery(
            `SELECT * FROM purchase_requests WHERE buyer_id = $1 OR status = 'open' ORDER BY created_at DESC`,
            [viewer.id]
          ),
      isAdmin
        ? this.safeQuery(`SELECT * FROM orders ORDER BY created_at DESC`)
        : this.safeQuery(
            `SELECT * FROM orders WHERE buyer_id = $1 OR seller_id = $1 ORDER BY created_at DESC`,
            [viewer.id]
          ),
      isAdmin
        ? this.safeQuery(`SELECT * FROM conversations ORDER BY updated_at DESC`)
        : this.safeQuery(
            `SELECT * FROM conversations WHERE $1::uuid = ANY(participant_ids) ORDER BY updated_at DESC`,
            [viewer.id]
          ),
      this.safeQuery(`SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC`, [viewer.id]),
      isAdmin
        ? this.safeQuery(`SELECT * FROM reports ORDER BY created_at DESC`)
        : this.safeQuery(`SELECT * FROM reports WHERE reporter_id = $1 ORDER BY created_at DESC`, [viewer.id]),
    ]);

    const orderIds = orderRows.map((o) => String(o.id));
    const historyMap = await this.loadOrderHistoryMap(orderIds);
    const orders = orderRows.map((r) => mapOrder(r, historyMap.get(String(r.id)) ?? []));

    const [paymentRows, auditRows] = await Promise.all([
      isAdmin
        ? this.safeQuery(`SELECT * FROM payments ORDER BY created_at DESC`)
        : orderIds.length > 0
        ? this.safeQuery(
            `SELECT * FROM payments WHERE buyer_id = $1 OR order_id = ANY($2::uuid[]) ORDER BY created_at DESC`,
            [viewer.id, orderIds]
          )
        : this.safeQuery(`SELECT * FROM payments WHERE buyer_id = $1 ORDER BY created_at DESC`, [viewer.id]),
      isAdmin
        ? this.safeQuery(`SELECT * FROM payment_audit_logs ORDER BY created_at DESC`)
        : orderIds.length > 0
        ? this.safeQuery(
            `SELECT * FROM payment_audit_logs WHERE order_id = ANY($1::uuid[]) ORDER BY created_at DESC`,
            [orderIds]
          )
        : Promise.resolve([]),
    ]);

    const convIds = convRows.map((c) => String(c.id));
    const messageRows =
      convIds.length > 0
        ? await this.safeQuery(
            `SELECT * FROM messages WHERE conversation_id = ANY($1::uuid[]) ORDER BY created_at ASC`,
            [convIds]
          )
        : [];

    return {
      version: 3,
      users,
      listings,
      cart: cartRows.map((r) => ({
        id: String(r.id),
        listingId: String(r.listing_id),
        quantityKg: num(r.quantity_kg),
        deliveryOption: r.delivery_option as DeliveryOption,
        addedAt: isoDate(r.added_at),
      })),
      requests: requestRows.map(mapRequest),
      orders,
      payments: paymentRows.map(mapPayment),
      paymentAuditLogs: auditRows.map(mapAudit),
      businessPaymentSettings,
      conversations: convRows.map((r) => ({
        id: String(r.id),
        participantIds: Array.isArray(r.participant_ids) ? r.participant_ids.map(String) : [],
        listingId: r.listing_id ? String(r.listing_id) : undefined,
        orderId: r.order_id ? String(r.order_id) : undefined,
        subject: String(r.subject),
        updatedAt: isoDate(r.updated_at),
      })),
      messages: messageRows.map((r) => ({
        id: String(r.id),
        conversationId: String(r.conversation_id),
        senderId: String(r.sender_id),
        body: String(r.body),
        readBy: Array.isArray(r.read_by) ? r.read_by.map(String) : [],
        createdAt: isoDate(r.created_at),
      })),
      notifications: notifRows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        type: r.type as NotificationType,
        titleEn: String(r.title_en),
        titleSo: String(r.title_so),
        bodyEn: String(r.body_en),
        bodySo: String(r.body_so),
        targetScreen: r.target_screen ? (String(r.target_screen) as ScreenId) : undefined,
        targetId: r.target_id ? String(r.target_id) : undefined,
        read: Boolean(r.is_read),
        createdAt: isoDate(r.created_at),
      })),
      reports: reportRows.map((r) => ({
        id: String(r.id),
        reporterId: String(r.reporter_id),
        targetType: r.target_type as 'user' | 'listing',
        targetId: String(r.target_id),
        reason: String(r.reason),
        status: r.status as 'open' | 'reviewed' | 'resolved',
        adminNote: String(r.admin_note ?? ''),
        createdAt: isoDate(r.created_at),
      })),
      settings: { language: 'so', onboardingDone: false, activeUserId: viewer.id },
    };
  }

  async createListing(
    actor: UserAccount,
    input: {
      title: string;
      species: string;
      category: FishCategory;
      description?: string;
      quantityKg: number;
      minOrderQtyKg: number;
      pricePerKg: number;
      currency: CurrencyCode;
      deliveryFee: number;
      location: string;
      qualityGrade: QualityGrade;
      deliveryOption: DeliveryOption;
      catchDate: string;
      status: ListingStatus;
      imageUrl?: string;
    }
  ): Promise<FishListing> {
    if (!isSellerRole(actor.role) && actor.role !== 'admin') {
      throw new StoreError(403, 'Only fishermen, suppliers, traders, or admins can publish products.');
    }
    const quantityKg = Number(input.quantityKg);
    const minOrderQtyKg = Number(input.minOrderQtyKg);
    const pricePerKg = Number(input.pricePerKg);
    const deliveryFee = Math.max(0, Number(input.deliveryFee ?? 0));
    if (!input.title?.trim() || !input.species?.trim() || quantityKg <= 0 || minOrderQtyKg <= 0 || pricePerKg <= 0) {
      throw new StoreError(400, 'Enter valid title, species, quantity, minimum order, and unit price.');
    }
    if (minOrderQtyKg > quantityKg) {
      throw new StoreError(400, 'Minimum order quantity cannot exceed available stock.');
    }
    const imageUrl =
      this.normalizeImageInput(input.imageUrl, 'fish') ?? '/src/assets/images/yellowfin_tuna_1798033587443.jpg';

    return this.withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO listings
         (seller_id, title, species, category, description, quantity_kg, min_order_qty_kg, price_per_kg, currency, delivery_fee, location, quality_grade, delivery_option, catch_date, status, image_url, is_demo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,FALSE)
         RETURNING *`,
        [
          actor.id,
          input.title.trim(),
          input.species.trim(),
          input.category,
          String(input.description ?? '').trim(),
          quantityKg,
          minOrderQtyKg,
          pricePerKg,
          input.currency === 'SOS' ? 'SOS' : 'USD',
          deliveryFee,
          String(input.location ?? actor.location).trim(),
          input.qualityGrade || 'fresh_daily',
          input.deliveryOption || 'local_delivery',
          input.catchDate || new Date().toISOString().slice(0, 10),
          input.status || 'available',
          imageUrl,
        ]
      );
      const listing = mapListing(res.rows[0]);
      const buyers = await client.query(
        `SELECT id FROM users WHERE role IN ('buyer', 'restaurant_hotel', 'trader') AND id <> $1 LIMIT 6`,
        [actor.id]
      );
      for (const b of buyers.rows) {
        await this.appendNotification(
          client,
          String(b.id),
          'new_product',
          `New catch: ${listing.species}`,
          `Kalluun cusub: ${listing.species}`,
          `${listing.quantityKg} kg in ${listing.location} (${listing.pricePerKg} ${listing.currency}/kg).`,
          `${listing.quantityKg} kg ee ${listing.location} (${listing.pricePerKg} ${listing.currency}/kg).`,
          'product_detail',
          listing.id
        );
      }
      return listing;
    });
  }

  async updateListing(actor: UserAccount, id: string, patch: Partial<FishListing>): Promise<FishListing> {
    return this.withTransaction(async (client) => {
      const existing = await client.query(`SELECT * FROM listings WHERE id = $1 FOR UPDATE`, [id]);
      if (!existing.rows[0]) throw new StoreError(404, 'Listing not found.');
      const cur = mapListing(existing.rows[0]);
      if (cur.sellerId !== actor.id && actor.role !== 'admin') {
        throw new StoreError(403, 'Permission denied.');
      }

      const nextQty = patch.quantityKg !== undefined ? Number(patch.quantityKg) : cur.quantityKg;
      const nextMin = patch.minOrderQtyKg !== undefined ? Number(patch.minOrderQtyKg) : cur.minOrderQtyKg;
      const nextPrice = patch.pricePerKg !== undefined ? Number(patch.pricePerKg) : cur.pricePerKg;
      if (nextQty < 0 || nextMin <= 0 || nextPrice <= 0 || (nextQty > 0 && nextMin > nextQty)) {
        throw new StoreError(400, 'Invalid numeric quantity, minimum order, or price.');
      }
      const nextImg = patch.imageUrl ? this.normalizeImageInput(patch.imageUrl, 'fish') ?? cur.imageUrl : cur.imageUrl;

      const upd = await client.query(
        `UPDATE listings
         SET title=$1, species=$2, category=$3, description=$4, quantity_kg=$5, min_order_qty_kg=$6,
             price_per_kg=$7, currency=$8, delivery_fee=$9, location=$10, quality_grade=$11,
             delivery_option=$12, catch_date=$13, status=$14, image_url=$15, updated_at=now()
         WHERE id=$16 RETURNING *`,
        [
          patch.title?.trim() ?? cur.title,
          patch.species?.trim() ?? cur.species,
          patch.category ?? cur.category,
          patch.description !== undefined ? patch.description.trim() : cur.description,
          nextQty,
          nextMin,
          nextPrice,
          patch.currency === 'SOS' || patch.currency === 'USD' ? patch.currency : cur.currency,
          patch.deliveryFee !== undefined ? Math.max(0, Number(patch.deliveryFee) || 0) : cur.deliveryFee,
          patch.location?.trim() ?? cur.location,
          patch.qualityGrade ?? cur.qualityGrade,
          patch.deliveryOption ?? cur.deliveryOption,
          patch.catchDate ?? cur.catchDate,
          patch.status ?? cur.status,
          nextImg,
          id,
        ]
      );
      return mapListing(upd.rows[0]);
    });
  }

  async deleteListing(actor: UserAccount, id: string): Promise<void> {
    await this.withTransaction(async (client) => {
      const existing = await client.query(`SELECT seller_id FROM listings WHERE id = $1 FOR UPDATE`, [id]);
      if (!existing.rows[0]) throw new StoreError(404, 'Listing not found.');
      if (String(existing.rows[0].seller_id) !== actor.id && actor.role !== 'admin') {
        throw new StoreError(403, 'Permission denied.');
      }
      await client.query(`DELETE FROM listings WHERE id = $1`, [id]);
    });
  }

  async addToCart(
    actor: UserAccount,
    listingId: string,
    quantityKg: number,
    deliveryOption: DeliveryOption
  ): Promise<CartItem[]> {
    const qty = Number(quantityKg);
    return this.withTransaction(async (client) => {
      const lRes = await client.query(`SELECT * FROM listings WHERE id = $1`, [listingId]);
      if (!lRes.rows[0]) throw new StoreError(404, 'Product not found.');
      const listing = mapListing(lRes.rows[0]);
      if (listing.sellerId === actor.id) {
        throw new StoreError(400, 'You cannot add your own product to cart.');
      }
      if (!Number.isFinite(qty) || qty < listing.minOrderQtyKg) {
        throw new StoreError(400, `Minimum order quantity is ${listing.minOrderQtyKg} kg.`);
      }
      if (qty > listing.quantityKg) {
        throw new StoreError(400, `Only ${listing.quantityKg} kg available.`);
      }
      await client.query(
        `INSERT INTO cart_items (user_id, listing_id, quantity_kg, delivery_option)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, listing_id)
         DO UPDATE SET quantity_kg = LEAST($5::numeric, cart_items.quantity_kg + EXCLUDED.quantity_kg),
                       delivery_option = EXCLUDED.delivery_option`,
        [actor.id, listingId, qty, deliveryOption, listing.quantityKg]
      );
      const rows = await client.query(`SELECT * FROM cart_items WHERE user_id = $1 ORDER BY added_at ASC`, [actor.id]);
      return rows.rows.map((r) => ({
        id: String(r.id),
        listingId: String(r.listing_id),
        quantityKg: num(r.quantity_kg),
        deliveryOption: r.delivery_option as DeliveryOption,
        addedAt: isoDate(r.added_at),
      }));
    });
  }

  async updateCartItem(
    actor: UserAccount,
    cartItemId: string,
    quantityKg: number,
    deliveryOption: DeliveryOption
  ): Promise<CartItem[]> {
    const qty = Number(quantityKg);
    return this.withTransaction(async (client) => {
      const res = await client.query(
        `SELECT ci.id, l.min_order_qty_kg, l.quantity_kg AS stock_kg
         FROM cart_items ci JOIN listings l ON l.id = ci.listing_id
         WHERE ci.id = $1 AND ci.user_id = $2`,
        [cartItemId, actor.id]
      );
      if (!res.rows[0]) throw new StoreError(404, 'Cart item not found.');
      const minQty = num(res.rows[0].min_order_qty_kg);
      const stockKg = num(res.rows[0].stock_kg);
      if (!Number.isFinite(qty) || qty < minQty) throw new StoreError(400, `Minimum order is ${minQty} kg.`);
      if (qty > stockKg) throw new StoreError(400, `Maximum available is ${stockKg} kg.`);
      await client.query(
        `UPDATE cart_items SET quantity_kg = $1, delivery_option = $2 WHERE id = $3 AND user_id = $4`,
        [qty, deliveryOption, cartItemId, actor.id]
      );
      const rows = await client.query(`SELECT * FROM cart_items WHERE user_id = $1 ORDER BY added_at ASC`, [actor.id]);
      return rows.rows.map((r) => ({
        id: String(r.id),
        listingId: String(r.listing_id),
        quantityKg: num(r.quantity_kg),
        deliveryOption: r.delivery_option as DeliveryOption,
        addedAt: isoDate(r.added_at),
      }));
    });
  }

  async removeFromCart(actor: UserAccount, cartItemId: string): Promise<void> {
    await this.safeQuery(`DELETE FROM cart_items WHERE id = $1 AND user_id = $2`, [cartItemId, actor.id]);
  }

  async clearCart(actor: UserAccount): Promise<void> {
    await this.safeQuery(`DELETE FROM cart_items WHERE user_id = $1`, [actor.id]);
  }

  private async createOrderRow(
    client: PoolClient,
    buyer: UserAccount,
    listing: FishListing,
    quantityKg: number,
    deliveryOption: DeliveryOption,
    deliveryNote: string,
    requestId?: string
  ): Promise<Order> {
    const pricing = calculateOrderPricing(listing, quantityKg, deliveryOption);
    const orderRef = `AIF-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
    const res = await client.query(
      `INSERT INTO orders
       (order_ref, listing_id, request_id, buyer_id, seller_id, species_snapshot, listing_title_snapshot, image_snapshot, location_snapshot,
        quantity_kg, unit_price, currency, subtotal, delivery_fee, total_payable, delivery_option, delivery_note, stock_deducted, status, payment_status, is_demo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,FALSE,'awaiting_payment','unpaid',FALSE)
       RETURNING *`,
      [
        orderRef,
        listing.id,
        requestId ?? null,
        buyer.id,
        listing.sellerId,
        listing.species,
        listing.title,
        listing.imageUrl,
        listing.location,
        pricing.quantityKg,
        pricing.unitPrice,
        pricing.currency,
        pricing.subtotal,
        pricing.deliveryFee,
        pricing.totalPayable,
        deliveryOption,
        deliveryNote.trim(),
      ]
    );
    const orderId = String(res.rows[0].id);
    await client.query(
      `INSERT INTO order_history (order_id, status, note, actor_id, actor_name) VALUES ($1, 'pending', 'Order created.', $2, $3)`,
      [orderId, buyer.id, buyer.fullName]
    );
    await client.query(
      `INSERT INTO order_history (order_id, status, note, actor_id, actor_name) VALUES ($1, 'awaiting_payment', 'Ready for EVC Plus payment.', NULL, 'System')`,
      [orderId]
    );
    await this.appendNotification(
      client,
      listing.sellerId,
      'order_status',
      `New order ${orderRef}`,
      `Dalab cusub ${orderRef}`,
      `${buyer.businessName} ordered ${pricing.quantityKg} kg ${listing.species} (${pricing.totalPayable} ${pricing.currency}).`,
      `${buyer.businessName} wuxuu dalbaday ${pricing.quantityKg} kg ${listing.species}.`,
      'orders',
      orderId
    );
    return mapOrder(res.rows[0], [
      { status: 'pending', timestamp: new Date().toISOString(), note: 'Order created.', actorName: buyer.fullName },
      { status: 'awaiting_payment', timestamp: new Date().toISOString(), note: 'Ready for EVC Plus payment.', actorName: 'System' },
    ]);
  }

  async checkoutCart(actor: UserAccount, deliveryNote: string): Promise<Order[]> {
    return this.withTransaction(async (client) => {
      const cartRes = await client.query(
        `SELECT ci.quantity_kg, ci.delivery_option, l.*
         FROM cart_items ci JOIN listings l ON l.id = ci.listing_id
         WHERE ci.user_id = $1 FOR UPDATE OF l`,
        [actor.id]
      );
      if (cartRes.rows.length === 0) throw new StoreError(400, 'Cart is empty.');
      const orders: Order[] = [];
      for (const r of cartRes.rows) {
        const listing = mapListing(r);
        const qty = num(r.quantity_kg);
        if (qty < listing.minOrderQtyKg || qty > listing.quantityKg) {
          throw new StoreError(400, `Check quantity for ${listing.species}.`);
        }
        orders.push(await this.createOrderRow(client, actor, listing, qty, r.delivery_option as DeliveryOption, deliveryNote));
      }
      await client.query(`DELETE FROM cart_items WHERE user_id = $1`, [actor.id]);
      return orders;
    });
  }

  async createOrderFromListing(
    actor: UserAccount,
    input: { listingId: string; quantityKg: number; deliveryOption: DeliveryOption; deliveryNote?: string; requestId?: string }
  ): Promise<Order> {
    const qty = Number(input.quantityKg);
    return this.withTransaction(async (client) => {
      const lRes = await client.query(`SELECT * FROM listings WHERE id = $1 FOR UPDATE`, [input.listingId]);
      if (!lRes.rows[0]) throw new StoreError(404, 'Product not found.');
      const listing = mapListing(lRes.rows[0]);
      if (listing.sellerId === actor.id) throw new StoreError(400, 'Cannot order your own product.');
      if (!Number.isFinite(qty) || qty < listing.minOrderQtyKg) throw new StoreError(400, `Minimum order is ${listing.minOrderQtyKg} kg.`);
      if (qty > listing.quantityKg) throw new StoreError(400, `Only ${listing.quantityKg} kg available.`);
      return this.createOrderRow(client, actor, listing, qty, input.deliveryOption || listing.deliveryOption, input.deliveryNote ?? '', input.requestId);
    });
  }

  async transitionOrderStatus(actor: UserAccount, orderId: string, nextStatus: OrderStatus, note = ''): Promise<Order> {
    return this.withTransaction(async (client) => {
      const oRes = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
      if (!oRes.rows[0]) throw new StoreError(404, 'Order not found.');
      const row = oRes.rows[0];
      const sellerId = String(row.seller_id);
      const buyerId = String(row.buyer_id);
      const isAdmin = actor.role === 'admin';
      if (sellerId !== actor.id && buyerId !== actor.id && !isAdmin) {
        throw new StoreError(403, 'Unauthorized to update this order.');
      }
      if (nextStatus === 'payment_verified' && !isAdmin) {
        throw new StoreError(403, 'Only an administrator can mark an order payment_verified.');
      }
      if (['processing', 'ready_for_delivery', 'completed'].includes(nextStatus) && row.payment_status !== 'verified') {
        throw new StoreError(409, 'Cannot release order until an administrator verifies EVC Plus payment.');
      }

      let stockDeducted = Boolean(row.stock_deducted);
      if (stockDeducted && (nextStatus === 'cancelled' || nextStatus === 'rejected')) {
        await client.query(
          `UPDATE listings SET quantity_kg = quantity_kg + $1,
             status = CASE WHEN status = 'sold_out' THEN 'available' ELSE status END,
             updated_at = now()
           WHERE id = $2`,
          [num(row.quantity_kg), row.listing_id]
        );
        stockDeducted = false;
      }

      const upd = await client.query(
        `UPDATE orders SET status = $1, stock_deducted = $2, updated_at = now() WHERE id = $3 RETURNING *`,
        [nextStatus, stockDeducted, orderId]
      );
      await client.query(
        `INSERT INTO order_history (order_id, status, note, actor_id, actor_name) VALUES ($1,$2,$3,$4,$5)`,
        [orderId, nextStatus, note.trim() || `Order updated to ${nextStatus.replace(/_/g, ' ')}.`, actor.id, actor.fullName]
      );
      const recipientId = actor.id === sellerId ? buyerId : sellerId;
      await this.appendNotification(
        client,
        recipientId,
        'order_status',
        `Order ${row.order_ref}: ${nextStatus.replace(/_/g, ' ')}`,
        `Dalabka ${row.order_ref}: ${nextStatus.replace(/_/g, ' ')}`,
        `${actor.fullName} updated status.`,
        `${actor.fullName} wuxuu cusbooneysiiyay xaaladda.`,
        'orders',
        orderId
      );
      const hRes = await client.query(`SELECT status, note, actor_name, created_at FROM order_history WHERE order_id = $1 ORDER BY created_at ASC`, [orderId]);
      return mapOrder(
        upd.rows[0],
        hRes.rows.map((h) => ({ status: h.status as OrderStatus, timestamp: isoDate(h.created_at), note: String(h.note), actorName: String(h.actor_name) }))
      );
    });
  }

  async submitPayment(
    actor: UserAccount,
    input: { orderId: string; evcSenderPhone: string; txRef: string; amountSent: number; paidAt?: string; receiptImageUrl?: string }
  ): Promise<PaymentRecord> {
    const cleanRef = String(input.txRef ?? '').trim().toUpperCase();
    const cleanPhone = String(input.evcSenderPhone ?? '').trim();
    const amountSent = Number(input.amountSent);
    if (!cleanRef || cleanRef.length < 5) throw new StoreError(400, 'Enter a valid Transaction ID (min 5 characters).');
    if (!cleanPhone || cleanPhone.length < 7) throw new StoreError(400, 'Enter a valid sender EVC phone number.');
    if (!Number.isFinite(amountSent) || amountSent <= 0) throw new StoreError(400, 'Enter a valid positive amount sent.');
    const receiptUrl = this.normalizeImageInput(input.receiptImageUrl, 'receipt');

    return this.withTransaction(async (client) => {
      const oRes = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [input.orderId]);
      if (!oRes.rows[0]) throw new StoreError(404, 'Order not found.');
      const ord = oRes.rows[0];
      if (String(ord.buyer_id) !== actor.id && actor.role !== 'admin') {
        throw new StoreError(403, 'Only the order buyer can submit payment details.');
      }

      const pRes = await client.query(
        `INSERT INTO payments (order_id, order_ref, buyer_id, evc_sender_phone, tx_ref, amount_sent, expected_amount, currency, paid_at, receipt_image_url, status, admin_note, is_demo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'payment_submitted','',FALSE)
         RETURNING *`,
        [ord.id, ord.order_ref, actor.id, cleanPhone, cleanRef, amountSent, ord.total_payable, ord.currency, input.paidAt || new Date().toISOString(), receiptUrl ?? null]
      );
      const payment = mapPayment(pRes.rows[0]);

      await client.query(
        `UPDATE orders SET status = 'payment_submitted', payment_status = 'payment_submitted', latest_payment_id = $1, updated_at = now() WHERE id = $2`,
        [payment.id, ord.id]
      );
      await client.query(
        `INSERT INTO order_history (order_id, status, note, actor_id, actor_name) VALUES ($1,'payment_submitted',$2,$3,$4)`,
        [ord.id, `Buyer submitted EVC Ref ${cleanRef} (${amountSent} ${ord.currency}).`, actor.id, actor.fullName]
      );
      const admins = await client.query(`SELECT id FROM users WHERE role = 'admin'`);
      for (const a of admins.rows) {
        await this.appendNotification(
          client,
          String(a.id),
          'payment_submitted',
          `New EVC payment submitted (${ord.order_ref})`,
          `Lacag EVC cusub ayaa la soo diray (${ord.order_ref})`,
          `Ref ${cleanRef} · ${amountSent} ${ord.currency} from ${cleanPhone}.`,
          `Tixraac ${cleanRef} · ${amountSent} ${ord.currency} (${cleanPhone}).`,
          'payment_verification',
          payment.id
        );
      }
      return payment;
    });
  }

  async adminReviewPayment(
    admin: UserAccount,
    paymentId: string,
    decision: Exclude<PaymentStatus, 'unpaid' | 'payment_submitted'>,
    adminNote: string
  ): Promise<{ payment: PaymentRecord; auditEntry: PaymentAuditLog }> {
    if (admin.role !== 'admin') throw new StoreError(403, 'Only Administrators can verify or reject EVC Plus payments.');
    const cleanNote = String(adminNote ?? '').trim();
    if (!cleanNote) throw new StoreError(400, 'An administrator verification note is required.');
    const allowed: PaymentStatus[] = ['under_verification', 'verified', 'rejected', 'refunded'];
    if (!allowed.includes(decision)) throw new StoreError(400, 'Invalid payment decision.');

    return this.withTransaction(async (client) => {
      const pRes = await client.query(`SELECT * FROM payments WHERE id = $1 FOR UPDATE`, [paymentId]);
      if (!pRes.rows[0]) throw new StoreError(404, 'Payment record not found.');
      const pay = pRes.rows[0];
      const oRes = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [pay.order_id]);
      if (!oRes.rows[0]) throw new StoreError(404, 'Linked order not found.');
      const ord = oRes.rows[0];

      let nextOrderStatus: OrderStatus = ord.status as OrderStatus;
      let stockDeducted = Boolean(ord.stock_deducted);
      if (decision === 'verified') {
        nextOrderStatus = 'payment_verified';
        if (!stockDeducted) {
          await client.query(
            `UPDATE listings
             SET quantity_kg = GREATEST(0, quantity_kg - $1),
                 status = CASE
                   WHEN GREATEST(0, quantity_kg - $1) = 0 THEN 'sold_out'
                   WHEN GREATEST(0, quantity_kg - $1) < 25 THEN 'low_stock'
                   ELSE status END,
                 updated_at = now()
             WHERE id = $2`,
            [num(ord.quantity_kg), ord.listing_id]
          );
          stockDeducted = true;
        }
      } else if (decision === 'rejected') {
        nextOrderStatus = 'awaiting_payment';
      } else if (decision === 'refunded') {
        nextOrderStatus = 'cancelled';
        if (stockDeducted) {
          await client.query(
            `UPDATE listings
             SET quantity_kg = quantity_kg + $1,
                 status = CASE WHEN status = 'sold_out' THEN 'available' ELSE status END,
                 updated_at = now()
             WHERE id = $2`,
            [num(ord.quantity_kg), ord.listing_id]
          );
          stockDeducted = false;
        }
      }

      const updPay = await client.query(
        `UPDATE payments SET status=$1, admin_note=$2, verified_by_admin_id=$3, verified_by_admin_name=$4, verified_at=now(), updated_at=now()
         WHERE id=$5 RETURNING *`,
        [decision, cleanNote, admin.id, admin.fullName, paymentId]
      );
      await client.query(
        `UPDATE orders SET status=$1, payment_status=$2, stock_deducted=$3, updated_at=now() WHERE id=$4`,
        [nextOrderStatus, decision, stockDeducted, ord.id]
      );
      await client.query(
        `INSERT INTO order_history (order_id, status, note, actor_id, actor_name) VALUES ($1,$2,$3,$4,$5)`,
        [ord.id, nextOrderStatus, `Admin (${decision}): ${cleanNote}`, admin.id, admin.fullName]
      );
      const audRes = await client.query(
        `INSERT INTO payment_audit_logs (payment_id, order_id, order_ref, tx_ref, admin_id, admin_name, prev_status, next_status, amount_sent, expected_amount, currency, note)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [pay.id, ord.id, ord.order_ref, pay.tx_ref, admin.id, admin.fullName, pay.status, decision, pay.amount_sent, pay.expected_amount, pay.currency, cleanNote]
      );
      await this.appendNotification(
        client,
        String(pay.buyer_id),
        'payment_verified',
        `Payment ${pay.tx_ref}: ${decision.replace('_', ' ')}`,
        `Lacagta ${pay.tx_ref}: ${decision.replace('_', ' ')}`,
        cleanNote,
        cleanNote,
        'payment_status',
        String(ord.id)
      );
      if (decision === 'verified') {
        await this.appendNotification(
          client,
          String(ord.seller_id),
          'payment_verified',
          `Payment verified for ${ord.order_ref}`,
          `Lacagta dalabka ${ord.order_ref} waa la xaqiijiyay`,
          'You may now process and dispatch the order.',
          'Hadda waad diyaarin kartaa oo diri kartaa dalabkan.',
          'orders',
          String(ord.id)
        );
      }
      return { payment: mapPayment(updPay.rows[0]), auditEntry: mapAudit(audRes.rows[0]) };
    });
  }

  async updateBusinessPaymentSettings(
    admin: UserAccount,
    patch: Omit<BusinessPaymentSettings, 'updatedAt' | 'updatedBy'>
  ): Promise<BusinessPaymentSettings> {
    if (admin.role !== 'admin') throw new StoreError(403, 'Only Administrators can modify business payment settings.');
    if (!patch.evcReceivingNumber?.trim() || !patch.businessName?.trim() || Number(patch.sosPerUsdRate) <= 0) {
      throw new StoreError(400, 'Enter valid business name, EVC number, and exchange rate.');
    }
    const currencies = Array.isArray(patch.supportedCurrencies) && patch.supportedCurrencies.length > 0 ? patch.supportedCurrencies : ['USD', 'SOS'];
    const rows = await this.safeQuery(
      `INSERT INTO business_payment_settings (id, business_name, evc_receiving_number, instructions_en, instructions_so, supported_currencies, sos_per_usd_rate, verification_method, updated_at, updated_by)
       VALUES (1, $1, $2, $3, $4, $5::currency_code[], $6, 'manual_admin', now(), $7)
       ON CONFLICT (id) DO UPDATE
       SET business_name = EXCLUDED.business_name,
           evc_receiving_number = EXCLUDED.evc_receiving_number,
           instructions_en = EXCLUDED.instructions_en,
           instructions_so = EXCLUDED.instructions_so,
           supported_currencies = EXCLUDED.supported_currencies,
           sos_per_usd_rate = EXCLUDED.sos_per_usd_rate,
           updated_at = now(),
           updated_by = EXCLUDED.updated_by
       RETURNING *`,
      [patch.businessName.trim(), patch.evcReceivingNumber.trim(), String(patch.instructionsEn ?? '').trim(), String(patch.instructionsSo ?? '').trim(), currencies, Number(patch.sosPerUsdRate), admin.fullName]
    );
    return mapSettings(rows[0]);
  }

  async createRequest(actor: UserAccount, input: { species: string; category: FishCategory; quantityKg: number; minPrice: number; maxPrice: number; currency: CurrencyCode; preferredLocation: string; deliveryOption: DeliveryOption; notes?: string; linkedListingId?: string }): Promise<PurchaseRequest> {
    const qty = Number(input.quantityKg);
    const minPrice = Number(input.minPrice);
    const maxPrice = Number(input.maxPrice);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(maxPrice) || maxPrice <= 0 || !Number.isFinite(minPrice) || minPrice < 0 || minPrice > maxPrice) {
      throw new StoreError(400, 'Check quantity and price range.');
    }
    const rows = await this.safeQuery(
      `INSERT INTO purchase_requests (buyer_id, species, category, quantity_kg, min_price, max_price, currency, preferred_location, delivery_option, notes, status, linked_listing_id, is_demo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'open',$11,FALSE) RETURNING *`,
      [actor.id, String(input.species ?? '').trim(), input.category, qty, minPrice, maxPrice, input.currency === 'SOS' ? 'SOS' : 'USD', String(input.preferredLocation ?? actor.location).trim(), input.deliveryOption || 'local_delivery', String(input.notes ?? '').trim(), input.linkedListingId ?? null]
    );
    return mapRequest(rows[0]);
  }

  async updateRequestStatus(actor: UserAccount, id: string, status: RequestStatus): Promise<PurchaseRequest> {
    const rows = await this.safeQuery(`SELECT * FROM purchase_requests WHERE id = $1`, [id]);
    if (!rows[0]) throw new StoreError(404, 'Purchase request not found.');
    if (String(rows[0].buyer_id) !== actor.id && actor.role !== 'admin') throw new StoreError(403, 'Permission denied.');
    const upd = await this.safeQuery(`UPDATE purchase_requests SET status = $1 WHERE id = $2 RETURNING *`, [status, id]);
    return mapRequest(upd[0]);
  }

  async deleteRequest(actor: UserAccount, id: string): Promise<void> {
    const rows = await this.safeQuery(`SELECT buyer_id FROM purchase_requests WHERE id = $1`, [id]);
    if (!rows[0]) throw new StoreError(404, 'Purchase request not found.');
    if (String(rows[0].buyer_id) !== actor.id && actor.role !== 'admin') throw new StoreError(403, 'Permission denied.');
    await this.safeQuery(`DELETE FROM purchase_requests WHERE id = $1`, [id]);
  }

  async openConversation(actor: UserAccount, otherUserId: string, subject: string, listingId?: string, orderId?: string): Promise<Conversation> {
    const other = await this.getUserById(otherUserId);
    if (!other) throw new StoreError(404, 'Recipient user not found.');
    const existing = await this.safeQuery(
      `SELECT * FROM conversations
       WHERE $1::uuid = ANY(participant_ids) AND $2::uuid = ANY(participant_ids)
         AND ($3::uuid IS NULL OR order_id = $3::uuid)
         AND ($4::uuid IS NULL OR listing_id = $4::uuid)
       LIMIT 1`,
      [actor.id, otherUserId, orderId ?? null, listingId ?? null]
    );
    if (existing[0]) {
      return { id: String(existing[0].id), participantIds: existing[0].participant_ids as string[], listingId: existing[0].listing_id ? String(existing[0].listing_id) : undefined, orderId: existing[0].order_id ? String(existing[0].order_id) : undefined, subject: String(existing[0].subject), updatedAt: isoDate(existing[0].updated_at) };
    }
    const created = await this.safeQuery(
      `INSERT INTO conversations (participant_ids, listing_id, order_id, subject) VALUES ($1::uuid[], $2, $3, $4) RETURNING *`,
      [[actor.id, otherUserId], listingId ?? null, orderId ?? null, String(subject ?? 'Marketplace inquiry').trim().slice(0, 140)]
    );
    return { id: String(created[0].id), participantIds: created[0].participant_ids as string[], listingId: created[0].listing_id ? String(created[0].listing_id) : undefined, orderId: created[0].order_id ? String(created[0].order_id) : undefined, subject: String(created[0].subject), updatedAt: isoDate(created[0].updated_at) };
  }

  async sendMessage(actor: UserAccount, conversationId: string, body: string): Promise<Message> {
    const clean = String(body ?? '').trim();
    if (!clean) throw new StoreError(400, 'Message cannot be empty.');
    return this.withTransaction(async (client) => {
      const cRes = await client.query(`SELECT * FROM conversations WHERE id = $1`, [conversationId]);
      if (!cRes.rows[0]) throw new StoreError(404, 'Conversation not found.');
      const participants = (cRes.rows[0].participant_ids as string[]).map(String);
      if (!participants.includes(actor.id) && actor.role !== 'admin') throw new StoreError(403, 'Not a participant in this conversation.');
      const mRes = await client.query(
        `INSERT INTO messages (conversation_id, sender_id, body, read_by) VALUES ($1,$2,$3,ARRAY[$2]::uuid[]) RETURNING *`,
        [conversationId, actor.id, clean.slice(0, 2000)]
      );
      await client.query(`UPDATE conversations SET updated_at = now() WHERE id = $1`, [conversationId]);
      const recipientId = participants.find((id) => id !== actor.id);
      if (recipientId) {
        await this.appendNotification(client, recipientId, 'inquiry', `Message from ${actor.fullName}`, `Fariin ka timid ${actor.fullName}`, clean.slice(0, 90), clean.slice(0, 90), 'messages', conversationId);
      }
      const m = mRes.rows[0];
      return { id: String(m.id), conversationId: String(m.conversation_id), senderId: String(m.sender_id), body: String(m.body), readBy: (m.read_by as string[]).map(String), createdAt: isoDate(m.created_at) };
    });
  }

  async markConversationRead(actor: UserAccount, conversationId: string): Promise<void> {
    await this.safeQuery(
      `UPDATE messages SET read_by = array_append(read_by, $1::uuid)
       WHERE conversation_id = $2 AND NOT ($1::uuid = ANY(read_by))
         AND EXISTS (SELECT 1 FROM conversations c WHERE c.id = $2 AND ($1::uuid = ANY(c.participant_ids) OR $3 = 'admin'))`,
      [actor.id, conversationId, actor.role]
    );
  }

  async markNotificationRead(actor: UserAccount, id: string): Promise<void> {
    await this.safeQuery(`UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2`, [id, actor.id]);
  }

  async markAllNotificationsRead(actor: UserAccount): Promise<void> {
    await this.safeQuery(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`, [actor.id]);
  }

  async submitReport(actor: UserAccount, targetType: 'user' | 'listing', targetId: string, reason: string): Promise<ReportItem> {
    const clean = String(reason ?? '').trim();
    if (!clean) throw new StoreError(400, 'Reason is required.');
    return this.withTransaction(async (client) => {
      const rRes = await client.query(
        `INSERT INTO reports (reporter_id, target_type, target_id, reason, status, admin_note) VALUES ($1,$2,$3,$4,'open','') RETURNING *`,
        [actor.id, targetType === 'user' ? 'user' : 'listing', targetId, clean.slice(0, 1000)]
      );
      const admins = await client.query(`SELECT id FROM users WHERE role = 'admin'`);
      for (const a of admins.rows) {
        await this.appendNotification(client, String(a.id), 'admin_review', `New ${targetType} report`, `Warbixin cusub (${targetType})`, clean.slice(0, 90), clean.slice(0, 90), 'admin_dashboard');
      }
      const r = rRes.rows[0];
      return { id: String(r.id), reporterId: String(r.reporter_id), targetType: r.target_type as 'user' | 'listing', targetId: String(r.target_id), reason: String(r.reason), status: r.status as 'open' | 'reviewed' | 'resolved', adminNote: String(r.admin_note ?? ''), createdAt: isoDate(r.created_at) };
    });
  }

  async updateReport(admin: UserAccount, reportId: string, status: 'open' | 'reviewed' | 'resolved', adminNote: string): Promise<ReportItem> {
    if (admin.role !== 'admin') throw new StoreError(403, 'Admin required.');
    const rows = await this.safeQuery(`UPDATE reports SET status = $1, admin_note = $2 WHERE id = $3 RETURNING *`, [status, String(adminNote ?? '').trim(), reportId]);
    if (!rows[0]) throw new StoreError(404, 'Report not found.');
    const r = rows[0];
    return { id: String(r.id), reporterId: String(r.reporter_id), targetType: r.target_type as 'user' | 'listing', targetId: String(r.target_id), reason: String(r.reason), status: r.status as 'open' | 'reviewed' | 'resolved', adminNote: String(r.admin_note ?? ''), createdAt: isoDate(r.created_at) };
  }

  async toggleUserVerified(admin: UserAccount, userId: string): Promise<UserAccount> {
    if (admin.role !== 'admin') throw new StoreError(403, 'Admin required.');
    const rows = await this.safeQuery(
      `UPDATE users SET verified = NOT verified,
         account_status = CASE WHEN NOT verified AND account_status = 'pending_verification' THEN 'active' ELSE account_status END,
         updated_at = now()
       WHERE id = $1 RETURNING *`,
      [userId]
    );
    if (!rows[0]) throw new StoreError(404, 'User not found.');
    return mapUser(rows[0]);
  }

  async setUserAccountStatus(admin: UserAccount, userId: string, status: AccountStatus): Promise<UserAccount> {
    if (admin.role !== 'admin') throw new StoreError(403, 'Admin required.');
    if (userId === admin.id) throw new StoreError(400, 'Cannot modify your own account status.');
    const rows = await this.safeQuery(`UPDATE users SET account_status = $1, updated_at = now() WHERE id = $2 RETURNING *`, [status, userId]);
    if (!rows[0]) throw new StoreError(404, 'User not found.');
    return mapUser(rows[0]);
  }

  async setListingModerationStatus(admin: UserAccount, listingId: string, status: ListingStatus): Promise<FishListing> {
    if (admin.role !== 'admin') throw new StoreError(403, 'Admin required.');
    const rows = await this.safeQuery(`UPDATE listings SET status = $1, updated_at = now() WHERE id = $2 RETURNING *`, [status, listingId]);
    if (!rows[0]) throw new StoreError(404, 'Listing not found.');
    return mapListing(rows[0]);
  }

  async getAnalytics(): Promise<StoreAnalytics> {
    const [settingsRows, countRows, payRows, speciesRows, demoRows] = await Promise.all([
      this.safeQuery(`SELECT sos_per_usd_rate FROM business_payment_settings WHERE id = 1 LIMIT 1`),
      this.safeQuery(
        `SELECT
           (SELECT COUNT(*) FROM users)::int AS total_users,
           (SELECT COUNT(*) FROM users WHERE role IN ('fisherman','supplier','trader') AND account_status='active')::int AS active_sellers,
           (SELECT COUNT(*) FROM users WHERE role IN ('buyer','restaurant_hotel','trader') AND account_status='active')::int AS active_buyers,
           (SELECT COUNT(*) FROM listings)::int AS total_listings,
           (SELECT COUNT(*) FROM orders)::int AS total_orders,
           (SELECT COUNT(*) FROM payment_audit_logs)::int AS audit_log_count`
      ),
      this.safeQuery(`SELECT status, amount_sent, currency FROM payments`),
      this.safeQuery(`SELECT species_snapshot AS species, SUM(quantity_kg)::numeric AS total_kg FROM orders GROUP BY species_snapshot ORDER BY total_kg DESC LIMIT 5`),
      this.safeQuery(`SELECT EXISTS (SELECT 1 FROM orders WHERE is_demo = TRUE) OR EXISTS (SELECT 1 FROM listings WHERE is_demo = TRUE) AS has_demo`),
    ]);
    const rate = num(settingsRows[0]?.sos_per_usd_rate) || 26000;
    const toUsd = (amt: number, cur: string) => (cur === 'USD' ? amt : amt / rate);
    let verifiedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;
    let salesUsd = 0;
    for (const p of payRows) {
      if (p.status === 'verified') {
        verifiedCount += 1;
        salesUsd += toUsd(num(p.amount_sent), String(p.currency));
      } else if (p.status === 'payment_submitted' || p.status === 'under_verification') {
        pendingCount += 1;
      } else if (p.status === 'rejected') {
        rejectedCount += 1;
      }
    }
    const c = countRows[0] ?? {};
    return {
      totalUsers: num(c.total_users),
      activeSellers: num(c.active_sellers),
      activeBuyers: num(c.active_buyers),
      totalListings: num(c.total_listings),
      totalOrders: num(c.total_orders),
      verifiedPaymentsCount: verifiedCount,
      pendingPaymentsCount: pendingCount,
      rejectedPaymentsCount: rejectedCount,
      totalVerifiedSalesUsd: Number(salesUsd.toFixed(2)),
      auditLogCount: num(c.audit_log_count),
      bestSellingSpecies: speciesRows.map((r) => ({ species: String(r.species), totalKg: num(r.total_kg) })),
      includesDemoRecords: Boolean(demoRows[0]?.has_demo),
      generatedAt: new Date().toISOString(),
    };
  }

  async exportBackup(admin: UserAccount): Promise<Record<string, unknown>> {
    if (admin.role !== 'admin') throw new StoreError(403, 'Only Administrators can export database backups.');
    const state = await this.getClientState(admin);
    return {
      exportedAt: new Date().toISOString(),
      exportedBy: admin.fullName,
      driver: 'postgresql',
      version: 3,
      users: state.users,
      listings: state.listings,
      requests: state.requests,
      orders: state.orders,
      payments: state.payments,
      paymentAuditLogs: state.paymentAuditLogs,
      businessPaymentSettings: state.businessPaymentSettings,
      conversations: state.conversations,
      messages: state.messages,
      reports: state.reports,
    };
  }

  async resetDemoData(admin: UserAccount): Promise<void> {
    if (admin.role !== 'admin') throw new StoreError(403, 'Only Administrators can reset demo data.');
    if (!this.enableDemoSeed) throw new StoreError(403, 'Demo reset is disabled when ENABLE_DEMO_SEED=false.');
    throw new StoreError(400, 'Use scripts/migrate-to-postgres.ts in staging to seed demo records into PostgreSQL.');
  }
}
