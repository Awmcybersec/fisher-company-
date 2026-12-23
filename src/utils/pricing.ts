import type { CurrencyCode, DeliveryOption, FishListing } from '../types';

export interface PriceBreakdown {
  quantityKg: number;
  unitPrice: number;
  currency: CurrencyCode;
  subtotal: number;
  deliveryFee: number;
  totalPayable: number;
}

export function calculateDeliveryFee(
  listing: Pick<FishListing, 'deliveryFee'>,
  option: DeliveryOption
): number {
  if (option === 'pickup') return 0;
  return Math.max(0, Number(listing.deliveryFee) || 0);
}

export function calculateOrderPricing(
  listing: Pick<FishListing, 'pricePerKg' | 'currency' | 'deliveryFee'>,
  quantityKg: number,
  deliveryOption: DeliveryOption
): PriceBreakdown {
  const safeQty = Math.max(0, Number(quantityKg) || 0);
  const unitPrice = Math.max(0, Number(listing.pricePerKg) || 0);
  const subtotal = Number((safeQty * unitPrice).toFixed(2));
  const deliveryFee = calculateDeliveryFee(listing, deliveryOption);
  const totalPayable = Number((subtotal + deliveryFee).toFixed(2));

  return {
    quantityKg: safeQty,
    unitPrice,
    currency: listing.currency,
    subtotal,
    deliveryFee,
    totalPayable,
  };
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  sosPerUsdRate: number
): number {
  const safeRate = sosPerUsdRate > 0 ? sosPerUsdRate : 26000;
  if (from === to) return amount;
  if (from === 'USD' && to === 'SOS') return Math.round(amount * safeRate);
  return Number((amount / safeRate).toFixed(2));
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  if (currency === 'SOS') {
    return `${Math.round(amount).toLocaleString('en-US')} SOS`;
  }
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
