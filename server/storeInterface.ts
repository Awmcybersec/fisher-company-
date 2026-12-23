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
  Order,
  OrderStatus,
  PaymentAuditLog,
  PaymentRecord,
  PaymentStatus,
  PurchaseRequest,
  QualityGrade,
  ReportItem,
  RequestStatus,
  UserAccount,
  UserRole,
} from '../src/types';

export type StorageDriver = 'file_atomic' | 'postgresql';

export type MaybePromise<T> = T | Promise<T>;

export interface BootstrapStatusInfo {
  needsAdminClaim: boolean;
  hasAdminAccount: boolean;
  demoEnabled: boolean;
  storageBackend: StorageDriver;
  storageDriver: StorageDriver;
  databaseConnected: boolean;
  sqlMigrationReady: boolean;
}

export interface StoreAnalytics {
  totalUsers: number;
  activeSellers: number;
  activeBuyers: number;
  totalListings: number;
  totalOrders: number;
  verifiedPaymentsCount: number;
  pendingPaymentsCount: number;
  rejectedPaymentsCount: number;
  totalVerifiedSalesUsd: number;
  auditLogCount: number;
  bestSellingSpecies: Array<{ species: string; totalKg: number }>;
  includesDemoRecords: boolean;
  generatedAt: string;
}

export interface IFisheriesStore {
  readonly driver: StorageDriver;
  readonly enableDemoSeed: boolean;

  ping(): MaybePromise<{ ok: boolean; driver: StorageDriver; latencyMs: number; error?: string }>;
  close(): MaybePromise<void>;

  saveUploadImage(dataUrl: string, prefix?: string): MaybePromise<string>;
  resolveUploadPath(filename: string): MaybePromise<string>;

  getBootstrapStatus(): MaybePromise<BootstrapStatusInfo>;
  claimAdminPassword(input: {
    fullName?: string;
    email?: string;
    phone?: string;
    password: string;
  }): MaybePromise<UserAccount>;

  getUserById(userId: string): MaybePromise<UserAccount | undefined>;
  findUserByIdentifier(identifier: string): MaybePromise<UserAccount | undefined>;
  getDemoUserByRole(role: UserRole): MaybePromise<UserAccount>;
  registerUser(input: {
    fullName: string;
    email?: string;
    phone: string;
    password: string;
    role: UserRole;
    businessName?: string;
    location: string;
    bio?: string;
  }): MaybePromise<{ user: UserAccount; verificationCode: string }>;
  verifyUserAccount(actor: UserAccount, targetUserId: string, code: string): MaybePromise<UserAccount>;
  requestPasswordReset(identifier: string): MaybePromise<{ sent: boolean; devResetCode?: string }>;
  resetPassword(params: {
    actor?: UserAccount | null;
    identifier?: string;
    resetCode?: string;
    newPassword: string;
  }): MaybePromise<void>;
  updateProfile(
    userId: string,
    patch: Partial<Pick<UserAccount, 'fullName' | 'phone' | 'businessName' | 'location' | 'bio'>>
  ): MaybePromise<UserAccount>;

  getClientState(viewer: UserAccount | null): MaybePromise<AppDatabase>;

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
  ): MaybePromise<FishListing>;
  updateListing(actor: UserAccount, id: string, patch: Partial<FishListing>): MaybePromise<FishListing>;
  deleteListing(actor: UserAccount, id: string): MaybePromise<void>;

  addToCart(
    actor: UserAccount,
    listingId: string,
    quantityKg: number,
    deliveryOption: DeliveryOption
  ): MaybePromise<CartItem[]>;
  updateCartItem(
    actor: UserAccount,
    cartItemId: string,
    quantityKg: number,
    deliveryOption: DeliveryOption
  ): MaybePromise<CartItem[]>;
  removeFromCart(actor: UserAccount, cartItemId: string): MaybePromise<void>;
  clearCart(actor: UserAccount): MaybePromise<void>;
  checkoutCart(actor: UserAccount, deliveryNote: string): MaybePromise<Order[]>;

  createOrderFromListing(
    actor: UserAccount,
    input: {
      listingId: string;
      quantityKg: number;
      deliveryOption: DeliveryOption;
      deliveryNote?: string;
      requestId?: string;
    }
  ): MaybePromise<Order>;
  transitionOrderStatus(
    actor: UserAccount,
    orderId: string,
    nextStatus: OrderStatus,
    note?: string
  ): MaybePromise<Order>;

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
  ): MaybePromise<PaymentRecord>;
  adminReviewPayment(
    admin: UserAccount,
    paymentId: string,
    decision: Exclude<PaymentStatus, 'unpaid' | 'payment_submitted'>,
    adminNote: string
  ): MaybePromise<{ payment: PaymentRecord; auditEntry: PaymentAuditLog }>;
  updateBusinessPaymentSettings(
    admin: UserAccount,
    patch: Omit<BusinessPaymentSettings, 'updatedAt' | 'updatedBy'>
  ): MaybePromise<BusinessPaymentSettings>;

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
  ): MaybePromise<PurchaseRequest>;
  updateRequestStatus(actor: UserAccount, id: string, status: RequestStatus): MaybePromise<PurchaseRequest>;
  deleteRequest(actor: UserAccount, id: string): MaybePromise<void>;

  openConversation(
    actor: UserAccount,
    otherUserId: string,
    subject: string,
    listingId?: string,
    orderId?: string
  ): MaybePromise<Conversation>;
  sendMessage(actor: UserAccount, conversationId: string, body: string): MaybePromise<Message>;
  markConversationRead(actor: UserAccount, conversationId: string): MaybePromise<void>;

  markNotificationRead(actor: UserAccount, id: string): MaybePromise<void>;
  markAllNotificationsRead(actor: UserAccount): MaybePromise<void>;

  submitReport(
    actor: UserAccount,
    targetType: 'user' | 'listing',
    targetId: string,
    reason: string
  ): MaybePromise<ReportItem>;
  updateReport(
    admin: UserAccount,
    reportId: string,
    status: 'open' | 'reviewed' | 'resolved',
    adminNote: string
  ): MaybePromise<ReportItem>;
  toggleUserVerified(admin: UserAccount, userId: string): MaybePromise<UserAccount>;
  setUserAccountStatus(admin: UserAccount, userId: string, status: AccountStatus): MaybePromise<UserAccount>;
  setListingModerationStatus(admin: UserAccount, listingId: string, status: ListingStatus): MaybePromise<FishListing>;

  getAnalytics(): MaybePromise<StoreAnalytics>;
  exportBackup(admin: UserAccount): MaybePromise<Record<string, unknown>>;
  resetDemoData(admin: UserAccount): MaybePromise<void>;
}
