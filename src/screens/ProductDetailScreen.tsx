import React, { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Edit3,
  Flag,
  MapPin,
  MessageSquare,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  categoryLabel,
  deliveryLabel,
  listingStatusLabel,
  qualityLabel,
  roleLabel,
  t,
} from '../i18n/translations';
import type { DeliveryOption } from '../types';
import { EmptyState, FishImage, listingStatusTone } from '../components/common/CommonUI';
import { calculateOrderPricing, convertCurrency, formatMoney } from '../utils/pricing';

export const ProductDetailScreen: React.FC = () => {
  const {
    db,
    currentUser,
    selectedId,
    lang,
    navigate,
    addToCart,
    createOrderFromListing,
    openConversationWithUser,
    deleteListing,
    submitReport,
  } = useApp();

  const listing = db.listings.find((l) => l.id === selectedId);
  const seller = listing ? db.users.find((u) => u.id === listing.sellerId) : null;

  const [orderQty, setOrderQty] = useState(listing ? String(listing.minOrderQtyKg) : '10');
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>(listing?.deliveryOption ?? 'local_delivery');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [actionError, setActionError] = useState('');
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState('');

  if (!listing || !seller) {
    return (
      <EmptyState
        icon={<ShoppingCart className="h-6 w-6" />}
        title={t(lang, 'noListingsFound')}
        action={
          <button
            type="button"
            onClick={() => navigate('marketplace')}
            className="min-h-[42px] rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white cursor-pointer"
          >
            {t(lang, 'browseMarket')}
          </button>
        }
      />
    );
  }

  const isOwner = currentUser?.id === listing.sellerId;
  const isAdmin = currentUser?.role === 'admin';
  const qtyNum = Number(orderQty) || 0;
  const breakdown = calculateOrderPricing(listing, qtyNum, deliveryOption);
  const altCurrency = listing.currency === 'USD' ? 'SOS' : 'USD';
  const altTotal = convertCurrency(
    breakdown.totalPayable,
    listing.currency,
    altCurrency,
    db.businessPaymentSettings.sosPerUsdRate
  );
  const unavailable = listing.quantityKg <= 0 || listing.status === 'sold_out' || listing.status === 'paused';

  const handleAddToCart = async () => {
    setActionError('');
    const res = await addToCart(listing.id, qtyNum, deliveryOption);
    if (!res.ok) setActionError(res.error ?? 'Could not add to cart.');
  };

  const handleDirectOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    const res = await createOrderFromListing(listing.id, qtyNum, deliveryOption, deliveryNote);
    if (!res.ok) {
      setActionError(res.error ?? 'Order failed.');
      return;
    }
    navigate('evc_instructions', res.id);
  };

  const handleMessage = async () => {
    const convId = await openConversationWithUser(seller.id, `${listing.species} — ${listing.location}`, listing.id);
    if (convId) navigate('messages', convId);
  };

  const handleReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    submitReport('listing', listing.id, reportReason);
    setShowReportForm(false);
    setReportReason('');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      {/* Gallery & Description */}
      <div className="space-y-6 lg:col-span-7">
        <div className="overflow-hidden rounded-3xl border border-[#DCE6EC] bg-white">
          <div className="aspect-[4/3] w-full bg-[#F4F8FA]">
            <FishImage src={listing.imageUrl} alt={listing.title} className="h-full w-full" />
          </div>
          <div className="p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A6577]">
              <span>{categoryLabel(lang, listing.category)}</span>
              <span aria-hidden="true">·</span>
              <span>{listing.species}</span>
              <span aria-hidden="true">·</span>
              <span>{listing.catchDate}</span>
              {listing.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{t(lang, 'demoDataLabel')}</span>
                </>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-bold text-[#073B5C]">{listing.title}</h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4A6577]">{listing.description}</p>
          </div>
        </div>

        {/* Specifications */}
        <div className="rounded-2xl border border-[#DCE6EC] bg-white p-6">
          <h2 className="text-base font-bold text-[#073B5C]">{t(lang, 'verifiedDataLabel')}</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 text-sm">
            <div className="border-b border-[#DCE6EC]/70 pb-3">
              <dt className="text-xs text-[#4A6577]">{t(lang, 'qualityLabel')}</dt>
              <dd className="mt-1 font-semibold text-[#073B5C]">{qualityLabel(lang, listing.qualityGrade)}</dd>
            </div>
            <div className="border-b border-[#DCE6EC]/70 pb-3">
              <dt className="text-xs text-[#4A6577]">{t(lang, 'deliveryMethod')}</dt>
              <dd className="mt-1 font-semibold text-[#073B5C]">{deliveryLabel(lang, listing.deliveryOption)}</dd>
            </div>
            <div className="border-b border-[#DCE6EC]/70 pb-3">
              <dt className="text-xs text-[#4A6577]">{t(lang, 'minOrderQtyLabel')}</dt>
              <dd className="mt-1 font-mono font-semibold text-[#073B5C] tabular-nums">{listing.minOrderQtyKg} kg</dd>
            </div>
            <div className="border-b border-[#DCE6EC]/70 pb-3">
              <dt className="text-xs text-[#4A6577]">{t(lang, 'deliveryFeeLabel')}</dt>
              <dd className="mt-1 font-mono font-semibold text-[#073B5C] tabular-nums">
                {formatMoney(listing.deliveryFee, listing.currency)}
              </dd>
            </div>
            <div className="border-b border-[#DCE6EC]/70 pb-3">
              <dt className="text-xs text-[#4A6577]">{t(lang, 'catchDateLabel')}</dt>
              <dd className="mt-1 font-mono font-semibold text-[#073B5C] tabular-nums">{listing.catchDate}</dd>
            </div>
            <div className="border-b border-[#DCE6EC]/70 pb-3">
              <dt className="text-xs text-[#4A6577]">{t(lang, 'locationLabel')}</dt>
              <dd className="mt-1 font-semibold text-[#073B5C]">{listing.location}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Purchase Module */}
      <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
        <div className="rounded-3xl border border-[#DCE6EC] bg-white p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-3xl font-bold text-[#073B5C] tabular-nums">
                {formatMoney(listing.pricePerKg, listing.currency)}
                <span className="font-sans text-sm font-normal text-[#4A6577]">{t(lang, 'perKg')}</span>
              </p>
              <p className="mt-1 font-mono text-xs text-[#4A6577] tabular-nums">
                {listing.quantityKg} {t(lang, 'kgUnit')} {t(lang, 'availableStock').toLowerCase()} · Min {listing.minOrderQtyKg} kg
              </p>
            </div>
            <span className={`text-sm font-semibold ${listingStatusTone(listing.status)}`}>
              {listingStatusLabel(lang, listing.status)}
            </span>
          </div>

          {(isOwner || isAdmin) ? (
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => navigate('edit_listing', listing.id)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#073B5C] text-sm font-semibold text-white hover:bg-[#052A42] cursor-pointer"
              >
                <Edit3 className="h-4 w-4" />
                {t(lang, 'editListingTitle')}
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteListing(listing.id);
                  navigate('marketplace');
                }}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-200 text-sm font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                {t(lang, 'delete')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleDirectOrder} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#073B5C]">
                    {t(lang, 'quantityKgLabel')}
                  </label>
                  <input
                    type="number"
                    min={listing.minOrderQtyKg}
                    max={listing.quantityKg}
                    value={orderQty}
                    onChange={(e) => setOrderQty(e.target.value)}
                    required
                    disabled={unavailable}
                    className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#073B5C]">
                    {t(lang, 'deliveryMethod')}
                  </label>
                  <select
                    value={deliveryOption}
                    onChange={(e) => setDeliveryOption(e.target.value as DeliveryOption)}
                    disabled={unavailable}
                    className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3 text-sm"
                  >
                    {(['pickup', 'local_delivery', 'cold_chain'] as DeliveryOption[]).map((opt) => (
                      <option key={opt} value={opt}>
                        {deliveryLabel(lang, opt)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <textarea
                  rows={2}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  disabled={unavailable}
                  placeholder={lang === 'so' ? 'Faahfaahinta gaarsiinta...' : 'Delivery timing or packing note...'}
                  className="w-full rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3 py-2 text-sm"
                />
              </div>

              {/* Dynamic Automatic Pricing Breakdown */}
              <div className="space-y-2 rounded-2xl border border-[#DCE6EC] bg-[#F4F8FA] p-4 text-sm">
                <div className="flex justify-between text-[#4A6577]">
                  <span>
                    {t(lang, 'subtotalLabel')} ({breakdown.quantityKg} kg × {formatMoney(breakdown.unitPrice, breakdown.currency)})
                  </span>
                  <span className="font-mono tabular-nums text-[#073B5C]">
                    {formatMoney(breakdown.subtotal, breakdown.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#4A6577]">
                  <span>{t(lang, 'deliveryFeeLabel')}</span>
                  <span className="font-mono tabular-nums text-[#073B5C]">
                    {formatMoney(breakdown.deliveryFee, breakdown.currency)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#DCE6EC] pt-2 font-bold text-[#073B5C]">
                  <span>{t(lang, 'totalPayableLabel')}</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(breakdown.totalPayable, breakdown.currency)}
                  </span>
                </div>
                <p className="text-right font-mono text-[11px] text-[#4A6577] tabular-nums">
                  ≈ {formatMoney(altTotal, altCurrency)}
                </p>
              </div>

              {actionError && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {actionError}
                </p>
              )}

              <div className="space-y-2.5">
                <button
                  type="submit"
                  disabled={unavailable}
                  className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#073B5C] text-sm font-semibold text-white hover:bg-[#052A42] disabled:opacity-50 cursor-pointer"
                >
                  <CreditCard className="h-4 w-4 text-[#20B8B0]" />
                  {t(lang, 'placeOrder')}
                </button>
                <button
                  type="button"
                  disabled={unavailable}
                  onClick={handleAddToCart}
                  className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#087EAA] text-sm font-semibold text-white hover:bg-[#066387] disabled:opacity-50 cursor-pointer"
                >
                  <ShoppingCart className="h-4 w-4" />
                  {t(lang, 'addToCart')}
                </button>
                <button
                  type="button"
                  onClick={handleMessage}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#DCE6EC] bg-white text-sm font-semibold text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4 text-[#087EAA]" />
                  {t(lang, 'messageSeller')}
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-[#4A6577]">
                {t(lang, 'verificationMethodManual')}
              </p>
            </form>
          )}
        </div>

        {/* Seller Card */}
        <div className="rounded-2xl border border-[#DCE6EC] bg-white p-5">
          <p className="text-xs font-semibold text-[#4A6577]">{t(lang, 'sellerInformation')}</p>
          <div className="mt-2.5 flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-base font-bold text-[#073B5C]">
                <span>{seller.businessName}</span>
                {seller.verified && <CheckCircle2 className="h-4 w-4 text-[#20B8B0]" />}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-[#4A6577]">
                <MapPin className="h-3.5 w-3.5" />
                {seller.location} · {roleLabel(lang, seller.role)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('supplier_profile', seller.id)}
              className="text-xs font-semibold text-[#087EAA] hover:underline whitespace-nowrap cursor-pointer"
            >
              {t(lang, 'viewSellerProfile')}
            </button>
          </div>
          {!isOwner && (
            <div className="mt-4 border-t border-[#DCE6EC] pt-3">
              {!showReportForm ? (
                <button
                  type="button"
                  onClick={() => setShowReportForm(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A6577] hover:text-rose-700 cursor-pointer"
                >
                  <Flag className="h-3.5 w-3.5" />
                  {t(lang, 'reportListing')}
                </button>
              ) : (
                <form onSubmit={handleReport} className="space-y-2">
                  <textarea
                    rows={2}
                    required
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder={lang === 'so' ? 'Sababta warbixinta...' : 'Describe issue for admin review...'}
                    className="w-full rounded-xl border border-[#DCE6EC] px-3 py-2 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      {t(lang, 'submit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowReportForm(false)}
                      className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#4A6577] cursor-pointer"
                    >
                      {t(lang, 'cancel')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
