export type Language = 'en' | 'so';

export type CurrencyCode = 'USD' | 'SOS';

export type UserRole =
  | 'fisherman'
  | 'supplier'
  | 'trader'
  | 'buyer'
  | 'restaurant_hotel'
  | 'admin';

export type AccountStatus = 'active' | 'pending_verification' | 'suspended';

export type FishCategory = 'pelagic' | 'reef' | 'shellfish' | 'crustacean' | 'dried';

export type DeliveryOption = 'pickup' | 'local_delivery' | 'cold_chain';

export type QualityGrade = 'export_grade' | 'fresh_daily' | 'standard' | 'frozen';

export type ListingStatus = 'available' | 'low_stock' | 'sold_out' | 'paused' | 'flagged';

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'awaiting_payment'
  | 'payment_submitted'
  | 'payment_verified'
  | 'processing'
  | 'ready_for_delivery'
  | 'completed'
  | 'cancelled';

export type PaymentStatus =
  | 'unpaid'
  | 'payment_submitted'
  | 'under_verification'
  | 'verified'
  | 'rejected'
  | 'refunded';

export type RequestStatus = 'open' | 'matched' | 'fulfilled' | 'closed';

export type NotificationType =
  | 'inquiry'
  | 'order_status'
  | 'payment_submitted'
  | 'payment_verified'
  | 'new_product'
  | 'ai_match'
  | 'admin_review'
  | 'system';

export type ScreenId =
  | 'splash'
  | 'onboarding'
  | 'login'
  | 'register'
  | 'role_select'
  | 'home'
  | 'marketplace'
  | 'product_detail'
  | 'add_listing'
  | 'edit_listing'
  | 'buyer_dashboard'
  | 'seller_dashboard'
  | 'cart'
  | 'checkout'
  | 'evc_instructions'
  | 'submit_payment'
  | 'payment_status'
  | 'orders'
  | 'messages'
  | 'notifications'
  | 'profile'
  | 'supplier_profile'
  | 'buyer_profile'
  | 'ai_matching'
  | 'purchase_requests'
  | 'admin_dashboard'
  | 'payment_verification'
  | 'payment_history'
  | 'business_payment_settings'
  | 'analytics'
  | 'settings';

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  businessName: string;
  location: string;
  bio: string;
  verified: boolean;
  accountStatus: AccountStatus;
  verificationCode?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface FishListing {
  id: string;
  sellerId: string;
  title: string;
  species: string;
  category: FishCategory;
  description: string;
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
  imageUrl: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  id: string;
  listingId: string;
  quantityKg: number;
  deliveryOption: DeliveryOption;
  addedAt: string;
}

export interface PurchaseRequest {
  id: string;
  buyerId: string;
  species: string;
  category: FishCategory;
  quantityKg: number;
  minPrice: number;
  maxPrice: number;
  currency: CurrencyCode;
  preferredLocation: string;
  deliveryOption: DeliveryOption;
  notes: string;
  status: RequestStatus;
  linkedListingId?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface OrderHistoryEvent {
  status: OrderStatus;
  timestamp: string;
  note: string;
  actorName: string;
}

export interface Order {
  id: string;
  orderRef: string;
  listingId: string;
  requestId?: string;
  buyerId: string;
  sellerId: string;
  speciesSnapshot: string;
  listingTitleSnapshot: string;
  imageSnapshot: string;
  locationSnapshot: string;
  quantityKg: number;
  unitPrice: number;
  currency: CurrencyCode;
  subtotal: number;
  deliveryFee: number;
  totalPayable: number;
  deliveryOption: DeliveryOption;
  deliveryNote: string;
  stockDeducted: boolean;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  latestPaymentId?: string;
  history: OrderHistoryEvent[];
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderRef: string;
  buyerId: string;
  evcSenderPhone: string;
  txRef: string;
  amountSent: number;
  expectedAmount: number;
  currency: CurrencyCode;
  paidAt: string;
  receiptImageUrl?: string;
  status: PaymentStatus;
  adminNote: string;
  verifiedByAdminId?: string;
  verifiedByAdminName?: string;
  verifiedAt?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentAuditLog {
  id: string;
  paymentId: string;
  orderId: string;
  orderRef: string;
  txRef: string;
  adminId: string;
  adminName: string;
  prevStatus: PaymentStatus;
  nextStatus: PaymentStatus;
  amountSent: number;
  expectedAmount: number;
  currency: CurrencyCode;
  note: string;
  timestamp: string;
}

export interface BusinessPaymentSettings {
  businessName: string;
  evcReceivingNumber: string;
  instructionsEn: string;
  instructionsSo: string;
  supportedCurrencies: CurrencyCode[];
  sosPerUsdRate: number;
  verificationMethod: 'manual_admin';
  updatedAt: string;
  updatedBy: string;
}

export interface Conversation {
  id: string;
  participantIds: string[];
  listingId?: string;
  orderId?: string;
  subject: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  readBy: string[];
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  titleEn: string;
  titleSo: string;
  bodyEn: string;
  bodySo: string;
  targetScreen?: ScreenId;
  targetId?: string;
  read: boolean;
  createdAt: string;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  targetType: 'user' | 'listing';
  targetId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'resolved';
  adminNote: string;
  createdAt: string;
}

export interface AppSettings {
  language: Language;
  onboardingDone: boolean;
  activeUserId: string | null;
}

export interface AppDatabase {
  version: number;
  users: UserAccount[];
  listings: FishListing[];
  cart: CartItem[];
  requests: PurchaseRequest[];
  orders: Order[];
  payments: PaymentRecord[];
  paymentAuditLogs: PaymentAuditLog[];
  businessPaymentSettings: BusinessPaymentSettings;
  conversations: Conversation[];
  messages: Message[];
  notifications: NotificationItem[];
  reports: ReportItem[];
  settings: AppSettings;
}

export interface MatchFactor {
  key: 'species' | 'quantity' | 'price' | 'location' | 'availability' | 'delivery';
  labelEn: string;
  labelSo: string;
  score: number;
  maxScore: number;
  summaryEn: string;
  summarySo: string;
}

export interface MatchResult {
  matchId: string;
  listing: FishListing;
  request?: PurchaseRequest;
  seller: UserAccount;
  buyer?: UserAccount;
  score: number;
  factors: MatchFactor[];
  verifiedSummaryEn: string;
  verifiedSummarySo: string;
}

export interface AIMatchInsightResponse {
  summary: string;
  caution: string;
  explanations: Array<{
    matchId: string;
    explanation: string;
    nextStep: string;
  }>;
}

export interface AISmartSearchResponse {
  keyword: string;
  category: string;
  location: string;
  maxPriceUsd?: number;
  minQtyKg?: number;
  interpretation: string;
}

export interface AIMarketSummaryResponse {
  headline: string;
  observations: string[];
  recommendations: string[];
  dataNote: string;
}

export interface MarketplaceFilter {
  keyword: string;
  category: FishCategory | 'all';
  location: string;
  currency: CurrencyCode | 'all';
  maxPrice: string;
  minQty: string;
  onlyAvailable: boolean;
}
