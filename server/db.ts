import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createSeedDatabase } from '../src/data/seedData';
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
import type { BootstrapStatusInfo, IFisheriesStore, StorageDriver } from './storeInterface';

export interface ResetTokenEntry {
  userId: string;
  code: string;
  expiresAt: number;
}

export interface ServerStoreState {
  version: number;
  adminClaimed: boolean;
  demoEnabled: boolean;
  users: UserAccount[];
  listings: FishListing[];
  cartByUser: Record<string, CartItem[]>;
  requests: PurchaseRequest[];
  orders: Order[];
  payments: PaymentRecord[];
  paymentAuditLogs: PaymentAuditLog[];
  businessPaymentSettings: BusinessPaymentSettings;
  conversations: Conversation[];
  messages: Message[];
  notifications: NotificationItem[];
  reports: ReportItem[];
  resetTokens: ResetTokenEntry[];
}

export interface StoreOptions {
  dataDir?: string;
  enableDemoSeed?: boolean;
  adminBootstrapPasscode?: string;
}

export class StoreError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'StoreError';
    this.status = status;
  }
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024; // 3.5 MB decoded

function createEmptyState(demoEnabled: boolean): ServerStoreState {
  return {
    version: 3,
    adminClaimed: false,
    demoEnabled,
    users: [],
    listings: [],
    cartByUser: {},
    requests: [],
    orders: [],
    payments: [],
    paymentAuditLogs: [],
    businessPaymentSettings: {
      businessName: 'AI Fisheries Marketplace Desk',
      evcReceivingNumber: '',
      instructionsEn:
        'Configure your official EVC Plus business receiving number in Admin Business Payment Settings. Buyers enter their sender number and Transaction ID after payment for manual admin verification.',
      instructionsSo:
        'Ku dejiso lambarka rasmiga ah ee EVC Plus qaybta Dejinta Lacag-bixinta Maamulka. Iibsadayaashu waxay geliyaan lambarka diraha iyo Transaction ID si maamuluhu u xaqiijiyo.',
      supportedCurrencies: ['USD', 'SOS'],
      sosPerUsdRate: 26000,
      verificationMethod: 'manual_admin',
      updatedAt: new Date().toISOString(),
      updatedBy: 'System',
    },
    conversations: [],
    messages: [],
    notifications: [],
    reports: [],
    resetTokens: [],
  };
}

export class FisheriesStore implements IFisheriesStore {
  readonly driver: StorageDriver = 'file_atomic';
  readonly dataDir: string;
  readonly dbFile: string;
  readonly uploadsDir: string;
  readonly enableDemoSeed: boolean;
  private readonly adminBootstrapPasscode: string;
  private state: ServerStoreState;

  ping() {
    const start = Date.now();
    const ok = fs.existsSync(this.dbFile);
    return { ok, driver: 'file_atomic' as StorageDriver, latencyMs: Date.now() - start };
  }

  close() {
    // Atomic file store has no open network pool to close.
  }

  constructor(options: StoreOptions = {}) {
    this.dataDir = path.resolve(
      options.dataDir || process.env.DATA_DIR || path.join(process.cwd(), 'data')
    );
    this.dbFile = path.join(this.dataDir, 'store.json');
    this.uploadsDir = path.join(this.dataDir, 'uploads');
    this.enableDemoSeed =
      options.enableDemoSeed !== undefined
        ? options.enableDemoSeed
        : process.env.ENABLE_DEMO_SEED !== 'false';
    this.adminBootstrapPasscode = (
      options.adminBootstrapPasscode ?? process.env.ADMIN_BOOTSTRAP_PASSCODE ?? ''
    ).trim();

    this.ensureDirectories();
    this.state = this.loadFromDisk();
  }

