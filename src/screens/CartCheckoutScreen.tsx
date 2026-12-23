import React, { useMemo, useState } from 'react';
import { ArrowRight, CreditCard, ShieldCheck, ShoppingCart, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { deliveryLabel, t } from '../i18n/translations';
import type { CurrencyCode, DeliveryOption } from '../types';
import { EmptyState, FishImage } from '../components/common/CommonUI';
import { calculateOrderPricing, formatMoney } from '../utils/pricing';

export const CartScreen: React.FC = () => {
  const { db, lang, navigate, updateCartItem, removeFromCart } = useApp();

  const items = useMemo(
    () =>
      db.cart
        .map((ci) => {
          const listing = db.listings.find((l) => l.id === ci.listingId);
          if (!listing) return null;
          const pricing = calculateOrderPricing(listing, ci.quantityKg, ci.deliveryOption);
          return { ci, listing, pricing };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [db.cart, db.listings]
  );

  const totalsByCurrency = useMemo(() => {
    const totals: Record<CurrencyCode, { subtotal: number; delivery: number; payable: number }> = {
      USD: { subtotal: 0, delivery: 0, payable: 0 },
      SOS: { subtotal: 0, delivery: 0, payable: 0 },
    };
    for (const row of items) {
      totals[row.pricing.currency].subtotal += row.pricing.subtotal;
      totals[row.pricing.currency].delivery += row.pricing.deliveryFee;
      totals[row.pricing.currency].payable += row.pricing.totalPayable;
    }
    return totals;
  }, [items]);

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingCart className="h-6 w-6" />}
        title={t(lang, 'emptyCartTitle')}
        body={t(lang, 'emptyCartBody')}
        action={
          <button
            type="button"
            onClick={() => navigate('marketplace')}
            className="min-h-[44px] rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white cursor-pointer"
          >
            {t(lang, 'browseMarket')}
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#073B5C] lg:text-3xl">{t(lang, 'navCart')}</h1>
        <p className="mt-1 text-sm text-[#4A6577]">
          <span className="font-mono tabular-nums">{items.length}</span>{' '}
          {lang === 'so' ? 'shay ku jira gaariga' : 'item(s) in cart'}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-8">
          {items.map(({ ci, listing, pricing }) => (
            <div
              key={ci.id}
              className="flex flex-col gap-4 rounded-2xl border border-[#DCE6EC] bg-white p-4 sm:flex-row sm:items-start"
            >
              <button
                type="button"
                onClick={() => navigate('product_detail', listing.id)}
                className="h-24 w-full shrink-0 overflow-hidden rounded-xl bg-[#F4F8FA] sm:w-32 cursor-pointer"
              >
                <FishImage src={listing.imageUrl} alt={listing.species} className="h-full w-full" />
              </button>

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-[#073B5C]">{listing.title}</h2>
                    <p className="mt-0.5 text-xs text-[#4A6577]">
                      {listing.location} · {formatMoney(listing.pricePerKg, listing.currency)}/kg · Min{' '}
                      {listing.minOrderQtyKg} kg · Stock {listing.quantityKg} kg
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(ci.id)}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#4A6577] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    aria-label={t(lang, 'delete')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#4A6577]">
                      {t(lang, 'quantityKgLabel')}
                    </label>
                    <input
                      type="number"
                      min={listing.minOrderQtyKg}
                      max={listing.quantityKg}
                      value={ci.quantityKg}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (val >= listing.minOrderQtyKg && val <= listing.quantityKg) {
                          updateCartItem(ci.id, val, ci.deliveryOption);
                        }
                      }}
                      className="w-full min-h-[40px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#4A6577]">
                      {t(lang, 'deliveryMethod')}
                    </label>
                    <select
                      value={ci.deliveryOption}
                      onChange={(e) =>
                        updateCartItem(ci.id, ci.quantityKg, e.target.value as DeliveryOption)
                      }
                      className="w-full min-h-[40px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3 text-sm"
                    >
                      {(['pickup', 'local_delivery', 'cold_chain'] as DeliveryOption[]).map((opt) => (
                        <option key={opt} value={opt}>
                          {deliveryLabel(lang, opt)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE6EC]/70 pt-2.5 text-xs text-[#4A6577]">
                  <span className="tabular-nums">
                    {t(lang, 'subtotalLabel')}: {formatMoney(pricing.subtotal, pricing.currency)} ·{' '}
                    {t(lang, 'deliveryFeeLabel')}: {formatMoney(pricing.deliveryFee, pricing.currency)}
                  </span>
                  <span className="font-mono text-sm font-bold text-[#073B5C] tabular-nums">
                    {formatMoney(pricing.totalPayable, pricing.currency)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="rounded-3xl border border-[#DCE6EC] bg-white p-6 space-y-4 lg:sticky lg:top-20 lg:col-span-4">
          <h2 className="text-lg font-bold text-[#073B5C]">{t(lang, 'totalPayableLabel')}</h2>
          {(['USD', 'SOS'] as CurrencyCode[]).map((cur) => {
            if (totalsByCurrency[cur].payable <= 0) return null;
            return (
              <div key={cur} className="space-y-1.5 rounded-2xl bg-[#F4F8FA] p-4 text-sm">
                <p className="text-xs font-bold text-[#087EAA]">{cur}</p>
                <div className="flex justify-between text-[#4A6577]">
                  <span>{t(lang, 'subtotalLabel')}</span>
                  <span className="font-mono tabular-nums text-[#073B5C]">
                    {formatMoney(totalsByCurrency[cur].subtotal, cur)}
                  </span>
                </div>
                <div className="flex justify-between text-[#4A6577]">
                  <span>{t(lang, 'deliveryFeeLabel')}</span>
                  <span className="font-mono tabular-nums text-[#073B5C]">
                    {formatMoney(totalsByCurrency[cur].delivery, cur)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#DCE6EC] pt-1.5 font-bold text-[#073B5C]">
                  <span>{t(lang, 'totalPayableLabel')}</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(totalsByCurrency[cur].payable, cur)}
                  </span>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => navigate('checkout')}
            className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#073B5C] text-sm font-semibold text-white hover:bg-[#052A42] cursor-pointer"
          >
            <span>{t(lang, 'proceedCheckout')}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <p className="text-[11px] leading-relaxed text-[#4A6577]">
            {t(lang, 'verificationMethodManual')}
          </p>
        </aside>
      </div>
    </div>
  );
};

export const CheckoutScreen: React.FC = () => {
  const { db, lang, navigate, checkoutCart } = useApp();
  const [deliveryNote, setDeliveryNote] = useState('');
  const [error, setError] = useState('');

  const items = useMemo(
    () =>
      db.cart
        .map((ci) => {
          const listing = db.listings.find((l) => l.id === ci.listingId);
          if (!listing) return null;
          return {
            ci,
            listing,
            pricing: calculateOrderPricing(listing, ci.quantityKg, ci.deliveryOption),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [db.cart, db.listings]
  );

  if (items.length === 0) {
    return <CartScreen />;
  }

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await checkoutCart(deliveryNote);
    if (!res.ok) {
      setError(res.error ?? 'Checkout failed.');
      return;
    }
    navigate('evc_instructions', res.firstOrderId ?? null);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#073B5C] lg:text-3xl">Checkout</h1>
        <p className="mt-1 text-sm text-[#4A6577]">
          {lang === 'so'
            ? 'Hubi dalabyadaada ka hor intaadan u gudbin tilmaamaha EVC Plus.'
            : 'Review your order items and delivery instructions before proceeding to EVC Plus.'}
        </p>
      </div>

      <form onSubmit={handleCheckout} className="space-y-5 rounded-3xl border border-[#DCE6EC] bg-white p-6 lg:p-8">
        <div className="divide-y divide-[#DCE6EC]">
          {items.map(({ ci, listing, pricing }) => (
            <div key={ci.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
              <div className="min-w-0">
                <p className="font-semibold text-[#073B5C]">{listing.species}</p>
                <p className="text-xs text-[#4A6577] tabular-nums">
                  {ci.quantityKg} kg × {formatMoney(listing.pricePerKg, listing.currency)} ·{' '}
                  {deliveryLabel(lang, ci.deliveryOption)} ({formatMoney(pricing.deliveryFee, listing.currency)})
                </p>
              </div>
              <p className="font-mono font-bold text-[#073B5C] tabular-nums">
                {formatMoney(pricing.totalPayable, pricing.currency)}
              </p>
            </div>
          ))}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
            {lang === 'so' ? 'Faahfaahinta gaarsiinta / goobta' : 'Delivery address / packing note'}
          </label>
          <textarea
            rows={3}
            value={deliveryNote}
            onChange={(e) => setDeliveryNote(e.target.value)}
            placeholder={
              lang === 'so'
                ? 'Cinwaanka, waqtiga gaarsiinta, ama lambarka xiriirka...'
                : 'Address, preferred delivery time, or contact note...'
            }
            className="w-full rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl border border-[#20B8B0]/40 bg-[#20B8B0]/10 p-4 text-xs leading-relaxed text-[#073B5C]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#087EAA]" />
          <span>{t(lang, 'evcSecurityBanner')}</span>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#073B5C] px-6 text-sm font-semibold text-white hover:bg-[#052A42] cursor-pointer"
          >
            <CreditCard className="h-4 w-4 text-[#20B8B0]" />
            <span>{t(lang, 'placeOrder')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('cart')}
            className="min-h-[48px] rounded-xl border border-[#DCE6EC] px-5 text-sm font-semibold text-[#4A6577] hover:bg-[#F4F8FA] cursor-pointer"
          >
            {t(lang, 'back')}
          </button>
        </div>
      </form>
    </div>
  );
};
