import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { OfflineIndicator, ToastContainer } from './components/common/CommonUI';
import {
  LoginScreen,
  OnboardingScreen,
  RegisterScreen,
  RoleSelectScreen,
  SplashScreen,
} from './screens/AuthScreens';
import { HomeScreen } from './screens/HomeScreen';
import { MarketplaceScreen } from './screens/MarketplaceScreen';
import { ProductDetailScreen } from './screens/ProductDetailScreen';
import { ListingFormScreen } from './screens/ListingFormScreen';
import {
  AdminDashboardScreen,
  BuyerDashboardScreen,
  SellerDashboardScreen,
} from './screens/DashboardsScreen';
import { CartScreen, CheckoutScreen } from './screens/CartCheckoutScreen';
import {
  BusinessPaymentSettingsScreen,
  EvcInstructionsScreen,
  PaymentHistoryScreen,
  PaymentStatusScreen,
  PaymentVerificationScreen,
  SubmitPaymentScreen,
} from './screens/EvcPaymentScreens';
import { AIMatchingScreen } from './screens/AIMatchingScreen';
import { OrdersScreen, PurchaseRequestsScreen } from './screens/RequestsOrdersScreen';
import {
  BuyerProfileScreen,
  SupplierProfileScreen,
  UserProfileScreen,
} from './screens/ProfilesScreen';
import { MessagesScreen, NotificationsScreen } from './screens/MessagingNotificationsScreen';
import { AnalyticsScreen } from './screens/AnalyticsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import type { FishCategory, MarketplaceFilter } from './types';

const DEFAULT_FILTER: MarketplaceFilter = {
  keyword: '',
  category: 'all',
  location: '',
  currency: 'all',
  maxPrice: '',
  minQty: '',
  onlyAvailable: true,
};

const AppRouter: React.FC = () => {
  const { screen, currentUser, navigate } = useApp();
  const [marketFilter, setMarketFilter] = useState<MarketplaceFilter>(DEFAULT_FILTER);

  if (screen === 'splash') return <SplashScreen />;
  if (screen === 'onboarding') return <OnboardingScreen />;
  if (screen === 'login') return <LoginScreen />;
  if (screen === 'role_select') return <RoleSelectScreen />;
  if (screen === 'register') return <RegisterScreen />;

  if (!currentUser) {
    return <LoginScreen />;
  }

  const handleQuickSearch = (keyword: string, cat: FishCategory | 'all' = 'all') => {
    setMarketFilter({
      ...DEFAULT_FILTER,
      keyword,
      category: cat,
    });
    navigate('marketplace');
  };

  let content: React.ReactNode;
  switch (screen) {
    case 'home':
      content = <HomeScreen onQuickSearch={handleQuickSearch} />;
      break;
    case 'marketplace':
      content = (
        <MarketplaceScreen
          initialFilter={marketFilter}
          onResetInitialFilter={() => setMarketFilter(DEFAULT_FILTER)}
        />
      );
      break;
    case 'product_detail':
      content = <ProductDetailScreen />;
      break;
    case 'add_listing':
    case 'edit_listing':
      content = <ListingFormScreen />;
      break;
    case 'seller_dashboard':
      content = <SellerDashboardScreen />;
      break;
    case 'buyer_dashboard':
      content = <BuyerDashboardScreen />;
      break;
    case 'admin_dashboard':
      content = <AdminDashboardScreen />;
      break;
    case 'cart':
      content = <CartScreen />;
      break;
    case 'checkout':
      content = <CheckoutScreen />;
      break;
    case 'evc_instructions':
      content = <EvcInstructionsScreen />;
      break;
    case 'submit_payment':
      content = <SubmitPaymentScreen />;
      break;
    case 'payment_status':
      content = <PaymentStatusScreen />;
      break;
    case 'payment_verification':
      content = <PaymentVerificationScreen />;
      break;
    case 'payment_history':
      content = <PaymentHistoryScreen />;
      break;
    case 'business_payment_settings':
      content = <BusinessPaymentSettingsScreen />;
      break;
    case 'ai_matching':
      content = <AIMatchingScreen />;
      break;
    case 'purchase_requests':
      content = <PurchaseRequestsScreen />;
      break;
    case 'orders':
      content = <OrdersScreen />;
      break;
    case 'profile':
      content = <UserProfileScreen />;
      break;
    case 'supplier_profile':
      content = <SupplierProfileScreen />;
      break;
    case 'buyer_profile':
      content = <BuyerProfileScreen />;
      break;
    case 'messages':
      content = <MessagesScreen />;
      break;
    case 'notifications':
      content = <NotificationsScreen />;
      break;
    case 'analytics':
      content = <AnalyticsScreen />;
      break;
    case 'settings':
      content = <SettingsScreen />;
      break;
    default:
      content = <HomeScreen onQuickSearch={handleQuickSearch} />;
  }

  return <AppShell>{content}</AppShell>;
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
      <OfflineIndicator />
      <ToastContainer />
    </AppProvider>
  );
}
