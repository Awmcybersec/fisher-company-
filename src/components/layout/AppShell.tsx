import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  ClipboardList,
  Compass,
  CreditCard,
  History,
  Home,
  LayoutDashboard,
  MessageSquare,
  Package,
  PlusCircle,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  UserCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isSellerRole, roleLabel, t } from '../../i18n/translations';
import type { ScreenId } from '../../types';
import { BrandLogo, PWAInstallButton } from '../common/CommonUI';

const SUB_SCREENS: ScreenId[] = [
  'product_detail',
  'add_listing',
  'edit_listing',
  'supplier_profile',
  'buyer_profile',
  'checkout',
  'evc_instructions',
  'submit_payment',
  'payment_status',
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentUser,
    lang,
    screen,
    unreadMessages,
    unreadNotifications,
    cartCount,
    pendingVerificationCount,
    navigate,
    goBack,
    setLanguage,
  } = useApp();

  if (!currentUser) return <>{children}</>;

  const dashboardScreen: ScreenId =
    currentUser.role === 'admin'
      ? 'admin_dashboard'
      : isSellerRole(currentUser.role) && currentUser.role !== 'trader'
      ? 'seller_dashboard'
      : 'buyer_dashboard';

  const canSell = isSellerRole(currentUser.role) || currentUser.role === 'admin';
  const isAdmin = currentUser.role === 'admin';

  const sidebarItems: Array<{ id: ScreenId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'home', label: t(lang, 'navHome'), icon: <Home className="h-[18px] w-[18px]" /> },
    { id: 'marketplace', label: t(lang, 'navMarket'), icon: <Store className="h-[18px] w-[18px]" /> },
    {
      id: 'cart',
      label: t(lang, 'navCart'),
      icon: <ShoppingCart className="h-[18px] w-[18px]" />,
      badge: cartCount,
    },
    {
      id: dashboardScreen,
      label: isAdmin ? t(lang, 'navAdmin') : t(lang, 'navDashboard'),
      icon: isAdmin ? <ShieldCheck className="h-[18px] w-[18px]" /> : <LayoutDashboard className="h-[18px] w-[18px]" />,
    },
    { id: 'ai_matching', label: t(lang, 'navMatch'), icon: <Sparkles className="h-[18px] w-[18px]" /> },
    { id: 'purchase_requests', label: t(lang, 'navRequests'), icon: <ClipboardList className="h-[18px] w-[18px]" /> },
    { id: 'orders', label: t(lang, 'navOrders'), icon: <Package className="h-[18px] w-[18px]" /> },
    {
      id: 'messages',
      label: t(lang, 'navMessages'),
      icon: <MessageSquare className="h-[18px] w-[18px]" />,
      badge: unreadMessages,
    },
    {
      id: 'notifications',
      label: t(lang, 'navAlerts'),
      icon: <Bell className="h-[18px] w-[18px]" />,
      badge: unreadNotifications,
    },
    ...(isAdmin
      ? [
          {
            id: 'payment_verification' as ScreenId,
            label: t(lang, 'navVerifyPayments'),
            icon: <ShieldCheck className="h-[18px] w-[18px]" />,
            badge: pendingVerificationCount,
          },
          {
            id: 'payment_history' as ScreenId,
            label: t(lang, 'navPaymentHistory'),
            icon: <History className="h-[18px] w-[18px]" />,
          },
          {
            id: 'business_payment_settings' as ScreenId,
            label: t(lang, 'navPaymentSettings'),
            icon: <CreditCard className="h-[18px] w-[18px]" />,
          },
        ]
      : []),
    { id: 'analytics', label: t(lang, 'navAnalytics'), icon: <BarChart3 className="h-[18px] w-[18px]" /> },
    { id: 'profile', label: t(lang, 'navProfile'), icon: <UserCircle className="h-[18px] w-[18px]" /> },
    { id: 'settings', label: t(lang, 'navSettings'), icon: <Settings className="h-[18px] w-[18px]" /> },
  ];

  const bottomTabs: Array<{ id: ScreenId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'home', label: t(lang, 'navHome'), icon: <Home className="h-5 w-5" /> },
    { id: 'marketplace', label: t(lang, 'navMarket'), icon: <Compass className="h-5 w-5" /> },
    { id: 'cart', label: t(lang, 'navCart'), icon: <ShoppingCart className="h-5 w-5" />, badge: cartCount },
    { id: 'orders', label: t(lang, 'navOrders'), icon: <Package className="h-5 w-5" /> },
    {
      id: dashboardScreen,
      label: isAdmin ? t(lang, 'navAdmin') : t(lang, 'navDashboard'),
      icon: isAdmin ? <ShieldCheck className="h-5 w-5" /> : <LayoutDashboard className="h-5 w-5" />,
    },
  ];

  const isSubScreen = SUB_SCREENS.includes(screen);

  return (
    <div className="min-h-screen bg-[#F4F8FA] text-[#073B5C] lg:flex">
      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#DCE6EC] lg:bg-white lg:sticky lg:top-0 lg:h-screen">
        <div className="flex items-center justify-center border-b border-[#DCE6EC] px-4 py-4">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center justify-center rounded-xl focus-visible:outline-2 cursor-pointer"
            aria-label={t(lang, 'appFull')}
          >
            <BrandLogo size="md" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {sidebarItems.map((item) => {
              const active =
                screen === item.id ||
                (item.id === 'marketplace' && screen === 'product_detail') ||
                (item.id === 'cart' && screen === 'checkout') ||
                (item.id === 'orders' &&
                  ['evc_instructions', 'submit_payment', 'payment_status'].includes(screen));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`flex w-full min-h-[40px] items-center justify-between gap-3 rounded-xl px-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#073B5C] text-white'
                      : 'text-[#4A6577] hover:bg-[#F4F8FA] hover:text-[#073B5C]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className={active ? 'text-[#20B8B0]' : ''}>{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {Boolean(item.badge && item.badge > 0) && (
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        active ? 'text-[#20B8B0]' : item.id === 'payment_verification' ? 'text-amber-700' : 'text-[#087EAA]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {canSell && (
            <button
              type="button"
              onClick={() => navigate('add_listing')}
              className="mt-5 flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#087EAA] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#066387] whitespace-nowrap cursor-pointer"
            >
              <PlusCircle className="h-4 w-4 shrink-0" />
              <span>{t(lang, 'navAddListing')}</span>
            </button>
          )}
        </nav>

        <div className="border-t border-[#DCE6EC] p-4 space-y-3">
          <PWAInstallButton variant="full" />
          <button
            type="button"
            onClick={() => navigate('profile')}
            className="flex w-full items-center justify-between gap-2 text-left text-xs hover:text-[#087EAA] cursor-pointer"
          >
            <span className="truncate font-semibold text-[#073B5C]">{currentUser.fullName}</span>
            <span className="text-[#4A6577] shrink-0">{roleLabel(lang, currentUser.role)}</span>
          </button>
          <div className="flex items-center justify-between gap-1 rounded-lg bg-[#F4F8FA] p-1">
            <button
              type="button"
              onClick={() => setLanguage('so')}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                lang === 'so' ? 'bg-white text-[#073B5C] shadow-sm' : 'text-[#4A6577]'
              }`}
            >
              Soomaali
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-white text-[#073B5C] shadow-sm' : 'text-[#4A6577]'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Sticky Top Bar (56px mobile) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#DCE6EC] bg-white/95 px-4 backdrop-blur-md lg:h-16 lg:px-8">
          <div className="flex items-center gap-2 min-w-0">
            {isSubScreen ? (
              <button
                type="button"
                onClick={goBack}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
                aria-label={t(lang, 'back')}
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('home')}
                className="lg:hidden flex items-center shrink-0 cursor-pointer"
                aria-label={t(lang, 'appFull')}
              >
                <BrandLogo size="sm" />
              </button>
            )}
            <span className="truncate font-display text-base font-bold tracking-tight text-[#073B5C] lg:text-lg">
              {t(lang, 'appName')}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setLanguage(lang === 'so' ? 'en' : 'so')}
              className="lg:hidden min-h-[40px] rounded-lg border border-[#DCE6EC] bg-[#F4F8FA] px-2.5 text-xs font-semibold text-[#073B5C] whitespace-nowrap cursor-pointer"
            >
              {lang === 'so' ? 'EN' : 'SO'}
            </button>
            <button
              type="button"
              onClick={() => navigate('cart')}
              className="hidden lg:flex relative min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#4A6577] hover:bg-[#F4F8FA] hover:text-[#073B5C] cursor-pointer"
              aria-label={t(lang, 'navCart')}
            >
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1.5 font-mono text-[10px] font-bold text-[#087EAA] tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('messages')}
              className="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#4A6577] hover:bg-[#F4F8FA] hover:text-[#073B5C] cursor-pointer"
              aria-label={t(lang, 'navMessages')}
            >
              <MessageSquare className="h-5 w-5" />
              {unreadMessages > 0 && (
                <span className="absolute top-1.5 right-1.5 font-mono text-[10px] font-bold text-[#087EAA] tabular-nums">
                  {unreadMessages}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('notifications')}
              className="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#4A6577] hover:bg-[#F4F8FA] hover:text-[#073B5C] cursor-pointer"
              aria-label={t(lang, 'navAlerts')}
            >
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 font-mono text-[10px] font-bold text-rose-600 tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('settings')}
              className="lg:hidden flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#4A6577] hover:bg-[#F4F8FA] hover:text-[#073B5C] cursor-pointer"
              aria-label={t(lang, 'navSettings')}
            >
              <Settings className="h-5 w-5" />
            </button>
            <div className="hidden lg:flex items-center gap-3 pl-2">
              <span className="text-xs font-medium text-[#4A6577] whitespace-nowrap">
                {currentUser.businessName} · {currentUser.location}
              </span>
              <PWAInstallButton />
            </div>
          </div>
        </header>

        {/* Scrollable Screen Container */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-24 lg:px-8 lg:pt-7 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Fixed Bottom Navigation Tab Bar on Mobile (5 tabs, <= 60px) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 items-center border-t border-[#DCE6EC] bg-white/95 pb-safe backdrop-blur-md lg:hidden"
      >
        {bottomTabs.map((tab) => {
          const active =
            screen === tab.id ||
            (tab.id === 'cart' && screen === 'checkout') ||
            (tab.id === 'marketplace' && screen === 'product_detail');
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.id)}
              className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 transition-colors cursor-pointer ${
                active ? 'text-[#087EAA]' : 'text-[#4A6577]'
              }`}
            >
              <span className={active ? 'scale-105 transition-transform' : ''}>{tab.icon}</span>
              {Boolean(tab.badge && tab.badge > 0) && (
                <span className="absolute top-1.5 right-3 font-mono text-[10px] font-bold text-[#087EAA] tabular-nums">
                  {tab.badge}
                </span>
              )}
              <span className="text-[11px] font-medium leading-none tracking-tight whitespace-nowrap truncate max-w-full">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
