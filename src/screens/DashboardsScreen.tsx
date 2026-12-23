import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Edit3,
  EyeOff,
  Flag,
  History,
  Package,
  PlusCircle,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  accountStatusLabel,
  listingStatusLabel,
  orderStatusLabel,
  paymentStatusLabel,
  requestStatusLabel,
  roleLabel,
  t,
} from '../i18n/translations';
import type { AccountStatus } from '../types';
import { generateMatchesForUser } from '../utils/matching';
import { convertCurrency, formatMoney } from '../utils/pricing';
import {
  FishImage,
  listingStatusTone,
  orderStatusTone,
  paymentStatusTone,
  requestStatusTone,
} from '../components/common/CommonUI';

const KpiTile: React.FC<{ label: string; value: string | number; sub?: string }> = ({ label, value, sub }) => (
  <div className="rounded-2xl border border-[#DCE6EC] bg-white p-5">
    <p className="text-xs font-medium text-[#4A6577]">{label}</p>
    <p className="mt-2 font-mono text-2xl font-bold text-[#073B5C] tabular-nums">{value}</p>
    {sub && <p className="mt-1 text-xs text-[#4A6577]">{sub}</p>}
  </div>
);

export const SellerDashboardScreen: React.FC = () => {
  const {
    db,
    currentUser,
    lang,
    navigate,
    deleteListing,
    transitionOrderStatus,
  } = useApp();

  if (!currentUser) return null;

  const sosRate = db.businessPaymentSettings.sosPerUsdRate;
  const myListings = db.listings.filter((l) => l.sellerId === currentUser.id);
  const myOrders = db.orders.filter((o) => o.sellerId === currentUser.id);
  const awaitingOrders = myOrders.filter((o) =>
    ['pending', 'awaiting_payment', 'payment_submitted'].includes(o.status)
  );
  const verifiedOrders = myOrders.filter((o) => o.paymentStatus === 'verified');
  const verifiedSalesUsd = verifiedOrders.reduce(
    (sum, o) => sum + convertCurrency(o.totalPayable, o.currency, 'USD', sosRate),
    0
  );
  const totalKg = myListings
    .filter((l) => l.status === 'available' || l.status === 'low_stock')
    .reduce((sum, l) => sum + l.quantityKg, 0);
  const matches = generateMatchesForUser(currentUser, db.listings, db.requests, db.users, sosRate).slice(0, 3);

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#087EAA]">
            {roleLabel(lang, currentUser.role)} · {currentUser.location} ·{' '}
            {accountStatusLabel(lang, currentUser.accountStatus)}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#073B5C]">{currentUser.businessName}</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('add_listing')}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white hover:bg-[#066387] whitespace-nowrap cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          {t(lang, 'postNewCatch')}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label={lang === 'so' ? 'Xayeysiisyada' : 'Active Listings'} value={myListings.length} sub={`${totalKg} ${t(lang, 'kgUnit')}`} />
        <KpiTile label={t(lang, 'totalOrdersKpi')} value={myOrders.length} sub={`${awaitingOrders.length} ${t(lang, 'os_pending').toLowerCase()}`} />
        <KpiTile label={t(lang, 'verifiedPaymentsKpi')} value={verifiedOrders.length} />
        <KpiTile label={t(lang, 'totalSalesKpi')} value={formatMoney(verifiedSalesUsd, 'USD')} sub="USD equiv." />
      </div>

      {awaitingOrders.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold text-[#073B5C]">
            {lang === 'so' ? 'Dalabyada Cusub' : 'Incoming Orders'}
          </h2>
          <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
            {awaitingOrders.map((order) => {
              const buyer = db.users.find((u) => u.id === order.buyerId);
              return (
                <div key={order.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#073B5C]">
                      <span className="font-mono text-xs text-[#4A6577] mr-2">{order.orderRef}</span>
                      {order.speciesSnapshot} · <span className="font-mono tabular-nums">{order.quantityKg} kg</span>
                    </p>
                    <p className="text-xs text-[#4A6577]">
                      {buyer?.businessName ?? 'Buyer'} ·{' '}
                      <span className="font-mono tabular-nums">{formatMoney(order.totalPayable, order.currency)}</span> ·{' '}
                      <span className={`font-semibold ${paymentStatusTone(order.paymentStatus)}`}>
                        {paymentStatusLabel(lang, order.paymentStatus)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => navigate('orders', order.id)}
                      className="min-h-[38px] rounded-xl border border-[#DCE6EC] px-3.5 text-xs font-semibold text-[#073B5C] cursor-pointer"
                    >
                      {t(lang, 'navOrders')}
                    </button>
                    {order.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => transitionOrderStatus(order.id, 'accepted', 'Stock confirmed.')}
                        className="min-h-[38px] rounded-xl bg-[#087EAA] px-3.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        {t(lang, 'accept')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#073B5C]">
            {lang === 'so' ? 'Xayeysiisyadayda' : 'My Fish Listings'}
          </h2>
          <button
            type="button"
            onClick={() => navigate('ai_matching')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#087EAA] hover:underline cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#20B8B0]" />
            {t(lang, 'navMatch')} ({matches.length})
          </button>
        </div>

        <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
          {myListings.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4A6577]">
              {lang === 'so' ? 'Weli ma aadan soo gelin kalluun.' : 'You have not published any fish listings yet.'}
            </div>
          ) : (
            myListings.map((l) => (
              <div key={l.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => navigate('product_detail', l.id)}
                  className="flex min-w-0 items-center gap-3 text-left cursor-pointer"
                >
                  <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-[#F4F8FA]">
                    <FishImage src={l.imageUrl} alt={l.species} className="h-full w-full" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#073B5C]">{l.title}</p>
                    <p className="mt-0.5 text-xs text-[#4A6577]">
                      <span className="font-mono tabular-nums">{l.quantityKg} kg</span> · Min{' '}
                      <span className="font-mono tabular-nums">{l.minOrderQtyKg} kg</span> ·{' '}
                      <span className="font-mono tabular-nums">{formatMoney(l.pricePerKg, l.currency)}/kg</span> ·{' '}
                      <span className={`font-semibold ${listingStatusTone(l.status)}`}>
                        {listingStatusLabel(lang, l.status)}
                      </span>
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate('edit_listing', l.id)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#DCE6EC] px-3 text-xs font-semibold text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {t(lang, 'edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteListing(l.id)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                    aria-label={t(lang, 'delete')}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

export const BuyerDashboardScreen: React.FC = () => {
  const { db, currentUser, lang, cartCount, navigate } = useApp();
  if (!currentUser) return null;

  const sosRate = db.businessPaymentSettings.sosPerUsdRate;
  const myRequests = db.requests.filter((r) => r.buyerId === currentUser.id);
  const myOrders = db.orders.filter((o) => o.buyerId === currentUser.id);
  const unpaidOrders = myOrders.filter(
    (o) => (o.paymentStatus === 'unpaid' || o.paymentStatus === 'rejected') && o.status !== 'cancelled'
  );
  const matches = generateMatchesForUser(currentUser, db.listings, db.requests, db.users, sosRate).slice(0, 4);

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#087EAA]">
            {roleLabel(lang, currentUser.role)} · {currentUser.location} ·{' '}
            {accountStatusLabel(lang, currentUser.accountStatus)}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#073B5C]">{currentUser.businessName}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('cart')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DCE6EC] bg-white px-4 text-sm font-semibold text-[#073B5C] cursor-pointer"
          >
            <ShoppingCart className="h-4 w-4 text-[#087EAA]" />
            {t(lang, 'navCart')} ({cartCount})
          </button>
          <button
            type="button"
            onClick={() => navigate('purchase_requests')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#087EAA] px-4 text-sm font-semibold text-white hover:bg-[#066387] whitespace-nowrap cursor-pointer"
          >
            <ClipboardList className="h-4 w-4" />
            {t(lang, 'newRequestTitle')}
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label={t(lang, 'navOrders')} value={myOrders.length} />
        <KpiTile label={t(lang, 'ps_unpaid')} value={unpaidOrders.length} sub="EVC Plus" />
        <KpiTile label={t(lang, 'navRequests')} value={myRequests.filter((r) => r.status === 'open').length} />
        <KpiTile label={t(lang, 'navMatch')} value={matches.length} sub={t(lang, 'verifiedDataLabel')} />
      </div>

      {unpaidOrders.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold text-[#073B5C]">
            {lang === 'so' ? 'Dalabyada Sugaya EVC Plus' : 'Orders Awaiting EVC Plus Payment'}
          </h2>
          <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
            {unpaidOrders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold text-[#073B5C]">
                    <span className="font-mono text-xs text-[#4A6577] mr-2">{o.orderRef}</span>
                    {o.speciesSnapshot}
                  </p>
                  <p className="text-xs text-[#4A6577] tabular-nums">
                    {formatMoney(o.totalPayable, o.currency)} ·{' '}
                    <span className={`font-semibold ${paymentStatusTone(o.paymentStatus)}`}>
                      {paymentStatusLabel(lang, o.paymentStatus)}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('evc_instructions', o.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#073B5C] px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  <CreditCard className="h-3.5 w-3.5 text-[#20B8B0]" />
                  {t(lang, 'evcPayNowBtn')}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#073B5C]">
              {lang === 'so' ? 'Qeybiyayaasha Lagu Talinayo' : 'Recommended Suppliers'}
            </h2>
            <button
              type="button"
              onClick={() => navigate('ai_matching')}
              className="text-xs font-semibold text-[#087EAA] hover:underline cursor-pointer"
            >
              {t(lang, 'viewAll')}
            </button>
          </div>
          <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
            {matches.length === 0 ? (
              <div className="p-6 text-sm text-[#4A6577]">{t(lang, 'noMatchesYet')}</div>
            ) : (
              matches.map((m) => (
                <button
                  key={m.matchId}
                  type="button"
                  onClick={() => navigate('product_detail', m.listing.id)}
                  className="flex w-full items-center gap-4 p-4 text-left hover:bg-[#F4F8FA] cursor-pointer"
                >
                  <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-[#F4F8FA]">
                    <FishImage src={m.listing.imageUrl} alt={m.listing.species} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-[#073B5C]">{m.listing.species}</p>
                    <p className="text-xs text-[#4A6577]">
                      {m.seller.businessName} · {m.listing.location} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatMoney(m.listing.pricePerKg, m.listing.currency)}/kg
                      </span>
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#087EAA] tabular-nums">{m.score}%</span>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#073B5C]">{t(lang, 'navRequests')}</h2>
            <button
              type="button"
              onClick={() => navigate('purchase_requests')}
              className="text-xs font-semibold text-[#087EAA] hover:underline cursor-pointer"
            >
              {t(lang, 'viewAll')}
            </button>
          </div>
          <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
            {myRequests.length === 0 ? (
              <div className="p-6 text-sm text-[#4A6577]">{t(lang, 'noRequestsYet')}</div>
            ) : (
              myRequests.map((r) => (
                <div key={r.id} className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#073B5C]">{r.species}</p>
                    <span className={`text-xs font-semibold ${requestStatusTone(r.status)}`}>
                      {requestStatusLabel(lang, r.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#4A6577]">
                    <span className="font-mono tabular-nums">{r.quantityKg} kg</span> ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatMoney(r.minPrice, r.currency)}–{formatMoney(r.maxPrice, r.currency)}/kg
                    </span>{' '}
                    · {r.preferredLocation}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export const AdminDashboardScreen: React.FC = () => {
  const {
    db,
    currentUser,
    lang,
    pendingVerificationCount,
    navigate,
    toggleUserVerified,
    setUserAccountStatus,
    setListingModerationStatus,
    updateReport,
  } = useApp();

  const [tab, setTab] = useState<'users' | 'listings' | 'reports' | 'orders'>('users');

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="rounded-2xl border border-[#DCE6EC] bg-white p-8 text-center">
        <ShieldCheck className="mx-auto h-8 w-8 text-[#087EAA]" />
        <p className="mt-3 text-sm font-semibold text-[#073B5C]">
          Administrator access is required for this panel.
        </p>
      </div>
    );
  }

  const sosRate = db.businessPaymentSettings.sosPerUsdRate;
  const verifiedSalesUsd = db.orders
    .filter((o) => o.paymentStatus === 'verified')
    .reduce((sum, o) => sum + convertCurrency(o.totalPayable, o.currency, 'USD', sosRate), 0);
  const verifiedCount = db.payments.filter((p) => p.status === 'verified').length;
  const rejectedCount = db.payments.filter((p) => p.status === 'rejected').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#087EAA]">{roleLabel(lang, 'admin')}</p>
          <h1 className="mt-1 text-2xl font-bold text-[#073B5C]">
            {lang === 'so' ? 'Xafiiska Maamulka Suuqa' : 'Platform Administration'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('payment_verification')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#073B5C] px-4 text-xs font-semibold text-white cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4 text-[#20B8B0]" />
            {t(lang, 'navVerifyPayments')} ({pendingVerificationCount})
          </button>
          <button
            type="button"
            onClick={() => navigate('payment_history')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DCE6EC] bg-white px-4 text-xs font-semibold text-[#073B5C] cursor-pointer"
          >
            <History className="h-4 w-4 text-[#087EAA]" />
            {t(lang, 'navPaymentHistory')}
          </button>
          <button
            type="button"
            onClick={() => navigate('business_payment_settings')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DCE6EC] bg-white px-4 text-xs font-semibold text-[#073B5C] cursor-pointer"
          >
            <CreditCard className="h-4 w-4 text-[#087EAA]" />
            {t(lang, 'navPaymentSettings')}
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label={t(lang, 'totalSalesKpi')} value={formatMoney(verifiedSalesUsd, 'USD')} sub="USD equiv." />
        <KpiTile label={t(lang, 'pendingPaymentsKpi')} value={pendingVerificationCount} sub="EVC Plus" />
        <KpiTile label={t(lang, 'verifiedPaymentsKpi')} value={verifiedCount} />
        <KpiTile label={t(lang, 'rejectedPaymentsKpi')} value={rejectedCount} />
      </div>

      <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-white p-1 border border-[#DCE6EC] w-fit max-w-full">
        {([
          { id: 'users', label: `${lang === 'so' ? 'Isticmaalayaal' : 'Users'} (${db.users.length})` },
          { id: 'orders', label: `${t(lang, 'navOrders')} (${db.orders.length})` },
          { id: 'listings', label: `${lang === 'so' ? 'Xayeysiisyo' : 'Listings'} (${db.listings.length})` },
          { id: 'reports', label: `${lang === 'so' ? 'Warbixinno' : 'Reports'} (${db.reports.length})` },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              tab === item.id ? 'bg-[#073B5C] text-white' : 'text-[#4A6577] hover:text-[#073B5C]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
          {db.users.map((u) => (
            <div key={u.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-semibold text-[#073B5C]">
                  <span className="truncate">{u.fullName}</span>
                  {u.verified && <CheckCircle2 className="h-4 w-4 text-[#20B8B0] shrink-0" />}
                </p>
                <p className="text-xs text-[#4A6577]">
                  {roleLabel(lang, u.role)} · {u.businessName} · {u.location} · {u.phone}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label="Account status"
                  value={u.accountStatus}
                  disabled={u.id === currentUser.id}
                  onChange={(e) => setUserAccountStatus(u.id, e.target.value as AccountStatus)}
                  className="min-h-[38px] rounded-lg border border-[#DCE6EC] bg-[#F4F8FA] px-2.5 text-xs font-semibold text-[#073B5C]"
                >
                  {(['active', 'pending_verification', 'suspended'] as AccountStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {accountStatusLabel(lang, st)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => toggleUserVerified(u.id)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#DCE6EC] px-3 text-xs font-semibold text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#20B8B0]" />
                  {u.verified ? 'Unverify' : 'Verify'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'reports' && (
        <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
          {db.reports.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4A6577]">No reports submitted.</div>
          ) : (
            db.reports.map((rep) => (
              <div key={rep.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-[#073B5C]">
                    <Flag className="h-4 w-4 text-rose-600" />
                    <span>
                      {rep.targetType === 'listing' ? 'Listing' : 'User'} {rep.targetId}
                    </span>
                    <span className="text-xs font-normal text-[#4A6577]">· {rep.status}</span>
                  </p>
                  <p className="mt-1 text-xs text-[#4A6577]">{rep.reason}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {rep.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => updateReport(rep.id, 'resolved', 'Reviewed and closed by admin.')}
                      className="min-h-[38px] rounded-lg bg-[#087EAA] px-3 text-xs font-semibold text-white cursor-pointer"
                    >
                      Resolve
                    </button>
                  )}
                  {rep.targetType === 'listing' && (
                    <button
                      type="button"
                      onClick={() => setListingModerationStatus(rep.targetId, 'flagged')}
                      className="min-h-[38px] rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 cursor-pointer"
                    >
                      Flag
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'listings' && (
        <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
          {db.listings.map((l) => (
            <div key={l.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => navigate('product_detail', l.id)}
                  className="font-semibold text-[#073B5C] hover:underline text-left cursor-pointer"
                >
                  {l.title}
                </button>
                <p className="text-xs text-[#4A6577]">
                  {l.location} · <span className="font-mono tabular-nums">{l.quantityKg} kg</span> ·{' '}
                  <span className="font-mono tabular-nums">{formatMoney(l.pricePerKg, l.currency)}/kg</span> ·{' '}
                  <span className={`font-semibold ${listingStatusTone(l.status)}`}>
                    {listingStatusLabel(lang, l.status)}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {l.status === 'flagged' || l.status === 'paused' ? (
                  <button
                    type="button"
                    onClick={() => setListingModerationStatus(l.id, 'available')}
                    className="min-h-[38px] rounded-lg bg-[#087EAA] px-3 text-xs font-semibold text-white cursor-pointer"
                  >
                    Approve
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setListingModerationStatus(l.id, 'flagged')}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 cursor-pointer"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    Flag
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'orders' && (
        <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
          {db.orders.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => navigate('orders', o.id)}
              className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-[#F4F8FA] cursor-pointer"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-semibold text-[#073B5C]">
                  <Package className="h-4 w-4 text-[#087EAA]" />
                  <span className="font-mono text-xs">{o.orderRef}</span>
                  <span className="truncate">{o.speciesSnapshot}</span>
                </p>
                <p className="text-xs text-[#4A6577]">
                  <span className="font-mono tabular-nums">{o.quantityKg} kg</span> · {o.locationSnapshot} ·{' '}
                  <span className={`font-semibold ${paymentStatusTone(o.paymentStatus)}`}>
                    {paymentStatusLabel(lang, o.paymentStatus)}
                  </span>
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono text-sm font-semibold text-[#073B5C] tabular-nums">
                  {formatMoney(o.totalPayable, o.currency)}
                </p>
                <p className={`text-xs font-semibold ${orderStatusTone(o.status)}`}>
                  {orderStatusLabel(lang, o.status)}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
