import React, { useState } from 'react';
import {
  ClipboardList,
  CreditCard,
  Lock,
  MessageSquare,
  Package,
  PlusCircle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  categoryLabel,
  deliveryLabel,
  FISH_SPECIES_OPTIONS,
  isBuyerRole,
  orderStatusLabel,
  paymentStatusLabel,
  requestStatusLabel,
  SOMALI_PORTS,
  t,
} from '../i18n/translations';
import type { CurrencyCode, DeliveryOption, FishCategory, OrderStatus } from '../types';
import {
  EmptyState,
  FishImage,
  orderStatusTone,
  paymentStatusTone,
  requestStatusTone,
} from '../components/common/CommonUI';
import { formatShortDate } from '../utils/image';
import { formatMoney } from '../utils/pricing';

export const PurchaseRequestsScreen: React.FC = () => {
  const { db, currentUser, lang, createRequest, deleteRequest, updateRequestStatus, navigate } = useApp();
  const canPost = currentUser ? isBuyerRole(currentUser.role) || currentUser.role === 'admin' : false;
  const [showForm, setShowForm] = useState(canPost);
  const [species, setSpecies] = useState<string>(FISH_SPECIES_OPTIONS[0]);
  const [category, setCategory] = useState<FishCategory>('pelagic');
  const [quantityKg, setQuantityKg] = useState('50');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [minPrice, setMinPrice] = useState('4.50');
  const [maxPrice, setMaxPrice] = useState('7.50');
  const [preferredLocation, setPreferredLocation] = useState(currentUser?.location ?? 'Mogadishu');
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>('local_delivery');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  if (!currentUser) return null;

  const visibleRequests =
    isBuyerRole(currentUser.role) && currentUser.role !== 'trader'
      ? db.requests.filter((r) => r.buyerId === currentUser.id)
      : db.requests;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await createRequest({
      species,
      category,
      quantityKg: Number(quantityKg),
      minPrice: Number(minPrice),
      maxPrice: Number(maxPrice),
      currency,
      preferredLocation,
      deliveryOption,
      notes,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not post request.');
      return;
    }
    setNotes('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#073B5C]">{t(lang, 'navRequests')}</h1>
          <p className="mt-1 text-sm text-[#4A6577]">
            {lang === 'so'
              ? 'Soo gudbi codsiyada iibsiga USD ama SOS ama eeg dalabaadka furan.'
              : 'Submit buyer demand in USD or SOS or review open wholesale fish requests.'}
          </p>
        </div>
        {canPost && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#087EAA] px-4 text-sm font-semibold text-white cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            {t(lang, 'newRequestTitle')}
          </button>
        )}
      </div>

      {showForm && canPost && (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-[#DCE6EC] bg-white p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'speciesLabel')}</label>
              <select
                value={species}
                onChange={(e) => setSpecies(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-sm"
              >
                {FISH_SPECIES_OPTIONS.map((sp) => (
                  <option key={sp} value={sp}>{sp}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'categoryLabel')}</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FishCategory)}
                className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-sm"
              >
                {(['pelagic', 'reef', 'crustacean', 'shellfish', 'dried'] as FishCategory[]).map((c) => (
                  <option key={c} value={c}>{categoryLabel(lang, c)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'quantityKgLabel')}</label>
              <input
                type="number"
                min={1}
                required
                value={quantityKg}
                onChange={(e) => setQuantityKg(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'currencyLabel')}</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-sm font-semibold"
              >
                <option value="USD">USD</option>
                <option value="SOS">SOS</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#073B5C]">
                {t(lang, 'preferredPriceMin')} ({currency})
              </label>
              <input
                type="number"
                min={0.5}
                step={currency === 'SOS' ? '500' : '0.1'}
                required
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#073B5C]">
                {t(lang, 'preferredPriceMax')} ({currency})
              </label>
              <input
                type="number"
                min={0.5}
                step={currency === 'SOS' ? '500' : '0.1'}
                required
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'locationLabel')}</label>
              <select
                value={preferredLocation}
                onChange={(e) => setPreferredLocation(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-sm"
              >
                {SOMALI_PORTS.map((port) => (
                  <option key={port} value={port}>{port}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'deliveryMethod')}</label>
              <select
                value={deliveryOption}
                onChange={(e) => setDeliveryOption(e.target.value as DeliveryOption)}
                className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-sm"
              >
                {(['pickup', 'local_delivery', 'cold_chain'] as DeliveryOption[]).map((opt) => (
                  <option key={opt} value={opt}>{deliveryLabel(lang, opt)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#073B5C]">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Size grading, morning delivery window..."
                className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] px-3 text-sm"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-rose-700">{error}</p>}
          <div className="flex items-center gap-3">
            <button type="submit" className="min-h-[44px] rounded-xl bg-[#073B5C] px-5 text-sm font-semibold text-white cursor-pointer">
              {t(lang, 'submit')}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="min-h-[44px] px-4 text-sm font-semibold text-[#4A6577] cursor-pointer">
              {t(lang, 'cancel')}
            </button>
          </div>
        </form>
      )}

      {visibleRequests.length === 0 ? (
        <EmptyState icon={<ClipboardList className="h-6 w-6" />} title={t(lang, 'noRequestsYet')} />
      ) : (
        <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
          {visibleRequests.map((req) => {
            const buyer = db.users.find((u) => u.id === req.buyerId);
            const isMine = req.buyerId === currentUser.id;
            return (
              <div key={req.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-[#073B5C]">{req.species}</h3>
                    <span className={`text-xs font-semibold ${requestStatusTone(req.status)}`}>
                      {requestStatusLabel(lang, req.status)}
                    </span>
                    {req.isDemo && <span className="text-xs text-[#4A6577]">· {t(lang, 'demoDataLabel')}</span>}
                  </div>
                  <p className="mt-1 text-xs text-[#4A6577]">
                    <span className="font-mono tabular-nums">{req.quantityKg} kg</span> ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatMoney(req.minPrice, req.currency)}–{formatMoney(req.maxPrice, req.currency)}/kg
                    </span>{' '}
                    · {req.preferredLocation} · {deliveryLabel(lang, req.deliveryOption)}
                  </p>
                  <p className="mt-1 text-xs text-[#4A6577]">
                    {buyer?.businessName ?? 'Buyer'} {req.notes ? `— ${req.notes}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate('ai_matching')}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#F4F8FA] border border-[#DCE6EC] px-3 text-xs font-semibold text-[#073B5C] hover:border-[#087EAA] cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#20B8B0]" />
                    {t(lang, 'navMatch')}
                  </button>
                  {isMine && req.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => updateRequestStatus(req.id, 'closed')}
                      className="min-h-[38px] rounded-lg border border-[#DCE6EC] px-3 text-xs font-semibold text-[#4A6577] cursor-pointer"
                    >
                      {t(lang, 'close')}
                    </button>
                  )}
                  {(isMine || currentUser.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => deleteRequest(req.id)}
                      className="inline-flex min-h-[38px] items-center rounded-lg border border-rose-200 px-2.5 text-rose-700 cursor-pointer"
                      aria-label={t(lang, 'delete')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const OrdersScreen: React.FC = () => {
  const { db, currentUser, lang, transitionOrderStatus, openConversationWithUser, navigate } = useApp();
  const [filterStatus, setFilterStatus] = useState<OrderStatus | 'all'>('all');

  if (!currentUser) return null;

  const baseOrders =
    currentUser.role === 'admin'
      ? db.orders
      : db.orders.filter((o) => o.buyerId === currentUser.id || o.sellerId === currentUser.id);

  const visible =
    filterStatus === 'all' ? baseOrders : baseOrders.filter((o) => o.status === filterStatus);

  const statuses: Array<OrderStatus | 'all'> = [
    'all',
    'pending',
    'accepted',
    'awaiting_payment',
    'payment_submitted',
    'payment_verified',
    'processing',
    'ready_for_delivery',
    'completed',
    'rejected',
    'cancelled',
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#073B5C]">{t(lang, 'navOrders')}</h1>
        <p className="mt-1 text-xs text-[#4A6577]">{t(lang, 'verificationMethodManual')}</p>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {statuses.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilterStatus(st)}
            className={`min-h-[38px] rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              filterStatus === st
                ? 'border-[#073B5C] bg-[#073B5C] text-white'
                : 'border-[#DCE6EC] bg-white text-[#4A6577] hover:text-[#073B5C]'
            }`}
          >
            {st === 'all' ? t(lang, 'cat_all') : orderStatusLabel(lang, st)}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={<Package className="h-6 w-6" />} title={t(lang, 'noOrdersYet')} />
      ) : (
        <div className="space-y-4">
          {visible.map((order) => {
            const isSeller = order.sellerId === currentUser.id;
            const isBuyer = order.buyerId === currentUser.id;
            const isAdmin = currentUser.role === 'admin';
            const isPaymentVerified = order.paymentStatus === 'verified';
            const counterpartyId = isSeller ? order.buyerId : order.sellerId;
            const counterparty = db.users.find((u) => u.id === counterpartyId);

            return (
              <article key={order.id} className="overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
                <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex gap-4 min-w-0">
                    <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F4F8FA]">
                      <FishImage src={order.imageSnapshot} alt={order.speciesSnapshot} className="h-full w-full" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A6577]">
                        <span className="font-mono font-semibold text-[#073B5C]">{order.orderRef}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${orderStatusTone(order.status)}`}>
                          {orderStatusLabel(lang, order.status)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${paymentStatusTone(order.paymentStatus)}`}>
                          {paymentStatusLabel(lang, order.paymentStatus)}
                        </span>
                      </div>
                      <h2 className="font-bold text-[#073B5C]">{order.speciesSnapshot}</h2>
                      <p className="text-xs text-[#4A6577]">
                        {counterparty?.businessName ?? 'Trading Partner'} · {order.locationSnapshot} ·{' '}
                        {deliveryLabel(lang, order.deliveryOption)}
                      </p>
                      <p className="font-mono text-xs text-[#4A6577] tabular-nums">
                        {order.quantityKg} kg × {formatMoney(order.unitPrice, order.currency)} ={' '}
                        {formatMoney(order.subtotal, order.currency)} + {t(lang, 'deliveryFeeLabel')}{' '}
                        {formatMoney(order.deliveryFee, order.currency)} ={' '}
                        <strong className="text-[#073B5C]">
                          {formatMoney(order.totalPayable, order.currency)}
                        </strong>
                      </p>
                      {order.deliveryNote && <p className="text-xs text-[#4A6577]">{order.deliveryNote}</p>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* EVC Plus buyer actions */}
                    {(isBuyer || isAdmin) &&
                      (order.paymentStatus === 'unpaid' || order.paymentStatus === 'rejected') &&
                      order.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => navigate('evc_instructions', order.id)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#073B5C] px-4 text-xs font-semibold text-white cursor-pointer"
                        >
                          <CreditCard className="h-3.5 w-3.5 text-[#20B8B0]" />
                          {t(lang, 'evcPayNowBtn')}
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => navigate('payment_status', order.id)}
                      className="min-h-[40px] rounded-xl border border-[#DCE6EC] px-3.5 text-xs font-semibold text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
                    >
                      {t(lang, 'viewPaymentBtn')}
                    </button>

                    {/* Payment-gated fulfillment buttons */}
                    {isSeller && order.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => transitionOrderStatus(order.id, 'accepted', 'Order accepted.')}
                          className="min-h-[40px] rounded-xl bg-[#087EAA] px-4 text-xs font-semibold text-white cursor-pointer"
                        >
                          {t(lang, 'accept')}
                        </button>
                        <button
                          type="button"
                          onClick={() => transitionOrderStatus(order.id, 'rejected', 'Order declined.')}
                          className="min-h-[40px] rounded-xl border border-rose-200 px-4 text-xs font-semibold text-rose-700 cursor-pointer"
                        >
                          {t(lang, 'reject')}
                        </button>
                      </>
                    )}

                    {(isSeller || isAdmin) &&
                      ['accepted', 'payment_verified', 'payment_submitted', 'awaiting_payment'].includes(
                        order.status
                      ) && (
                        <button
                          type="button"
                          disabled={!isPaymentVerified}
                          title={!isPaymentVerified ? t(lang, 'paymentGateWarning') : undefined}
                          onClick={() => transitionOrderStatus(order.id, 'processing', 'Preparing and icing order.')}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#087EAA] px-4 text-xs font-semibold text-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {!isPaymentVerified && <Lock className="h-3.5 w-3.5" />}
                          {orderStatusLabel(lang, 'processing')}
                        </button>
                      )}

                    {(isSeller || isAdmin) && order.status === 'processing' && isPaymentVerified && (
                      <button
                        type="button"
                        onClick={() =>
                          transitionOrderStatus(order.id, 'ready_for_delivery', 'Packed and ready for dispatch.')
                        }
                        className="min-h-[40px] rounded-xl bg-[#087EAA] px-4 text-xs font-semibold text-white cursor-pointer"
                      >
                        {orderStatusLabel(lang, 'ready_for_delivery')}
                      </button>
                    )}

                    {(isSeller || isBuyer || isAdmin) &&
                      order.status === 'ready_for_delivery' &&
                      isPaymentVerified && (
                        <button
                          type="button"
                          onClick={() => transitionOrderStatus(order.id, 'completed', 'Delivery confirmed.')}
                          className="min-h-[40px] rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white cursor-pointer"
                        >
                          {orderStatusLabel(lang, 'completed')}
                        </button>
                      )}

                    {(isBuyer || isSeller || isAdmin) &&
                      ['pending', 'accepted', 'awaiting_payment'].includes(order.status) && (
                        <button
                          type="button"
                          onClick={() => transitionOrderStatus(order.id, 'cancelled', 'Order cancelled.')}
                          className="min-h-[40px] rounded-xl border border-[#DCE6EC] px-3.5 text-xs font-semibold text-[#4A6577] hover:text-rose-700 cursor-pointer"
                        >
                          {t(lang, 'cancel')}
                        </button>
                      )}

                    {counterparty && (
                      <button
                        type="button"
                        onClick={async () => {
                          const cid = await openConversationWithUser(
                            counterparty.id,
                            `${order.speciesSnapshot} — ${order.orderRef}`,
                            order.listingId,
                            order.id
                          );
                          if (cid) navigate('messages', cid);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DCE6EC] px-3.5 text-xs font-semibold text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[#087EAA]" />
                        {lang === 'so' ? 'Fariin' : 'Chat'}
                      </button>
                    )}
                  </div>
                </div>

                {!isPaymentVerified &&
                  ['awaiting_payment', 'payment_submitted', 'accepted'].includes(order.status) && (
                    <div className="border-t border-amber-200 bg-amber-50 px-5 py-2.5 flex items-center gap-2 text-xs text-amber-950">
                      <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span>{t(lang, 'paymentGateWarning')}</span>
                    </div>
                  )}

                <div className="border-t border-[#DCE6EC] bg-[#F4F8FA] px-5 py-3">
                  <p className="mb-2 text-[11px] font-semibold text-[#4A6577]">{t(lang, 'orderHistory')}</p>
                  <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs">
                    {order.history.map((ev, idx) => (
                      <div key={idx} className="text-[#073B5C]">
                        <span className="font-semibold">{orderStatusLabel(lang, ev.status)}</span>{' '}
                        <span className="text-[#4A6577]">
                          · {formatShortDate(ev.timestamp)} ({ev.actorName})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
