import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AccountStatus,
  AppDatabase,
  BusinessPaymentSettings,
  CurrencyCode,
  DeliveryOption,
  FishCategory,
  Language,
  ListingStatus,
  OrderStatus,
  PaymentStatus,
  QualityGrade,
  RequestStatus,
  ScreenId,
  UserAccount,
  UserRole,
} from '../types';
import { isSellerRole } from '../i18n/translations';

const UI_PREFS_KEY = 'ai_fisheries_ui_prefs_v1';

interface UiPrefs {
  language: Language;
  onboardingDone: boolean;
}

export interface BootstrapStatus {
  needsAdminClaim: boolean;
  hasAdminAccount: boolean;
  demoEnabled: boolean;
  storageBackend?: string;
  sqlMigrationReady?: boolean;
}

interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

interface RegisterInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  businessName: string;
  location: string;
  bio: string;
}

interface ListingInput {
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
}

interface RequestInput {
  species: string;
  category: FishCategory;
  quantityKg: number;
  minPrice: number;
  maxPrice: number;
  currency: CurrencyCode;
  preferredLocation: string;
  deliveryOption: DeliveryOption;
  notes: string;
  linkedListingId?: string;
}

interface SubmitPaymentInput {
  orderId: string;
  evcSenderPhone: string;
  txRef: string;
  amountSent: number;
  paidAt: string;
  receiptImageUrl?: string;
}

type ActionResult<T = object> = Promise<{ ok: boolean; error?: string } & T>;

interface AppContextValue {
  db: AppDatabase;
  currentUser: UserAccount | null;
  lang: Language;
  screen: ScreenId;
  selectedId: string | null;
  pendingRole: UserRole | null;
  toasts: ToastMessage[];
  unreadNotifications: number;
  unreadMessages: number;
  cartCount: number;
  pendingVerificationCount: number;
  bootstrapStatus: BootstrapStatus;
  isHydrating: boolean;

  navigate: (next: ScreenId, id?: string | null) => void;
  goBack: () => void;
  setPendingRole: (role: UserRole | null) => void;
  setLanguage: (lang: Language) => void;
  completeOnboarding: () => void;
  pushToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
  refreshState: () => Promise<void>;

  // Auth
  login: (identifier: string, password: string) => ActionResult;
  quickDemoLogin: (role: UserRole) => ActionResult;
  claimAdminPassword: (input: { fullName?: string; email?: string; phone?: string; password: string }) => ActionResult;
  register: (input: RegisterInput) => ActionResult<{ code?: string }>;
  verifyUserAccount: (userId: string, code: string) => ActionResult;
  requestPasswordReset: (identifier: string) => ActionResult<{ devResetCode?: string }>;
  resetLocalPassword: (identifier: string, newPassword: string, resetCode?: string) => ActionResult;
  updateProfile: (patch: Partial<Pick<UserAccount, 'fullName' | 'phone' | 'businessName' | 'location' | 'bio'>>) => ActionResult;
  logout: () => Promise<void>;

  // Listings
  createListing: (input: ListingInput) => ActionResult<{ id?: string }>;
  updateListing: (id: string, input: Partial<ListingInput>) => ActionResult;
  deleteListing: (id: string) => Promise<void>;