  private ensureDirectories(): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.uploadsDir, { recursive: true });
  }

  private buildDemoSeedState(): ServerStoreState {
    const seed = createSeedDatabase();
    const adminConfigured = this.adminBootstrapPasscode.length >= 6;
    const users: UserAccount[] = seed.users.map((u) => {
      if (u.role === 'admin') {
        return {
          ...u,
          passwordHash: adminConfigured ? hashPassword(this.adminBootstrapPasscode) : '',
        };
      }
      // Demo non-admin accounts are accessed via demo-login when ENABLE_DEMO_SEED=true
      // (no hardcoded plaintext password stored in code or DB).
      return {
        ...u,
        passwordHash: '',
      };
    });

    return {
      version: 3,
      adminClaimed: adminConfigured,
      demoEnabled: true,
      users,
      listings: seed.listings,
      cartByUser: {},
      requests: seed.requests,
      orders: seed.orders,
      payments: seed.payments,
      paymentAuditLogs: seed.paymentAuditLogs,
      businessPaymentSettings: seed.businessPaymentSettings,
      conversations: seed.conversations,
      messages: seed.messages,
      notifications: seed.notifications,
      reports: seed.reports,
      resetTokens: [],
    };
  }

  private loadFromDisk(): ServerStoreState {
    if (!fs.existsSync(this.dbFile)) {
      const initial = this.enableDemoSeed
        ? this.buildDemoSeedState()
        : createEmptyState(false);

      // If production mode starts empty AND ADMIN_BOOTSTRAP_PASSCODE is set, create the initial admin user
      if (!this.enableDemoSeed && this.adminBootstrapPasscode.length >= 6) {
        const nowIso = new Date().toISOString();
        initial.users.push({
          id: 'u_admin_1',
          fullName: 'Platform Administrator',
          email: 'admin@fisheries.local',
          phone: '+252610000001',
          passwordHash: hashPassword(this.adminBootstrapPasscode),
          role: 'admin',
          businessName: 'AI Fisheries Administration',
          location: 'Mogadishu',
          bio: 'Official platform administrator account.',
          verified: true,
          accountStatus: 'active',
          isDemo: false,
          createdAt: nowIso,
        });
        initial.adminClaimed = true;
      }

      this.state = initial;
      this.persistAtomic();
      return initial;
    }

    const raw = fs.readFileSync(this.dbFile, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerStoreState>;
    const loaded: ServerStoreState = {
      version: 3,
      adminClaimed: Boolean(parsed.adminClaimed),
      demoEnabled: this.enableDemoSeed,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      listings: Array.isArray(parsed.listings) ? parsed.listings : [],
      cartByUser: parsed.cartByUser && typeof parsed.cartByUser === 'object' ? parsed.cartByUser : {},
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      paymentAuditLogs: Array.isArray(parsed.paymentAuditLogs) ? parsed.paymentAuditLogs : [],
      businessPaymentSettings:
        parsed.businessPaymentSettings ?? createEmptyState(this.enableDemoSeed).businessPaymentSettings,
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      resetTokens: Array.isArray(parsed.resetTokens) ? parsed.resetTokens : [],
    };

    // Apply ADMIN_BOOTSTRAP_PASSCODE once if admin is not yet claimed
    if (!loaded.adminClaimed && this.adminBootstrapPasscode.length >= 6) {
      let adminUser = loaded.users.find((u) => u.role === 'admin');
      if (adminUser) {
        adminUser.passwordHash = hashPassword(this.adminBootstrapPasscode);
      } else {
        loaded.users.push({
          id: 'u_admin_1',
          fullName: 'Platform Administrator',
          email: 'admin@fisheries.local',
          phone: '+252610000001',
          passwordHash: hashPassword(this.adminBootstrapPasscode),
          role: 'admin',
          businessName: 'AI Fisheries Administration',
          location: 'Mogadishu',
          bio: 'Official platform administrator account.',
          verified: true,
          accountStatus: 'active',
          isDemo: false,
          createdAt: new Date().toISOString(),
        });
      }
      loaded.adminClaimed = true;
      this.state = loaded;
      this.persistAtomic();
    }

    return loaded;
  }

  private persistAtomic(): void {
    this.ensureDirectories();
    const tmpFile = `${this.dbFile}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    const serialized = JSON.stringify(this.state, null, 2);
    fs.writeFileSync(tmpFile, serialized, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, this.dbFile);
  }

  private appendNotification(
    userId: string,
    type: NotificationType,
    titleEn: string,
    titleSo: string,
    bodyEn: string,
    bodySo: string,
    targetScreen?: ScreenId,
    targetId?: string
  ): void {
    this.state.notifications.unshift({
      id: makeId('n'),
      userId,
      type,
      titleEn,
      titleSo,
      bodyEn,
      bodySo,
      targetScreen,
      targetId,
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  // Image/receipt uploads confined safely to uploadsDir
  saveUploadImage(dataUrl: string, prefix = 'img'): string {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      throw new StoreError(400, 'Upload must be a valid JPG, PNG, or WebP image data URL.');
    }
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx <= 0) {
      throw new StoreError(400, 'Malformed image upload payload.');
    }
    const header = dataUrl.slice(5, commaIdx);
    const mimeMatch = header.match(/^(image\/(?:jpeg|jpg|png|webp));base64$/i);
    if (!mimeMatch) {
      throw new StoreError(400, 'Only base64-encoded JPG, PNG, or WebP images are accepted.');
    }
    const ext = ALLOWED_IMAGE_MIMES[mimeMatch[1].toLowerCase()];
    const b64 = dataUrl.slice(commaIdx + 1);
    const buffer = Buffer.from(b64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      throw new StoreError(400, 'Image exceeds maximum allowed size (3.5 MB).');
    }

    const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, '').slice(0, 16) || 'img';
    const filename = `${safePrefix}_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const resolved = path.resolve(this.uploadsDir, filename);
    if (!resolved.startsWith(this.uploadsDir + path.sep)) {
      throw new StoreError(400, 'Invalid upload path.');
    }
    this.ensureDirectories();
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

  // Normalize image fields: accept existing /assets, /src/assets, /api/uploads, https://, or base64 data:image/* (persisted to disk)
  private normalizeImageInput(raw: string | undefined, prefix: string): string | undefined {
    if (!raw || !raw.trim()) return undefined;
    const val = raw.trim();
    if (val.startsWith('data:image/')) {
      return this.saveUploadImage(val, prefix);
    }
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

  getBootstrapStatus(): BootstrapStatusInfo {
    const adminUser = this.state.users.find((u) => u.role === 'admin');
    return {
      needsAdminClaim: !this.state.adminClaimed,
      hasAdminAccount: Boolean(adminUser),
      demoEnabled: this.enableDemoSeed,
      storageBackend: 'file_atomic',
      storageDriver: 'file_atomic',
      databaseConnected: false,
      sqlMigrationReady: true,
    };
  }

  claimAdminPassword(input: { fullName?: string; email?: string; phone?: string; password: string }): UserAccount {
    if (this.state.adminClaimed) {
      throw new StoreError(409, 'Administrator password has already been claimed.');
    }
    const password = String(input.password ?? '');
    if (password.length < 8) {
      throw new StoreError(400, 'Administrator password must be at least 8 characters.');
    }

    let adminUser = this.state.users.find((u) => u.role === 'admin');
    if (adminUser) {
      adminUser.passwordHash = hashPassword(password);
      adminUser.verified = true;
      adminUser.accountStatus = 'active';
      if (input.fullName?.trim()) adminUser.fullName = input.fullName.trim();
      if (input.email?.trim()) adminUser.email = input.email.trim().toLowerCase();
      if (input.phone?.trim()) adminUser.phone = input.phone.trim().replace(/\s+/g, '');
    } else {
      const email = (input.email ?? 'admin@fisheries.local').trim().toLowerCase();
      const phone = (input.phone ?? '+252610000001').trim().replace(/\s+/g, '');
      adminUser = {
        id: 'u_admin_1',
        fullName: input.fullName?.trim() || 'Platform Administrator',
        email,
        phone,
        passwordHash: hashPassword(password),
        role: 'admin',
        businessName: 'AI Fisheries Administration',
        location: 'Mogadishu',
        bio: 'Official platform administrator account.',
        verified: true,
        accountStatus: 'active',
        isDemo: false,
        createdAt: new Date().toISOString(),
      };
      this.state.users.unshift(adminUser);
    }
    this.state.adminClaimed = true;
    this.persistAtomic();
    return adminUser;
  }

  getUserById(userId: string): UserAccount | undefined {
    return this.state.users.find((u) => u.id === userId);
  }

  findUserByIdentifier(identifier: string): UserAccount | undefined {
    const clean = identifier.trim().toLowerCase().replace(/\s+/g, '');
    if (!clean) return undefined;
    return this.state.users.find(
      (u) => u.email.toLowerCase() === clean || u.phone.replace(/\s+/g, '') === clean
    );
  }

  getDemoUserByRole(role: UserRole): UserAccount {
    if (!this.enableDemoSeed) {
      throw new StoreError(403, 'Demo login is disabled in production mode.');
    }
    const user = this.state.users.find(
      (u) => u.role === role && u.isDemo && u.accountStatus !== 'suspended'
    );
    if (!user) {
      throw new StoreError(404, `No demo account found for role ${role}.`);
    }
    return user;
  }

  registerUser(input: {
    fullName: string;
    email?: string;
    phone: string;
    password: string;
    role: UserRole;
    businessName?: string;
    location: string;
    bio?: string;
  }): { user: UserAccount; verificationCode: string } {
    const fullName = String(input.fullName ?? '').trim();
    const cleanPhone = String(input.phone ?? '').trim().replace(/\s+/g, '');
    const cleanEmail = String(input.email ?? '').trim().toLowerCase();
    const password = String(input.password ?? '');
    const role = input.role;

    if (role === 'admin') {
      throw new StoreError(403, 'Administrator accounts cannot be self-registered.');
    }
    const allowedRoles: UserRole[] = ['fisherman', 'supplier', 'trader', 'buyer', 'restaurant_hotel'];
    if (!allowedRoles.includes(role)) {
      throw new StoreError(400, 'Invalid account role selected.');
    }
    if (!fullName || cleanPhone.length < 7 || password.length < 6) {
      throw new StoreError(400, 'Complete full name, phone number, and password (min 6 characters).');
    }
    const duplicate = this.state.users.some(
      (u) =>
        u.phone.replace(/\s+/g, '') === cleanPhone ||
        (cleanEmail && u.email.toLowerCase() === cleanEmail)
    );
    if (duplicate) {
      throw new StoreError(409, 'Phone number or email is already registered.');
    }

    const code = String(crypto.randomInt(100000, 999999));
    const user: UserAccount = {
      id: makeId('u'),
      fullName,
      email: cleanEmail || `${cleanPhone.replace(/\+/g, '')}@phone.so`,
      phone: cleanPhone,
      passwordHash: hashPassword(password),
      role,
      businessName: String(input.businessName ?? '').trim() || fullName,
      location: String(input.location ?? 'Mogadishu').trim() || 'Mogadishu',
      bio: String(input.bio ?? '').trim(),
      verified: false,
      accountStatus: 'pending_verification',
      verificationCode: code,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    this.state.users.unshift(user);
    this.appendNotification(
      user.id,
      'system',
      'Account created — verify your profile',
      'Akoonka waa la sameeyay — xaqiiji xogtaada',
      `Verification code (demo SMS simulation): ${code}`,
      `Koodhka xaqiijinta (tijaabo): ${code}`,
      'profile'
    );
    this.persistAtomic();
    return { user, verificationCode: code };
  }

  verifyUserAccount(actor: UserAccount, targetUserId: string, code: string): UserAccount {
    if (actor.id !== targetUserId && actor.role !== 'admin') {
      throw new StoreError(403, 'You can only verify your own account.');
    }
    const target = this.getUserById(targetUserId);
    if (!target) throw new StoreError(404, 'Account not found.');
    if (actor.role !== 'admin' && target.verificationCode && code.trim() !== target.verificationCode) {
      throw new StoreError(400, 'Invalid verification code.');
    }
    target.verified = true;
    target.accountStatus = 'active';
    target.verificationCode = undefined;
    this.persistAtomic();
    return target;
  }

  requestPasswordReset(identifier: string): { sent: boolean; devResetCode?: string } {
    const user = this.findUserByIdentifier(identifier);
    if (!user) {
      // Do not enumerate accounts
      return { sent: true };
    }
    const code = String(crypto.randomInt(100000, 999999));
    this.state.resetTokens = this.state.resetTokens.filter(
      (t) => t.userId !== user.id && t.expiresAt > Date.now()
    );
    this.state.resetTokens.push({
      userId: user.id,
      code,
      expiresAt: Date.now() + 15 * 60_000,
    });
    this.appendNotification(
      user.id,
      'system',
      'Password reset code issued',
      'Koodhka beddelka furaha sirta',
      `Reset code (valid 15 min): ${code}`,
      `Koodhka beddelka (15 daqiiqo): ${code}`,
      'settings'
    );
    this.persistAtomic();
    return {
      sent: true,
      ...(this.enableDemoSeed ? { devResetCode: code } : {}),
    };
  }

  resetPassword(params: {
    actor?: UserAccount | null;
    identifier?: string;
    resetCode?: string;
    newPassword: string;
  }): void {
    const newPassword = String(params.newPassword ?? '');
    if (newPassword.length < 6) {
      throw new StoreError(400, 'Password must be at least 6 characters.');
    }

    if (params.actor && (!params.identifier || params.actor.email === params.identifier || params.actor.phone === params.identifier)) {
      const target = this.getUserById(params.actor.id);
      if (!target) throw new StoreError(404, 'Account not found.');
      target.passwordHash = hashPassword(newPassword);
      this.persistAtomic();
      return;
    }

    const user = this.findUserByIdentifier(params.identifier ?? '');
    if (!user) {
      throw new StoreError(400, 'Invalid account or reset code.');
    }
    const cleanCode = String(params.resetCode ?? '').trim();
    const tokenIdx = this.state.resetTokens.findIndex(
      (t) => t.userId === user.id && t.code === cleanCode && t.expiresAt > Date.now()
    );
    if (tokenIdx === -1) {
      throw new StoreError(400, 'Valid reset code required. Request a reset code first.');
    }
    user.passwordHash = hashPassword(newPassword);
    this.state.resetTokens.splice(tokenIdx, 1);
    this.persistAtomic();
  }

  updateProfile(
    userId: string,
    patch: Partial<Pick<UserAccount, 'fullName' | 'phone' | 'businessName' | 'location' | 'bio'>>
  ): UserAccount {
    const user = this.getUserById(userId);
    if (!user) throw new StoreError(404, 'Account not found.');
    if (patch.phone !== undefined) {
      const cleanPhone = String(patch.phone).trim().replace(/\s+/g, '');
      const conflict = this.state.users.some(
        (u) => u.id !== userId && u.phone.replace(/\s+/g, '') === cleanPhone
      );
      if (conflict) throw new StoreError(409, 'Phone number is already used by another account.');
      user.phone = cleanPhone;
    }
    if (patch.fullName !== undefined && patch.fullName.trim()) user.fullName = patch.fullName.trim();
    if (patch.businessName !== undefined) user.businessName = patch.businessName.trim() || user.fullName;
    if (patch.location !== undefined && patch.location.trim()) user.location = patch.location.trim();
    if (patch.bio !== undefined) user.bio = patch.bio.trim();
    this.persistAtomic();
    return user;
  }

  // Sanitized state snapshot scoped strictly to the requesting user
  getClientState(viewer: UserAccount | null): AppDatabase {
    const isAdmin = viewer?.role === 'admin';
    const viewerId = viewer?.id ?? null;

    const users = this.state.users.map((u) => sanitizeUser(u, viewerId, isAdmin));
    const orders = viewer
      ? isAdmin
        ? this.state.orders
        : this.state.orders.filter((o) => o.buyerId === viewer.id || o.sellerId === viewer.id)
      : [];

    const orderIds = new Set(orders.map((o) => o.id));
    const payments = viewer
      ? isAdmin
        ? this.state.payments
        : this.state.payments.filter((p) => p.buyerId === viewer.id || orderIds.has(p.orderId))
      : [];

    const paymentAuditLogs = viewer
      ? isAdmin
        ? this.state.paymentAuditLogs.map((entry) => Object.freeze({ ...entry }))
        : this.state.paymentAuditLogs
            .filter((entry) => orderIds.has(entry.orderId))
            .map((entry) => Object.freeze({ ...entry }))
      : [];

    const conversations = viewer
      ? isAdmin
        ? this.state.conversations
        : this.state.conversations.filter((c) => c.participantIds.includes(viewer.id))
      : [];
    const convIds = new Set(conversations.map((c) => c.id));
    const messages = viewer
      ? this.state.messages.filter((m) => convIds.has(m.conversationId))
      : [];

    const notifications = viewer
      ? this.state.notifications.filter((n) => n.userId === viewer.id)
      : [];

    const reports = viewer
      ? isAdmin
        ? this.state.reports
        : this.state.reports.filter((r) => r.reporterId === viewer.id)
      : [];

    const requests = viewer
      ? isAdmin
        ? this.state.requests
        : isSellerRole(viewer.role)
        ? this.state.requests
        : this.state.requests.filter((r) => r.buyerId === viewer.id || r.status === 'open')
      : [];

    const cart = viewer ? this.state.cartByUser[viewer.id] ?? [] : [];

    return {
      version: 3,
      users,
      listings: this.state.listings,
      cart,
      requests,
      orders,
      payments,
      paymentAuditLogs,
      businessPaymentSettings: this.state.businessPaymentSettings,
      conversations,
      messages,
      notifications,
      reports,
      settings: {
        language: 'so',
        onboardingDone: false,
        activeUserId: viewer?.id ?? null,
      },
    };
  }

  // Listings
  createListing(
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
  ): FishListing {
    if (!isSellerRole(actor.role) && actor.role !== 'admin') {
      throw new StoreError(403, 'Only fishermen, suppliers, traders, or admins can publish products.');
    }
    const title = String(input.title ?? '').trim();
    const species = String(input.species ?? '').trim();
    const quantityKg = Number(input.quantityKg);
    const minOrderQtyKg = Number(input.minOrderQtyKg);
    const pricePerKg = Number(input.pricePerKg);
    const deliveryFee = Math.max(0, Number(input.deliveryFee ?? 0));
    const currency: CurrencyCode = input.currency === 'SOS' ? 'SOS' : 'USD';

    if (!title || !species || !Number.isFinite(quantityKg) || quantityKg <= 0 || !Number.isFinite(pricePerKg) || pricePerKg <= 0 || !Number.isFinite(minOrderQtyKg) || minOrderQtyKg <= 0) {
      throw new StoreError(400, 'Enter valid title, species, quantity, minimum order, and unit price.');
    }
    if (minOrderQtyKg > quantityKg) {
      throw new StoreError(400, 'Minimum order quantity cannot exceed available stock.');
    }

    const storedImage = this.normalizeImageInput(input.imageUrl, 'fish') ?? '/src/assets/images/yellowfin_tuna_1798033587443.jpg';
    const nowIso = new Date().toISOString();
    const listing: FishListing = {
      id: makeId('l'),
      sellerId: actor.id,
      title,
      species,
      category: input.category,
      description: String(input.description ?? '').trim(),
      quantityKg,
      minOrderQtyKg,
      pricePerKg,
      currency,
      deliveryFee,
      location: String(input.location ?? actor.location).trim() || actor.location,
      qualityGrade: input.qualityGrade || 'fresh_daily',
      deliveryOption: input.deliveryOption || 'local_delivery',
      catchDate: input.catchDate || nowIso.slice(0, 10),
      status: input.status || 'available',
      imageUrl: storedImage,
      isDemo: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.state.listings.unshift(listing);
    const buyers = this.state.users.filter((u) => isBuyerRole(u.role) && u.id !== actor.id);
    for (const b of buyers.slice(0, 6)) {
      this.appendNotification(
        b.id,
        'new_product',
        `New catch: ${listing.species}`,
        `Kalluun cusub: ${listing.species}`,
        `${listing.quantityKg} kg in ${listing.location} (${listing.pricePerKg} ${listing.currency}/kg).`,
        `${listing.quantityKg} kg ee ${listing.location} (${listing.pricePerKg} ${listing.currency}/kg).`,
        'product_detail',
        listing.id
      );
    }
    this.persistAtomic();
    return listing;
  }

  updateListing(actor: UserAccount, id: string, patch: Partial<FishListing>): FishListing {
    const listing = this.state.listings.find((l) => l.id === id);
    if (!listing) throw new StoreError(404, 'Listing not found.');
    if (listing.sellerId !== actor.id && actor.role !== 'admin') {
      throw new StoreError(403, 'Permission denied.');
    }

    const nextQty = patch.quantityKg !== undefined ? Number(patch.quantityKg) : listing.quantityKg;
    const nextMin = patch.minOrderQtyKg !== undefined ? Number(patch.minOrderQtyKg) : listing.minOrderQtyKg;
    const nextPrice = patch.pricePerKg !== undefined ? Number(patch.pricePerKg) : listing.pricePerKg;
    if (!Number.isFinite(nextQty) || nextQty < 0 || !Number.isFinite(nextMin) || nextMin <= 0 || !Number.isFinite(nextPrice) || nextPrice <= 0) {
      throw new StoreError(400, 'Invalid numeric quantity, minimum order, or price.');
    }
    if (nextQty > 0 && nextMin > nextQty) {
      throw new StoreError(400, 'Minimum order quantity cannot exceed available stock.');
    }

    if (patch.title !== undefined) listing.title = String(patch.title).trim();
    if (patch.species !== undefined) listing.species = String(patch.species).trim();
    if (patch.category !== undefined) listing.category = patch.category;
    if (patch.description !== undefined) listing.description = String(patch.description).trim();
    listing.quantityKg = nextQty;
    listing.minOrderQtyKg = nextMin;
    listing.pricePerKg = nextPrice;
    if (patch.currency === 'USD' || patch.currency === 'SOS') listing.currency = patch.currency;
    if (patch.deliveryFee !== undefined) listing.deliveryFee = Math.max(0, Number(patch.deliveryFee) || 0);
    if (patch.location !== undefined) listing.location = String(patch.location).trim();
    if (patch.qualityGrade !== undefined) listing.qualityGrade = patch.qualityGrade;
    if (patch.deliveryOption !== undefined) listing.deliveryOption = patch.deliveryOption;
    if (patch.catchDate !== undefined) listing.catchDate = String(patch.catchDate);
    if (patch.status !== undefined) listing.status = patch.status;
    if (patch.imageUrl !== undefined) {
      const normalized = this.normalizeImageInput(patch.imageUrl, 'fish');
      if (normalized) listing.imageUrl = normalized;
    }
    listing.updatedAt = new Date().toISOString();
    this.persistAtomic();
    return listing;
  }

  deleteListing(actor: UserAccount, id: string): void {
    const idx = this.state.listings.findIndex((l) => l.id === id);
    if (idx === -1) throw new StoreError(404, 'Listing not found.');
    if (this.state.listings[idx].sellerId !== actor.id && actor.role !== 'admin') {
      throw new StoreError(403, 'Permission denied.');
    }
    this.state.listings.splice(idx, 1);
    for (const userId of Object.keys(this.state.cartByUser)) {
      this.state.cartByUser[userId] = this.state.cartByUser[userId].filter((c) => c.listingId !== id);
    }
    this.persistAtomic();
  }

  // Cart & Checkout
  addToCart(actor: UserAccount, listingId: string, quantityKg: number, deliveryOption: DeliveryOption): CartItem[] {
    const listing = this.state.listings.find((l) => l.id === listingId);
    if (!listing) throw new StoreError(404, 'Product not found.');
    if (listing.sellerId === actor.id) {
      throw new StoreError(400, 'You cannot add your own product to cart.');
    }
    const qty = Number(quantityKg);
    if (!Number.isFinite(qty) || qty < listing.minOrderQtyKg) {
      throw new StoreError(400, `Minimum order quantity is ${listing.minOrderQtyKg} kg.`);
    }
    if (qty > listing.quantityKg) {
      throw new StoreError(400, `Only ${listing.quantityKg} kg available.`);
    }

    const cart = this.state.cartByUser[actor.id] ?? [];
    const existing = cart.find((c) => c.listingId === listingId);
    if (existing) {
      existing.quantityKg = Math.min(listing.quantityKg, existing.quantityKg + qty);
      existing.deliveryOption = deliveryOption;
    } else {
      cart.push({
        id: makeId('cart'),
        listingId,
        quantityKg: qty,
        deliveryOption,
        addedAt: new Date().toISOString(),
      });
    }
    this.state.cartByUser[actor.id] = cart;
    this.persistAtomic();
    return cart;
  }

  updateCartItem(actor: UserAccount, cartItemId: string, quantityKg: number, deliveryOption: DeliveryOption): CartItem[] {
    const cart = this.state.cartByUser[actor.id] ?? [];
    const ci = cart.find((c) => c.id === cartItemId);
    if (!ci) throw new StoreError(404, 'Cart item not found.');
    const listing = this.state.listings.find((l) => l.id === ci.listingId);
    if (!listing) throw new StoreError(404, 'Linked listing not found.');
    const qty = Number(quantityKg);
    if (!Number.isFinite(qty) || qty < listing.minOrderQtyKg) {
      throw new StoreError(400, `Minimum order is ${listing.minOrderQtyKg} kg.`);
    }
    if (qty > listing.quantityKg) {
      throw new StoreError(400, `Maximum available is ${listing.quantityKg} kg.`);
    }
    ci.quantityKg = qty;
    ci.deliveryOption = deliveryOption;
    this.persistAtomic();
    return cart;
  }

  removeFromCart(actor: UserAccount, cartItemId: string): void {
    const cart = this.state.cartByUser[actor.id] ?? [];
    this.state.cartByUser[actor.id] = cart.filter((c) => c.id !== cartItemId);
    this.persistAtomic();
  }

  clearCart(actor: UserAccount): void {
    this.state.cartByUser[actor.id] = [];
    this.persistAtomic();
  }

  private createUniqueOrderRef(): string {
    const year = new Date().getFullYear();
    for (let i = 0; i < 10; i += 1) {
      const ref = `AIF-${year}-${crypto.randomInt(1000, 9999)}`;
      if (!this.state.orders.some((o) => o.orderRef === ref)) return ref;
    }
    return `AIF-${year}-${Date.now().toString().slice(-6)}`;
  }

  private buildOrderRecord(
    buyer: UserAccount,
    listing: FishListing,
    quantityKg: number,
    deliveryOption: DeliveryOption,
    deliveryNote: string,
    requestId?: string
  ): Order {
    const pricing = calculateOrderPricing(listing, quantityKg, deliveryOption);
    const nowIso = new Date().toISOString();
    const orderRef = this.createUniqueOrderRef();
    return {
      id: makeId('o'),
      orderRef,
      listingId: listing.id,
      requestId,
      buyerId: buyer.id,
      sellerId: listing.sellerId,
      speciesSnapshot: listing.species,
      listingTitleSnapshot: listing.title,
      imageSnapshot: listing.imageUrl,
      locationSnapshot: listing.location,
      quantityKg: pricing.quantityKg,
      unitPrice: pricing.unitPrice,
      currency: pricing.currency,
      subtotal: pricing.subtotal,
      deliveryFee: pricing.deliveryFee,
      totalPayable: pricing.totalPayable,
      deliveryOption,
      deliveryNote: String(deliveryNote ?? '').trim(),
      stockDeducted: false,
      status: 'awaiting_payment',
      paymentStatus: 'unpaid',
      history: [
        { status: 'pending', timestamp: nowIso, note: 'Order created.', actorName: buyer.fullName },
        { status: 'awaiting_payment', timestamp: nowIso, note: 'Ready for EVC Plus payment.', actorName: 'System' },
      ],
      isDemo: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  checkoutCart(actor: UserAccount, deliveryNote: string): Order[] {
    const cart = this.state.cartByUser[actor.id] ?? [];
    if (cart.length === 0) throw new StoreError(400, 'Cart is empty.');

    const created: Order[] = [];
    for (const ci of cart) {
      const listing = this.state.listings.find((l) => l.id === ci.listingId);
      if (!listing) continue;
      if (ci.quantityKg < listing.minOrderQtyKg || ci.quantityKg > listing.quantityKg) {
        throw new StoreError(400, `Check quantity for ${listing.species} (min ${listing.minOrderQtyKg} kg, max ${listing.quantityKg} kg).`);
      }
      created.push(this.buildOrderRecord(actor, listing, ci.quantityKg, ci.deliveryOption, deliveryNote));
    }
    if (created.length === 0) throw new StoreError(400, 'No valid products in cart.');

    for (const ord of created) {
      this.state.orders.unshift(ord);
      this.appendNotification(
        ord.sellerId,
        'order_status',
        `New order ${ord.orderRef}`,
        `Dalab cusub ${ord.orderRef}`,
        `${actor.businessName} ordered ${ord.quantityKg} kg ${ord.speciesSnapshot} (${ord.totalPayable} ${ord.currency}).`,
        `${actor.businessName} wuxuu dalbaday ${ord.quantityKg} kg ${ord.speciesSnapshot}.`,
        'orders',
        ord.id
      );
    }
    this.state.cartByUser[actor.id] = [];
    this.persistAtomic();
    return created;
  }

  createOrderFromListing(
    actor: UserAccount,
    input: {
      listingId: string;
      quantityKg: number;
      deliveryOption: DeliveryOption;
      deliveryNote?: string;
      requestId?: string;
    }
  ): Order {
    const listing = this.state.listings.find((l) => l.id === input.listingId);
    if (!listing) throw new StoreError(404, 'Product not found.');
    if (listing.sellerId === actor.id) {
      throw new StoreError(400, 'Cannot order your own product.');
    }
    const qty = Number(input.quantityKg);
    if (!Number.isFinite(qty) || qty < listing.minOrderQtyKg) {
      throw new StoreError(400, `Minimum order is ${listing.minOrderQtyKg} kg.`);
    }
    if (qty > listing.quantityKg) {
      throw new StoreError(400, `Only ${listing.quantityKg} kg available.`);
    }

    const order = this.buildOrderRecord(
      actor,
      listing,
      qty,
      input.deliveryOption || listing.deliveryOption,
      input.deliveryNote ?? '',
      input.requestId
    );
    this.state.orders.unshift(order);
    this.appendNotification(
      listing.sellerId,
      'order_status',
      `New order ${order.orderRef}`,
      `Dalab cusub ${order.orderRef}`,
      `${actor.businessName} placed an order for ${order.quantityKg} kg ${order.speciesSnapshot}.`,
      `${actor.businessName} wuxuu dalbaday ${order.quantityKg} kg ${order.speciesSnapshot}.`,
      'orders',
      order.id
    );
    this.persistAtomic();
    return order;
  }

  transitionOrderStatus(
    actor: UserAccount,
    orderId: string,
    nextStatus: OrderStatus,
    note = ''
  ): Order {
    const order = this.state.orders.find((o) => o.id === orderId);
    if (!order) throw new StoreError(404, 'Order not found.');

    const isSeller = order.sellerId === actor.id;
    const isBuyer = order.buyerId === actor.id;
    const isAdmin = actor.role === 'admin';
    if (!isSeller && !isBuyer && !isAdmin) {
      throw new StoreError(403, 'Unauthorized to update this order.');
    }

    if (nextStatus === 'payment_verified' && !isAdmin) {
      throw new StoreError(403, 'Only an administrator can mark an order payment_verified.');
    }

    // Strict server-side payment verification gate
    if (
      ['processing', 'ready_for_delivery', 'completed'].includes(nextStatus) &&
      order.paymentStatus !== 'verified'
    ) {
      throw new StoreError(
        409,
        'Cannot release order until an administrator verifies EVC Plus payment.'
      );
    }

    const nowIso = new Date().toISOString();
    if (order.stockDeducted && (nextStatus === 'cancelled' || nextStatus === 'rejected')) {
      const listing = this.state.listings.find((l) => l.id === order.listingId);
      if (listing) {
        listing.quantityKg += order.quantityKg;
        if (listing.status === 'sold_out') listing.status = 'available';
        listing.updatedAt = nowIso;
      }
      order.stockDeducted = false;
    }

    order.status = nextStatus;
    order.updatedAt = nowIso;
    order.history.push({
      status: nextStatus,
      timestamp: nowIso,
      note: note.trim() || `Order updated to ${nextStatus.replace(/_/g, ' ')}.`,
      actorName: actor.fullName,
    });

    const recipientId = actor.id === order.sellerId ? order.buyerId : order.sellerId;
    this.appendNotification(
      recipientId,
      'order_status',
      `Order ${order.orderRef}: ${nextStatus.replace(/_/g, ' ')}`,
      `Dalabka ${order.orderRef}: ${nextStatus.replace(/_/g, ' ')}`,
      `${actor.fullName} updated status.`,
      `${actor.fullName} wuxuu cusbooneysiiyay xaaladda.`,
      'orders',
      order.id
    );
    this.persistAtomic();
    return order;
  }

  // EVC Plus manual verification workflow
  submitPayment(
    actor: UserAccount,
    input: {
      orderId: string;
      evcSenderPhone: string;
      txRef: string;
      amountSent: number;
      paidAt?: string;
      receiptImageUrl?: string;
    }
  ): PaymentRecord {
    const order = this.state.orders.find((o) => o.id === input.orderId);
    if (!order) throw new StoreError(404, 'Order not found.');
    if (order.buyerId !== actor.id && actor.role !== 'admin') {
      throw new StoreError(403, 'Only the order buyer can submit payment details.');
    }

    const cleanRef = String(input.txRef ?? '').trim().toUpperCase();
    const cleanPhone = String(input.evcSenderPhone ?? '').trim();
    const amountSent = Number(input.amountSent);
    if (!cleanRef || cleanRef.length < 5) {
      throw new StoreError(400, 'Enter a valid Transaction ID (min 5 characters).');
    }
    if (!cleanPhone || cleanPhone.length < 7) {
      throw new StoreError(400, 'Enter a valid sender EVC phone number.');
    }
    if (!Number.isFinite(amountSent) || amountSent <= 0) {
      throw new StoreError(400, 'Enter a valid positive amount sent.');
    }

    // Global case-insensitive uniqueness check for txRef
    const dup = this.state.payments.some((p) => p.txRef.trim().toUpperCase() === cleanRef);
    if (dup) {
      throw new StoreError(
        409,
        'This Transaction ID has already been submitted. Duplicate references are blocked.'
      );
    }

    const storedReceipt = this.normalizeImageInput(input.receiptImageUrl, 'receipt');
    const nowIso = new Date().toISOString();
    const payment: PaymentRecord = {
      id: makeId('pay'),
      orderId: order.id,
      orderRef: order.orderRef,
      buyerId: actor.id,
      evcSenderPhone: cleanPhone,
      txRef: cleanRef,
      amountSent,
      expectedAmount: order.totalPayable,
      currency: order.currency,
      paidAt: input.paidAt || nowIso,
      receiptImageUrl: storedReceipt,
      status: 'payment_submitted',
      adminNote: '',
      isDemo: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.state.payments.unshift(payment);
    order.status = 'payment_submitted';
    order.paymentStatus = 'payment_submitted';
    order.latestPaymentId = payment.id;
    order.updatedAt = nowIso;
    order.history.push({
      status: 'payment_submitted',
      timestamp: nowIso,
      note: `Buyer submitted EVC Ref ${cleanRef} (${amountSent} ${order.currency}).`,
      actorName: actor.fullName,
    });

    for (const admin of this.state.users.filter((u) => u.role === 'admin')) {
      this.appendNotification(
        admin.id,
        'payment_submitted',
        `New EVC payment submitted (${order.orderRef})`,
        `Lacag EVC cusub ayaa la soo diray (${order.orderRef})`,
        `Ref ${cleanRef} · ${amountSent} ${order.currency} from ${cleanPhone}.`,
        `Tixraac ${cleanRef} · ${amountSent} ${order.currency} (${cleanPhone}).`,
        'payment_verification',
        payment.id
      );
    }
    this.persistAtomic();
    return payment;
  }

  adminReviewPayment(
    admin: UserAccount,
    paymentId: string,
    decision: Exclude<PaymentStatus, 'unpaid' | 'payment_submitted'>,
    adminNote: string
  ): { payment: PaymentRecord; auditEntry: PaymentAuditLog } {
    if (admin.role !== 'admin') {
      throw new StoreError(403, 'Only Administrators can verify or reject EVC Plus payments.');
    }
    const cleanNote = String(adminNote ?? '').trim();
    if (!cleanNote) {
      throw new StoreError(400, 'An administrator verification note is required.');
    }
    const allowed: PaymentStatus[] = ['under_verification', 'verified', 'rejected', 'refunded'];
    if (!allowed.includes(decision)) {
      throw new StoreError(400, 'Invalid payment decision.');
    }
    const payment = this.state.payments.find((p) => p.id === paymentId);
    if (!payment) throw new StoreError(404, 'Payment record not found.');
    const order = this.state.orders.find((o) => o.id === payment.orderId);
    if (!order) throw new StoreError(404, 'Linked order not found.');

    const nowIso = new Date().toISOString();
    const auditEntry: PaymentAuditLog = {
      id: makeId('aud'),
      paymentId: payment.id,
      orderId: order.id,
      orderRef: order.orderRef,
      txRef: payment.txRef,
      adminId: admin.id,
      adminName: admin.fullName,
      prevStatus: payment.status,
      nextStatus: decision,
      amountSent: payment.amountSent,
      expectedAmount: payment.expectedAmount,
      currency: payment.currency,
      note: cleanNote,
      timestamp: nowIso,
    };

    if (decision === 'verified') {
      order.status = 'payment_verified';
      if (!order.stockDeducted) {
        const listing = this.state.listings.find((l) => l.id === order.listingId);
        if (listing) {
          const rem = Math.max(0, listing.quantityKg - order.quantityKg);
          listing.quantityKg = rem;
          listing.status = rem === 0 ? 'sold_out' : rem < 25 ? 'low_stock' : listing.status;
          listing.updatedAt = nowIso;
        }
        order.stockDeducted = true;
      }
    } else if (decision === 'rejected') {
      order.status = 'awaiting_payment';
    } else if (decision === 'refunded') {
      order.status = 'cancelled';
      if (order.stockDeducted) {
        const listing = this.state.listings.find((l) => l.id === order.listingId);
        if (listing) {
          listing.quantityKg += order.quantityKg;
          if (listing.status === 'sold_out') listing.status = 'available';
          listing.updatedAt = nowIso;
        }
        order.stockDeducted = false;
      }
    }

    payment.status = decision;
    payment.adminNote = cleanNote;
    payment.verifiedByAdminId = admin.id;
    payment.verifiedByAdminName = admin.fullName;
    payment.verifiedAt = nowIso;
    payment.updatedAt = nowIso;

    order.paymentStatus = decision;
    order.updatedAt = nowIso;
    order.history.push({
      status: order.status,
      timestamp: nowIso,
      note: `Admin (${decision}): ${cleanNote}`,
      actorName: admin.fullName,
    });

    // Append-only immutable audit entry
    this.state.paymentAuditLogs.unshift(auditEntry);

    this.appendNotification(
      payment.buyerId,
      'payment_verified',
      `Payment ${payment.txRef}: ${decision.replace('_', ' ')}`,
      `Lacagta ${payment.txRef}: ${decision.replace('_', ' ')}`,
      cleanNote,
      cleanNote,
      'payment_status',
      order.id
    );
    if (decision === 'verified') {
      this.appendNotification(
        order.sellerId,
        'payment_verified',
        `Payment verified for ${order.orderRef}`,
        `Lacagta dalabka ${order.orderRef} waa la xaqiijiyay`,
        'You may now process and dispatch the order.',
        'Hadda waad diyaarin kartaa oo diri kartaa dalabkan.',
        'orders',
        order.id
      );
    }

    this.persistAtomic();
    return { payment, auditEntry: Object.freeze({ ...auditEntry }) };
  }

  updateBusinessPaymentSettings(
    admin: UserAccount,
    patch: Omit<BusinessPaymentSettings, 'updatedAt' | 'updatedBy'>
  ): BusinessPaymentSettings {
    if (admin.role !== 'admin') {
      throw new StoreError(403, 'Only Administrators can modify business payment settings.');
    }
    if (!patch.evcReceivingNumber?.trim() || !patch.businessName?.trim() || Number(patch.sosPerUsdRate) <= 0) {
      throw new StoreError(400, 'Enter valid business name, EVC number, and exchange rate.');
    }
    this.state.businessPaymentSettings = {
      businessName: patch.businessName.trim(),
      evcReceivingNumber: patch.evcReceivingNumber.trim(),
      instructionsEn: String(patch.instructionsEn ?? '').trim(),
      instructionsSo: String(patch.instructionsSo ?? '').trim(),
      supportedCurrencies:
        Array.isArray(patch.supportedCurrencies) && patch.supportedCurrencies.length > 0
          ? patch.supportedCurrencies
          : ['USD', 'SOS'],
      sosPerUsdRate: Number(patch.sosPerUsdRate),
      verificationMethod: 'manual_admin',
      updatedAt: new Date().toISOString(),
      updatedBy: admin.fullName,
    };
    this.persistAtomic();
    return this.state.businessPaymentSettings;
  }

  // Requests
  createRequest(
    actor: UserAccount,
    input: {
      species: string;
      category: FishCategory;
      quantityKg: number;
      minPrice: number;
      maxPrice: number;
      currency: CurrencyCode;
      preferredLocation: string;
      deliveryOption: DeliveryOption;
      notes?: string;
      linkedListingId?: string;
    }
  ): PurchaseRequest {
    const qty = Number(input.quantityKg);
    const minPrice = Number(input.minPrice);
    const maxPrice = Number(input.maxPrice);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(maxPrice) || maxPrice <= 0 || !Number.isFinite(minPrice) || minPrice < 0 || minPrice > maxPrice) {
      throw new StoreError(400, 'Check quantity and price range.');
    }
    const req: PurchaseRequest = {
      id: makeId('r'),
      buyerId: actor.id,
      species: String(input.species ?? '').trim(),
      category: input.category,
      quantityKg: qty,
      minPrice,
      maxPrice,
      currency: input.currency === 'SOS' ? 'SOS' : 'USD',
      preferredLocation: String(input.preferredLocation ?? actor.location).trim(),
      deliveryOption: input.deliveryOption || 'local_delivery',
      notes: String(input.notes ?? '').trim(),
      status: 'open',
      linkedListingId: input.linkedListingId,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
    this.state.requests.unshift(req);
    this.persistAtomic();
    return req;
  }

  updateRequestStatus(actor: UserAccount, id: string, status: RequestStatus): PurchaseRequest {
    const req = this.state.requests.find((r) => r.id === id);
    if (!req) throw new StoreError(404, 'Purchase request not found.');
    if (req.buyerId !== actor.id && actor.role !== 'admin') {
      throw new StoreError(403, 'Permission denied.');
    }
    req.status = status;
    this.persistAtomic();
    return req;
  }

  deleteRequest(actor: UserAccount, id: string): void {
    const idx = this.state.requests.findIndex((r) => r.id === id);
    if (idx === -1) throw new StoreError(404, 'Purchase request not found.');
    if (this.state.requests[idx].buyerId !== actor.id && actor.role !== 'admin') {
      throw new StoreError(403, 'Permission denied.');
    }
    this.state.requests.splice(idx, 1);
    this.persistAtomic();
  }

  // Messaging
  openConversation(
    actor: UserAccount,
    otherUserId: string,
    subject: string,
    listingId?: string,
    orderId?: string
  ): Conversation {
    if (!this.getUserById(otherUserId)) {
      throw new StoreError(404, 'Recipient user not found.');
    }
    const existing = this.state.conversations.find(
      (c) =>
        c.participantIds.includes(actor.id) &&
        c.participantIds.includes(otherUserId) &&
        (orderId ? c.orderId === orderId : listingId ? c.listingId === listingId : true)
    );
    if (existing) return existing;
    const conv: Conversation = {
      id: makeId('c'),
      participantIds: [actor.id, otherUserId],
      listingId,
      orderId,
      subject: String(subject ?? 'Marketplace inquiry').trim().slice(0, 140),
      updatedAt: new Date().toISOString(),
    };
    this.state.conversations.unshift(conv);
    this.persistAtomic();
    return conv;
  }

  sendMessage(actor: UserAccount, conversationId: string, body: string): Message {
    const clean = String(body ?? '').trim();
    if (!clean) throw new StoreError(400, 'Message cannot be empty.');
    const conv = this.state.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new StoreError(404, 'Conversation not found.');
    if (!conv.participantIds.includes(actor.id) && actor.role !== 'admin') {
      throw new StoreError(403, 'Not a participant in this conversation.');
    }
    const nowIso = new Date().toISOString();
    const msg: Message = {
      id: makeId('m'),
      conversationId,
      senderId: actor.id,
      body: clean.slice(0, 2000),
      readBy: [actor.id],
      createdAt: nowIso,
    };
    this.state.messages.push(msg);
    conv.updatedAt = nowIso;
    this.state.conversations.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const recipientId = conv.participantIds.find((id) => id !== actor.id);
    if (recipientId) {
      this.appendNotification(
        recipientId,
        'inquiry',
        `Message from ${actor.fullName}`,
        `Fariin ka timid ${actor.fullName}`,
        clean.slice(0, 90),
        clean.slice(0, 90),
        'messages',
        conversationId
      );
    }
    this.persistAtomic();
    return msg;
  }

  markConversationRead(actor: UserAccount, conversationId: string): void {
    const conv = this.state.conversations.find((c) => c.id === conversationId);
    if (!conv || (!conv.participantIds.includes(actor.id) && actor.role !== 'admin')) return;
    let changed = false;
    for (const m of this.state.messages) {
      if (m.conversationId === conversationId && !m.readBy.includes(actor.id)) {
        m.readBy.push(actor.id);
        changed = true;
      }
    }
    if (changed) this.persistAtomic();
  }

  // Notifications
  markNotificationRead(actor: UserAccount, id: string): void {
    const notif = this.state.notifications.find((n) => n.id === id && n.userId === actor.id);
    if (notif) {
      notif.read = true;
      this.persistAtomic();
    }
  }

  markAllNotificationsRead(actor: UserAccount): void {
    let changed = false;
    for (const n of this.state.notifications) {
      if (n.userId === actor.id && !n.read) {
        n.read = true;
        changed = true;
      }
    }
    if (changed) this.persistAtomic();
  }

  // Moderation & Admin
  submitReport(actor: UserAccount, targetType: 'user' | 'listing', targetId: string, reason: string): ReportItem {
    const clean = String(reason ?? '').trim();
    if (!clean) throw new StoreError(400, 'Reason is required.');
    const rep: ReportItem = {
      id: makeId('rep'),
      reporterId: actor.id,
      targetType: targetType === 'user' ? 'user' : 'listing',
      targetId,
      reason: clean.slice(0, 1000),
      status: 'open',
      adminNote: '',
      createdAt: new Date().toISOString(),
    };
    this.state.reports.unshift(rep);
    for (const a of this.state.users.filter((u) => u.role === 'admin')) {
      this.appendNotification(
        a.id,
        'admin_review',
        `New ${rep.targetType} report`,
        `Warbixin cusub (${rep.targetType})`,
        clean.slice(0, 90),
        clean.slice(0, 90),
        'admin_dashboard'
      );
    }
    this.persistAtomic();
    return rep;
  }

  updateReport(
    admin: UserAccount,
    reportId: string,
    status: 'open' | 'reviewed' | 'resolved',
    adminNote: string
  ): ReportItem {
    if (admin.role !== 'admin') throw new StoreError(403, 'Admin required.');
    const rep = this.state.reports.find((r) => r.id === reportId);
    if (!rep) throw new StoreError(404, 'Report not found.');
    rep.status = status;
    rep.adminNote = String(adminNote ?? '').trim();
    this.persistAtomic();
    return rep;
  }

  toggleUserVerified(admin: UserAccount, userId: string): UserAccount {
    if (admin.role !== 'admin') throw new StoreError(403, 'Admin required.');
    const user = this.getUserById(userId);
    if (!user) throw new StoreError(404, 'User not found.');
    user.verified = !user.verified;
    if (user.verified && user.accountStatus === 'pending_verification') {
      user.accountStatus = 'active';
    }
    this.persistAtomic();
    return user;
  }

  setUserAccountStatus(admin: UserAccount, userId: string, status: AccountStatus): UserAccount {
    if (admin.role !== 'admin') throw new StoreError(403, 'Admin required.');
    if (userId === admin.id) throw new StoreError(400, 'Cannot modify your own account status.');
    const user = this.getUserById(userId);
    if (!user) throw new StoreError(404, 'User not found.');
    user.accountStatus = status;
    this.persistAtomic();
    return user;
  }

  setListingModerationStatus(admin: UserAccount, listingId: string, status: ListingStatus): FishListing {
    if (admin.role !== 'admin') throw new StoreError(403, 'Admin required.');
    const listing = this.state.listings.find((l) => l.id === listingId);
    if (!listing) throw new StoreError(404, 'Listing not found.');
    listing.status = status;
    listing.updatedAt = new Date().toISOString();
    this.persistAtomic();
    return listing;
  }

  getAnalytics() {
    const rate = this.state.businessPaymentSettings.sosPerUsdRate || 26000;
    const toUsd = (amt: number, cur: CurrencyCode) => (cur === 'USD' ? amt : amt / rate);

    const verifiedPayments = this.state.payments.filter((p) => p.status === 'verified');
    const pendingPayments = this.state.payments.filter(
      (p) => p.status === 'payment_submitted' || p.status === 'under_verification'
    );
    const rejectedPayments = this.state.payments.filter((p) => p.status === 'rejected');

    const totalVerifiedSalesUsd = Number(
      verifiedPayments.reduce((s, p) => s + toUsd(p.amountSent, p.currency), 0).toFixed(2)
    );

    const speciesTotals = new Map<string, number>();
    for (const ord of this.state.orders) {
      speciesTotals.set(
        ord.speciesSnapshot,
        (speciesTotals.get(ord.speciesSnapshot) ?? 0) + ord.quantityKg
      );
    }
    const bestSellingSpecies = Array.from(speciesTotals.entries())
      .map(([species, totalKg]) => ({ species, totalKg }))
      .sort((a, b) => b.totalKg - a.totalKg)
      .slice(0, 5);

    return {
      totalUsers: this.state.users.length,
      activeSellers: this.state.users.filter((u) => isSellerRole(u.role) && u.accountStatus === 'active').length,
      activeBuyers: this.state.users.filter((u) => isBuyerRole(u.role) && u.accountStatus === 'active').length,
      totalListings: this.state.listings.length,
      totalOrders: this.state.orders.length,
      verifiedPaymentsCount: verifiedPayments.length,
      pendingPaymentsCount: pendingPayments.length,
      rejectedPaymentsCount: rejectedPayments.length,
      totalVerifiedSalesUsd,
      auditLogCount: this.state.paymentAuditLogs.length,
      bestSellingSpecies,
      includesDemoRecords: this.state.orders.some((o) => o.isDemo) || this.state.listings.some((l) => l.isDemo),
      generatedAt: new Date().toISOString(),
    };
  }

  exportBackup(admin: UserAccount) {
    if (admin.role !== 'admin') throw new StoreError(403, 'Only Administrators can export database backups.');
    return {
      exportedAt: new Date().toISOString(),
      exportedBy: admin.fullName,
      version: this.state.version,
      users: this.state.users.map((u) => sanitizeUser(u, null, true)),
      listings: this.state.listings,
      requests: this.state.requests,
      orders: this.state.orders,
      payments: this.state.payments,
      paymentAuditLogs: this.state.paymentAuditLogs,
      businessPaymentSettings: this.state.businessPaymentSettings,
      conversations: this.state.conversations,
      messages: this.state.messages,
      reports: this.state.reports,
    };
  }

  resetDemoData(admin: UserAccount): void {
    if (admin.role !== 'admin') throw new StoreError(403, 'Only Administrators can reset demo data.');
    if (!this.enableDemoSeed) {
      throw new StoreError(403, 'Demo reset is disabled when ENABLE_DEMO_SEED=false.');
    }
    this.state = this.buildDemoSeedState();
    this.persistAtomic();
  }
}