  // Cart & Checkout
  addToCart: (listingId: string, quantityKg: number, deliveryOption: DeliveryOption) => ActionResult;
  updateCartItem: (cartItemId: string, quantityKg: number, deliveryOption: DeliveryOption) => ActionResult;
  removeFromCart: (cartItemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  checkoutCart: (deliveryNote: string) => ActionResult<{ orderIds?: string[]; firstOrderId?: string }>;

  // Purchase Requests
  createRequest: (input: RequestInput) => ActionResult<{ id?: string }>;
  updateRequestStatus: (id: string, status: RequestStatus) => Promise<void>;
  deleteRequest: (id: string) => Promise<void>;

  // Orders (10 statuses + payment verification gate)
  createOrderFromListing: (
    listingId: string,
    quantityKg: number,
    deliveryOption: DeliveryOption,
    deliveryNote: string,
    requestId?: string
  ) => ActionResult<{ id?: string }>;
  transitionOrderStatus: (orderId: string, nextStatus: OrderStatus, note?: string) => ActionResult;

  // EVC Plus Payments (manual verification + immutable audit log + unique txRef)
  submitPayment: (input: SubmitPaymentInput) => ActionResult<{ paymentId?: string }>;
  adminReviewPayment: (
    paymentId: string,
    decision: Exclude<PaymentStatus, 'unpaid' | 'payment_submitted'>,
    adminNote: string
  ) => ActionResult;
  updateBusinessPaymentSettings: (
    patch: Omit<BusinessPaymentSettings, 'updatedAt' | 'updatedBy'>
  ) => ActionResult;

  // Messaging
  openConversationWithUser: (otherUserId: string, subject: string, listingId?: string, orderId?: string) => Promise<string>;
  sendMessage: (conversationId: string, body: string) => Promise<void>;
  markConversationRead: (conversationId: string) => Promise<void>;

  // Notifications
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  // Moderation & Admin
  submitReport: (targetType: 'user' | 'listing', targetId: string, reason: string) => Promise<void>;
  updateReport: (reportId: string, status: 'open' | 'reviewed' | 'resolved', adminNote: string) => Promise<void>;
  toggleUserVerified: (userId: string) => Promise<void>;
  setUserAccountStatus: (userId: string, status: AccountStatus) => Promise<void>;
  setListingModerationStatus: (listingId: string, status: ListingStatus) => Promise<void>;

  downloadAdminBackup: () => ActionResult;
  resetDemoData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadUiPrefs(): UiPrefs {
  try {
    const raw = localStorage.getItem(UI_PREFS_KEY);
    if (!raw) return { language: 'so', onboardingDone: false };
    const parsed = JSON.parse(raw) as Partial<UiPrefs>;
    return {
      language: parsed.language === 'en' ? 'en' : 'so',
      onboardingDone: Boolean(parsed.onboardingDone),
    };
  } catch {
    return { language: 'so', onboardingDone: false };
  }
}

function saveUiPrefs(prefs: UiPrefs): void {
  try {
    localStorage.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors for tiny UI prefs
  }
}

function createEmptyDb(prefs: UiPrefs): AppDatabase {
  return {
    version: 3,
    users: [],
    listings: [],
    cart: [],
    requests: [],
    orders: [],
    payments: [],
    paymentAuditLogs: [],
    businessPaymentSettings: {
      businessName: 'AI Fisheries Marketplace Desk',
      evcReceivingNumber: '',
      instructionsEn: '',
      instructionsSo: '',
      supportedCurrencies: ['USD', 'SOS'],
      sosPerUsdRate: 26000,
      verificationMethod: 'manual_admin',
      updatedAt: '',
      updatedBy: '',
    },
    conversations: [],
    messages: [],
    notifications: [],
    reports: [],
    settings: {
      language: prefs.language,
      onboardingDone: prefs.onboardingDone,
      activeUserId: null,
    },
  };
}

function makeToastId(): string {
  return `toast_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function homeForRole(role: UserRole): ScreenId {
  if (role === 'admin') return 'admin_dashboard';
  if (isSellerRole(role) && role !== 'trader') return 'seller_dashboard';
  return 'home';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialPrefs = useMemo(() => loadUiPrefs(), []);
  const [prefs, setPrefs] = useState<UiPrefs>(initialPrefs);
  const [db, setDb] = useState<AppDatabase>(() => createEmptyDb(initialPrefs));
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus>({
    needsAdminClaim: false,
    hasAdminAccount: true,
    demoEnabled: true,
  });
  const [isHydrating, setIsHydrating] = useState(true);
  const [screen, setScreen] = useState<ScreenId>('splash');
  const [history, setHistory] = useState<Array<{ screen: ScreenId; id: string | null }>>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<UserRole | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Auth Bearer token is held STRICTLY in React memory (never localStorage or sessionStorage)
  const tokenRef = useRef<string | null>(null);

  const pushToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = makeToastId();
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const applyServerState = useCallback((nextState: AppDatabase | undefined, user?: UserAccount | null) => {
    if (nextState) {
      setDb({
        ...nextState,
        settings: {
          language: prefs.language,
          onboardingDone: prefs.onboardingDone,
          activeUserId: user !== undefined ? user?.id ?? null : nextState.settings.activeUserId,
        },
      });
    }
    if (user !== undefined) {
      setCurrentUser(user);
    }
  }, [prefs.language, prefs.onboardingDone]);

  const apiFetch = useCallback(async <T = Record<string, unknown>>(
    url: string,
    options: RequestInit = {}
  ): Promise<{ ok: boolean; status: number; data: T; error?: string }> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) ?? {}),
    };
    if (tokenRef.current) {
      headers.Authorization = `Bearer ${tokenRef.current}`;
    }
    try {
      const res = await fetch(url, { ...options, headers });
      const json = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          data: json,
          error: json.error || `Request failed (${res.status})`,
        };
      }
      return { ok: true, status: res.status, data: json };
    } catch {
      return {
        ok: false,
        status: 0,
        data: {} as T,
        error: prefs.language === 'so' ? 'Xiriirka server-ka waa go\'an yahay.' : 'Unable to reach server.',
      };
    }
  }, [prefs.language]);

  const refreshState = useCallback(async () => {
    const res = await apiFetch<{
      user: UserAccount | null;
      bootstrap: BootstrapStatus;
      state: AppDatabase;
    }>('/api/state');
    if (res.ok) {
      if (res.data.bootstrap) setBootstrapStatus(res.data.bootstrap);
      applyServerState(res.data.state, res.data.user);
    }
  }, [apiFetch, applyServerState]);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshState();
      if (active) setIsHydrating(false);
    })();
    return () => {
      active = false;
    };
    // Initial mount hydration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lang = prefs.language;

  const setLanguage = useCallback((nextLang: Language) => {
    setPrefs((prev) => {
      const updated = { ...prev, language: nextLang };
      saveUiPrefs(updated);
      return updated;
    });
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, language: nextLang },
    }));
  }, []);

  const completeOnboarding = useCallback(() => {
    setPrefs((prev) => {
      const updated = { ...prev, onboardingDone: true };
      saveUiPrefs(updated);
      return updated;
    });
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, onboardingDone: true },
    }));
  }, []);

  const navigate = useCallback(
    (next: ScreenId, id: string | null = null) => {
      setHistory((prev) => {
        if (screen === 'splash') return prev;
        return [...prev.slice(-18), { screen, id: selectedId }];
      });
      setScreen(next);
      setSelectedId(id);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [screen, selectedId]
  );

  const goBack = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) {
        setScreen(currentUser ? 'home' : 'login');
        setSelectedId(null);
        return [];
      }
      const last = prev[prev.length - 1];
      setScreen(last.screen);
      setSelectedId(last.id);
      return prev.slice(0, -1);
    });
  }, [currentUser]);

  // --- Auth ---
  const login = useCallback(
    async (identifier: string, password: string) => {
      const res = await apiFetch<{ token: string; user: UserAccount; state: AppDatabase }>(
        '/api/auth/login',
        { method: 'POST', body: JSON.stringify({ identifier, password }) }
      );
      if (!res.ok) return { ok: false, error: res.error };
      tokenRef.current = res.data.token;
      completeOnboarding();
      applyServerState(res.data.state, res.data.user);
      setHistory([]);
      setScreen(homeForRole(res.data.user.role));
      setSelectedId(null);
      pushToast(
        lang === 'so' ? `Ku soo dhowow, ${res.data.user.fullName}` : `Welcome back, ${res.data.user.fullName}`,
        'success'
      );
      return { ok: true };
    },
    [apiFetch, applyServerState, completeOnboarding, lang, pushToast]
  );

  const quickDemoLogin = useCallback(
    async (role: UserRole) => {
      const res = await apiFetch<{ token: string; user: UserAccount; state: AppDatabase }>(
        '/api/auth/demo-login',
        { method: 'POST', body: JSON.stringify({ role }) }
      );
      if (!res.ok) {
        pushToast(res.error || 'Demo login unavailable.', 'error');
        return { ok: false, error: res.error };
      }
      tokenRef.current = res.data.token;
      completeOnboarding();
      applyServerState(res.data.state, res.data.user);
      setHistory([]);
      setScreen(homeForRole(role));
      setSelectedId(null);
      pushToast(
        lang === 'so'
          ? `Akoon tijaabo: ${res.data.user.fullName}`
          : `Demo ${role.replace('_', ' ')}: ${res.data.user.fullName}`,
        'info'
      );
      return { ok: true };
    },
    [apiFetch, applyServerState, completeOnboarding, lang, pushToast]
  );

  const claimAdminPassword = useCallback(
    async (input: { fullName?: string; email?: string; phone?: string; password: string }) => {
      const res = await apiFetch<{ token: string; user: UserAccount; state: AppDatabase }>(
        '/api/auth/admin-claim',
        { method: 'POST', body: JSON.stringify(input) }
      );
      if (!res.ok) return { ok: false, error: res.error };
      tokenRef.current = res.data.token;
      setBootstrapStatus((prev) => ({ ...prev, needsAdminClaim: false, hasAdminAccount: true }));
      completeOnboarding();
      applyServerState(res.data.state, res.data.user);
      setHistory([]);
      setScreen('admin_dashboard');
      setSelectedId(null);
      pushToast(
        lang === 'so' ? 'Furaha maamulaha waa la dejiyay.' : 'Administrator password configured.',
        'success'
      );
      return { ok: true };
    },
    [apiFetch, applyServerState, completeOnboarding, lang, pushToast]
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const res = await apiFetch<{ token: string; user: UserAccount; state: AppDatabase; code?: string }>(
        '/api/auth/register',
        { method: 'POST', body: JSON.stringify(input) }
      );
      if (!res.ok) return { ok: false, error: res.error };
      tokenRef.current = res.data.token;
      completeOnboarding();
      applyServerState(res.data.state, res.data.user);
      return { ok: true, code: res.data.code };
    },
    [apiFetch, applyServerState, completeOnboarding]
  );

  const verifyUserAccount = useCallback(
    async (userId: string, code: string) => {
      const res = await apiFetch<{ user: UserAccount; state: AppDatabase }>('/api/auth/verify', {
        method: 'POST',
        body: JSON.stringify({ userId, code }),
      });
      if (!res.ok) return { ok: false, error: res.error };
      const updatedUser = currentUser?.id === userId ? res.data.user : currentUser;
      applyServerState(res.data.state, updatedUser);
      pushToast(lang === 'so' ? 'Akoonka waa la xaqiijiyay.' : 'Account verified.', 'success');
      return { ok: true };
    },
    [apiFetch, applyServerState, currentUser, lang, pushToast]
  );

  const requestPasswordReset = useCallback(
    async (identifier: string) => {
      const res = await apiFetch<{ sent: boolean; devResetCode?: string }>(
        '/api/auth/request-reset',
        { method: 'POST', body: JSON.stringify({ identifier }) }
      );
      if (!res.ok) return { ok: false, error: res.error };
      pushToast(
        lang === 'so'
          ? 'Haddii akoonku jiro, koodhka beddelka waa la diray.'
          : 'If the account exists, a reset code has been issued.',
        'info'
      );
      return { ok: true, devResetCode: res.data.devResetCode };
    },
    [apiFetch, lang, pushToast]
  );

  const resetLocalPassword = useCallback(
    async (identifier: string, newPassword: string, resetCode?: string) => {
      const res = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ identifier, newPassword, resetCode }),
      });
      if (!res.ok) return { ok: false, error: res.error };
      pushToast(lang === 'so' ? 'Furaha waa la cusbooneysiiyay.' : 'Password updated.', 'success');
      return { ok: true };
    },
    [apiFetch, lang, pushToast]
  );

  const updateProfile = useCallback(
    async (patch: Partial<Pick<UserAccount, 'fullName' | 'phone' | 'businessName' | 'location' | 'bio'>>) => {
      const res = await apiFetch<{ user: UserAccount; state: AppDatabase }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        pushToast(res.error || 'Profile update failed.', 'error');
        return { ok: false, error: res.error };
      }
      applyServerState(res.data.state, res.data.user);
      pushToast(lang === 'so' ? 'Xogta waa la keydiyay.' : 'Profile saved.', 'success');
      return { ok: true };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  const logout = useCallback(async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    tokenRef.current = null;
    setCurrentUser(null);
    await refreshState();
    setHistory([]);
    setScreen('login');
    setSelectedId(null);
  }, [apiFetch, refreshState]);

  // --- Listings ---
  const createListing = useCallback(
    async (input: ListingInput) => {
      const res = await apiFetch<{ listing: { id: string }; state: AppDatabase }>('/api/listings', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) return { ok: false, error: res.error };
      applyServerState(res.data.state);
      pushToast(lang === 'so' ? 'Kalluunka waa la daabacay.' : 'Product published.', 'success');
      return { ok: true, id: res.data.listing.id };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  const updateListing = useCallback(
    async (id: string, input: Partial<ListingInput>) => {
      const res = await apiFetch<{ state: AppDatabase }>(`/api/listings/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      if (!res.ok) return { ok: false, error: res.error };
      applyServerState(res.data.state);
      pushToast(lang === 'so' ? 'Kalluunka waa la cusbooneysiiyay.' : 'Product updated.', 'success');
      return { ok: true };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  const deleteListing = useCallback(
    async (id: string) => {
      const res = await apiFetch<{ state: AppDatabase }>(`/api/listings/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        pushToast(res.error || 'Could not remove listing.', 'error');
        return;
      }
      applyServerState(res.data.state);
      pushToast(lang === 'so' ? 'Xayeysiiska waa la tirtiray.' : 'Product removed.', 'info');
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  // --- Cart & Checkout ---
  const addToCart = useCallback(
    async (listingId: string, quantityKg: number, deliveryOption: DeliveryOption) => {
      const res = await apiFetch<{ state: AppDatabase }>('/api/cart', {
        method: 'POST',
        body: JSON.stringify({ listingId, quantityKg, deliveryOption }),
      });
      if (!res.ok) return { ok: false, error: res.error };
      applyServerState(res.data.state);
      pushToast(lang === 'so' ? 'Waxaa lagu daray gaariga.' : 'Added to cart.', 'success');
      return { ok: true };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  const updateCartItem = useCallback(
    async (cartItemId: string, quantityKg: number, deliveryOption: DeliveryOption) => {
      const res = await apiFetch<{ state: AppDatabase }>(`/api/cart/${encodeURIComponent(cartItemId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantityKg, deliveryOption }),
      });
      if (!res.ok) return { ok: false, error: res.error };
      applyServerState(res.data.state);
      return { ok: true };
    },
    [apiFetch, applyServerState]
  );

  const removeFromCart = useCallback(
    async (cartItemId: string) => {
      const res = await apiFetch<{ state: AppDatabase }>(`/api/cart/${encodeURIComponent(cartItemId)}`, {
        method: 'DELETE',
      });
      if (res.ok) applyServerState(res.data.state);
    },
    [apiFetch, applyServerState]
  );

  const clearCart = useCallback(async () => {
    const res = await apiFetch<{ state: AppDatabase }>('/api/cart', { method: 'DELETE' });
    if (res.ok) applyServerState(res.data.state);
  }, [apiFetch, applyServerState]);

  const checkoutCart = useCallback(
    async (deliveryNote: string) => {
      const res = await apiFetch<{ orderIds: string[]; firstOrderId: string; state: AppDatabase }>(
        '/api/checkout',
        { method: 'POST', body: JSON.stringify({ deliveryNote }) }
      );
      if (!res.ok) return { ok: false, error: res.error };
      applyServerState(res.data.state);
      pushToast(
        lang === 'so'
          ? `${res.data.orderIds.length} dalab waa la diray. Fadlan bixi EVC Plus.`
          : `${res.data.orderIds.length} order(s) placed. Complete EVC Plus payment.`,
        'success'
      );
      return { ok: true, orderIds: res.data.orderIds, firstOrderId: res.data.firstOrderId };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  // --- Orders ---
  const createOrderFromListing = useCallback(
    async (
      listingId: string,
      quantityKg: number,
      deliveryOption: DeliveryOption,
      deliveryNote: string,
      requestId?: string
    ) => {
      const res = await apiFetch<{ order: { id: string; orderRef: string }; state: AppDatabase }>(
        '/api/orders',
        {
          method: 'POST',
          body: JSON.stringify({ listingId, quantityKg, deliveryOption, deliveryNote, requestId }),
        }
      );
      if (!res.ok) return { ok: false, error: res.error };
      applyServerState(res.data.state);
      pushToast(
        lang === 'so'
          ? `Dalabka ${res.data.order.orderRef} waa la diray.`
          : `Order ${res.data.order.orderRef} created.`,
        'success'
      );
      return { ok: true, id: res.data.order.id };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  const transitionOrderStatus = useCallback(
    async (orderId: string, nextStatus: OrderStatus, note = '') => {
      const res = await apiFetch<{ state: AppDatabase }>(
        `/api/orders/${encodeURIComponent(orderId)}/transition`,
        { method: 'POST', body: JSON.stringify({ nextStatus, note }) }
      );
      if (!res.ok) {
        pushToast(res.error || 'Status update blocked.', 'error');
        return { ok: false, error: res.error };
      }
      applyServerState(res.data.state);
      pushToast(lang === 'so' ? 'Xaaladda dalabka waa la bedelay.' : 'Order status updated.', 'success');
      return { ok: true };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  // --- EVC Plus Payments ---
  const submitPayment = useCallback(
    async (input: SubmitPaymentInput) => {
      const res = await apiFetch<{ payment: { id: string }; state: AppDatabase }>(
        '/api/payments/submit',
        { method: 'POST', body: JSON.stringify(input) }
      );
      if (!res.ok) return { ok: false, error: res.error };
      applyServerState(res.data.state);
      pushToast(
        lang === 'so'
          ? 'Xogta lacag-bixinta waa la diray. Sugaya xaqiijinta maamulka.'
          : 'Payment details submitted for manual admin verification.',
        'success'
      );
      return { ok: true, paymentId: res.data.payment.id };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  const adminReviewPayment = useCallback(
    async (
      paymentId: string,
      decision: Exclude<PaymentStatus, 'unpaid' | 'payment_submitted'>,
      adminNote: string
    ) => {
      const res = await apiFetch<{ state: AppDatabase }>(
        `/api/admin/payments/${encodeURIComponent(paymentId)}/review`,
        { method: 'POST', body: JSON.stringify({ decision, adminNote }) }
      );
      if (!res.ok) return { ok: false, error: res.error };
      applyServerState(res.data.state);
      pushToast(
        lang === 'so'
          ? `Go'aanka lacag-bixinta (${decision}) waa la keydiyay.`
          : `Payment marked ${decision.replace('_', ' ')} & logged to audit history.`,
        decision === 'verified' ? 'success' : 'info'
      );
      return { ok: true };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  const updateBusinessPaymentSettings = useCallback(
    async (patch: Omit<BusinessPaymentSettings, 'updatedAt' | 'updatedBy'>) => {
      const res = await apiFetch<{ state: AppDatabase }>('/api/admin/payment-settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (!res.ok) return { ok: false, error: res.error };
      applyServerState(res.data.state);
      pushToast(lang === 'so' ? 'Dejinta EVC Plus waa la keydiyay.' : 'Business EVC settings saved.', 'success');
      return { ok: true };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  // --- Purchase Requests ---
  const createRequest = useCallback(
    async (input: RequestInput) => {
      const res = await apiFetch<{ request: { id: string }; state: AppDatabase }>('/api/requests', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) return { ok: false, error: res.error };
      applyServerState(res.data.state);
      pushToast(lang === 'so' ? 'Codsiga iibsiga waa la diray.' : 'Purchase request posted.', 'success');
      return { ok: true, id: res.data.request.id };
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  const updateRequestStatus = useCallback(
    async (id: string, status: RequestStatus) => {
      const res = await apiFetch<{ state: AppDatabase }>(`/api/requests/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (res.ok) applyServerState(res.data.state);
    },
    [apiFetch, applyServerState]
  );

  const deleteRequest = useCallback(
    async (id: string) => {
      const res = await apiFetch<{ state: AppDatabase }>(`/api/requests/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) applyServerState(res.data.state);
    },
    [apiFetch, applyServerState]
  );

  // --- Messaging ---
  const openConversationWithUser = useCallback(
    async (otherUserId: string, subject: string, listingId?: string, orderId?: string) => {
      const res = await apiFetch<{ conversation: { id: string }; state: AppDatabase }>(
        '/api/conversations',
        {
          method: 'POST',
          body: JSON.stringify({ otherUserId, subject, listingId, orderId }),
        }
      );
      if (!res.ok) {
        pushToast(res.error || 'Could not open conversation.', 'error');
        return '';
      }
      applyServerState(res.data.state);
      return res.data.conversation.id;
    },
    [apiFetch, applyServerState, pushToast]
  );

  const sendMessage = useCallback(
    async (conversationId: string, body: string) => {
      const res = await apiFetch<{ state: AppDatabase }>(
        `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
        { method: 'POST', body: JSON.stringify({ body }) }
      );
      if (res.ok) applyServerState(res.data.state);
    },
    [apiFetch, applyServerState]
  );

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      const res = await apiFetch<{ state: AppDatabase }>(
        `/api/conversations/${encodeURIComponent(conversationId)}/read`,
        { method: 'POST' }
      );
      if (res.ok) applyServerState(res.data.state);
    },
    [apiFetch, applyServerState]
  );

  // --- Notifications ---
  const markNotificationRead = useCallback(
    async (id: string) => {
      const res = await apiFetch<{ state: AppDatabase }>(
        `/api/notifications/${encodeURIComponent(id)}/read`,
        { method: 'POST' }
      );
      if (res.ok) applyServerState(res.data.state);
    },
    [apiFetch, applyServerState]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const res = await apiFetch<{ state: AppDatabase }>('/api/notifications/read-all', {
      method: 'POST',
    });
    if (res.ok) applyServerState(res.data.state);
  }, [apiFetch, applyServerState]);

  // --- Reports & Admin ---
  const submitReport = useCallback(
    async (targetType: 'user' | 'listing', targetId: string, reason: string) => {
      const res = await apiFetch<{ state: AppDatabase }>('/api/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType, targetId, reason }),
      });
      if (!res.ok) {
        pushToast(res.error || 'Could not submit report.', 'error');
        return;
      }
      applyServerState(res.data.state);
      pushToast(lang === 'so' ? 'Warbixinta waa la diray.' : 'Report submitted.', 'success');
    },
    [apiFetch, applyServerState, lang, pushToast]
  );

  const updateReport = useCallback(
    async (reportId: string, status: 'open' | 'reviewed' | 'resolved', adminNote: string) => {
      const res = await apiFetch<{ state: AppDatabase }>(
        `/api/admin/reports/${encodeURIComponent(reportId)}`,
        { method: 'PATCH', body: JSON.stringify({ status, adminNote }) }
      );
      if (res.ok) applyServerState(res.data.state);
    },
    [apiFetch, applyServerState]
  );

  const toggleUserVerified = useCallback(
    async (userId: string) => {
      const res = await apiFetch<{ state: AppDatabase }>(
        `/api/admin/users/${encodeURIComponent(userId)}/toggle-verified`,
        { method: 'POST' }
      );
      if (res.ok) applyServerState(res.data.state);
    },
    [apiFetch, applyServerState]
  );

  const setUserAccountStatus = useCallback(
    async (userId: string, status: AccountStatus) => {
      const res = await apiFetch<{ state: AppDatabase }>(
        `/api/admin/users/${encodeURIComponent(userId)}/status`,
        { method: 'PATCH', body: JSON.stringify({ status }) }
      );
      if (res.ok) applyServerState(res.data.state);
    },
    [apiFetch, applyServerState]
  );

  const setListingModerationStatus = useCallback(
    async (listingId: string, status: ListingStatus) => {
      const res = await apiFetch<{ state: AppDatabase }>(
        `/api/admin/listings/${encodeURIComponent(listingId)}/moderation`,
        { method: 'PATCH', body: JSON.stringify({ status }) }
      );
      if (res.ok) applyServerState(res.data.state);
    },
    [apiFetch, applyServerState]
  );

  const downloadAdminBackup = useCallback(async () => {
    const res = await apiFetch<Record<string, unknown>>('/api/admin/backup');
    if (!res.ok) {
      pushToast(res.error || 'Backup export failed.', 'error');
      return { ok: false, error: res.error };
    }
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-fisheries-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushToast(lang === 'so' ? 'Nuqulka kaydka waa la soo dejiyay.' : 'Backup JSON exported.', 'success');
    return { ok: true };
  }, [apiFetch, lang, pushToast]);

  const resetDemoData = useCallback(async () => {
    const res = await apiFetch<{ state: AppDatabase }>('/api/admin/reset-demo', { method: 'POST' });
    if (!res.ok) {
      pushToast(res.error || 'Only administrators can reset demo data.', 'error');
      return;
    }
    applyServerState(res.data.state, currentUser);
    pushToast(lang === 'so' ? 'Xogta tijaabada dib ayaa loo celiyay.' : 'Demo dataset reset.', 'info');
  }, [apiFetch, applyServerState, currentUser, lang, pushToast]);

  const unreadNotifications = useMemo(() => {
    if (!currentUser) return 0;
    return db.notifications.filter((n) => n.userId === currentUser.id && !n.read).length;
  }, [db.notifications, currentUser]);

  const unreadMessages = useMemo(() => {
    if (!currentUser) return 0;
    const ids = new Set(db.conversations.filter((c) => c.participantIds.includes(currentUser.id)).map((c) => c.id));
    return db.messages.filter((m) => ids.has(m.conversationId) && !m.readBy.includes(currentUser.id)).length;
  }, [db.conversations, db.messages, currentUser]);

  const pendingVerificationCount = useMemo(
    () => db.payments.filter((p) => p.status === 'payment_submitted' || p.status === 'under_verification').length,
    [db.payments]
  );

  return (
    <AppContext.Provider
      value={{
        db,
        currentUser,
        lang,
        screen,
        selectedId,
        pendingRole,
        toasts,
        unreadNotifications,
        unreadMessages,
        cartCount: db.cart.length,
        pendingVerificationCount,
        bootstrapStatus,
        isHydrating,
        navigate,
        goBack,
        setPendingRole,
        setLanguage,
        completeOnboarding,
        pushToast,
        dismissToast,
        refreshState,
        login,
        quickDemoLogin,
        claimAdminPassword,
        register,
        verifyUserAccount,
        requestPasswordReset,
        resetLocalPassword,
        updateProfile,
        logout,
        createListing,
        updateListing,
        deleteListing,
        addToCart,
        updateCartItem,
        removeFromCart,
        clearCart,
        checkoutCart,
        createRequest,
        updateRequestStatus,
        deleteRequest,
        createOrderFromListing,
        transitionOrderStatus,
        submitPayment,
        adminReviewPayment,
        updateBusinessPaymentSettings,
        openConversationWithUser,
        sendMessage,
        markConversationRead,
        markNotificationRead,
        markAllNotificationsRead,
        submitReport,
        updateReport,
        toggleUserVerified,
        setUserAccountStatus,
        setListingModerationStatus,
        downloadAdminBackup,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
