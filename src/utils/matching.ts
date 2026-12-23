import type {
  FishListing,
  MatchFactor,
  MatchResult,
  PurchaseRequest,
  UserAccount,
} from '../types';
import { convertCurrency, formatMoney } from './pricing';
import { isSellerRole } from '../i18n/translations';

const PORT_REGION: Record<string, 'south' | 'central' | 'puntland' | 'somaliland'> = {
  Kismayo: 'south',
  Barawe: 'south',
  Marka: 'south',
  Mogadishu: 'south',
  Hobyo: 'central',
  Eyl: 'puntland',
  Bosaso: 'puntland',
  'Las Qoray': 'somaliland',
  Berbera: 'somaliland',
};

function computeLocationScore(a: string, b: string): { score: number; labelEn: string; labelSo: string } {
  if (a.toLowerCase() === b.toLowerCase()) {
    return { score: 15, labelEn: `Same port (${a})`, labelSo: `Isku deked (${a})` };
  }
  const ra = PORT_REGION[a];
  const rb = PORT_REGION[b];
  if (ra && rb && ra === rb) {
    return {
      score: 10,
      labelEn: `Same coastal corridor (${a} → ${b})`,
      labelSo: `Isku aag xeebeed (${a} → ${b})`,
    };
  }
  return {
    score: 4,
    labelEn: `Inter-port shipment (${a} → ${b})`,
    labelSo: `Raridda dekedaha (${a} → ${b})`,
  };
}

function speciesMatch(a: string, b: string): 'exact' | 'partial' | 'none' {
  const sa = a.toLowerCase().trim();
  const sb = b.toLowerCase().trim();
  if (sa === sb) return 'exact';
  const wa = sa.split(/\s+/);
  const wb = sb.split(/\s+/);
  if (
    wa.some((w) => w.length > 3 && sb.includes(w)) ||
    wb.some((w) => w.length > 3 && sa.includes(w))
  ) {
    return 'partial';
  }
  return 'none';
}

export function scoreListingAgainstRequest(
  listing: FishListing,
  request: PurchaseRequest,
  seller: UserAccount,
  sosPerUsdRate: number,
  buyer?: UserAccount
): MatchResult {
  const factors: MatchFactor[] = [];

  // 1. Species (30 pts)
  const sp = speciesMatch(listing.species, request.species);
  const spScore = sp === 'exact' ? 30 : sp === 'partial' ? 20 : listing.category === request.category ? 12 : 0;
  factors.push({
    key: 'species',
    labelEn: 'Species',
    labelSo: 'Nooca',
    score: spScore,
    maxScore: 30,
    summaryEn: sp === 'exact' ? `Exact: ${listing.species}` : sp === 'partial' ? `Related: ${listing.species}` : `Category: ${listing.category}`,
    summarySo: sp === 'exact' ? `Isla nooca: ${listing.species}` : sp === 'partial' ? `Nooc u dhow: ${listing.species}` : `Qeyb: ${listing.category}`,
  });

  // 2. Quantity (20 pts)
  const qtyScore =
    listing.quantityKg >= request.quantityKg && request.quantityKg >= listing.minOrderQtyKg
      ? 20
      : listing.quantityKg >= request.quantityKg * 0.5
      ? 12
      : 4;
  factors.push({
    key: 'quantity',
    labelEn: 'Quantity',
    labelSo: 'Tirada',
    score: qtyScore,
    maxScore: 20,
    summaryEn: `${listing.quantityKg} kg available (min ${listing.minOrderQtyKg} kg) vs ${request.quantityKg} kg`,
    summarySo: `${listing.quantityKg} kg diyaar (min ${listing.minOrderQtyKg} kg) vs ${request.quantityKg} kg`,
  });

  // 3. Price (20 pts) converted cleanly using configured exchange rate
  const listingPriceInReqCurrency = convertCurrency(
    listing.pricePerKg,
    listing.currency,
    request.currency,
    sosPerUsdRate
  );
  let priceScore = 2;
  if (listingPriceInReqCurrency >= request.minPrice && listingPriceInReqCurrency <= request.maxPrice) {
    priceScore = 20;
  } else if (listingPriceInReqCurrency < request.minPrice) {
    priceScore = 18;
  } else if (listingPriceInReqCurrency <= request.maxPrice * 1.15) {
    priceScore = 10;
  }
  factors.push({
    key: 'price',
    labelEn: 'Price',
    labelSo: 'Qiimaha',
    score: priceScore,
    maxScore: 20,
    summaryEn: `${formatMoney(listing.pricePerKg, listing.currency)}/kg vs ${formatMoney(request.minPrice, request.currency)}–${formatMoney(request.maxPrice, request.currency)}`,
    summarySo: `${formatMoney(listing.pricePerKg, listing.currency)}/kg vs ${formatMoney(request.minPrice, request.currency)}–${formatMoney(request.maxPrice, request.currency)}`,
  });

  // 4. Location (15 pts)
  const loc = computeLocationScore(listing.location, request.preferredLocation);
  factors.push({
    key: 'location',
    labelEn: 'Port Proximity',
    labelSo: 'Dhowaansho',
    score: loc.score,
    maxScore: 15,
    summaryEn: loc.labelEn,
    summarySo: loc.labelSo,
  });

  // 5. Availability (10 pts)
  const avScore = listing.status === 'available' ? 10 : listing.status === 'low_stock' ? 6 : 0;
  factors.push({
    key: 'availability',
    labelEn: 'Availability',
    labelSo: 'Helitaanka',
    score: avScore,
    maxScore: 10,
    summaryEn: listing.status === 'available' ? 'Available' : 'Low stock',
    summarySo: listing.status === 'available' ? 'Diyaar' : 'Gabaabsi',
  });

  // 6. Delivery (5 pts)
  const delScore =
    listing.deliveryOption === request.deliveryOption ? 5 : listing.deliveryOption === 'cold_chain' ? 4 : 2;
  factors.push({
    key: 'delivery',
    labelEn: 'Delivery',
    labelSo: 'Gaarsiinta',
    score: delScore,
    maxScore: 5,
    summaryEn: listing.deliveryOption.replace('_', ' '),
    summarySo: listing.deliveryOption.replace('_', ' '),
  });

  return {
    matchId: `${listing.id}__${request.id}`,
    listing,
    request,
    seller,
    buyer,
    score: factors.reduce((s, f) => s + f.score, 0),
    factors,
    verifiedSummaryEn: `${listing.species} · ${listing.quantityKg} kg at ${formatMoney(listing.pricePerKg, listing.currency)}/kg (${listing.location}) vs ${request.quantityKg} kg requested (${formatMoney(request.minPrice, request.currency)}–${formatMoney(request.maxPrice, request.currency)}).`,
    verifiedSummarySo: `${listing.species} · ${listing.quantityKg} kg qiimaha ${formatMoney(listing.pricePerKg, listing.currency)}/kg (${listing.location}) vs ${request.quantityKg} kg la codsaday.`,
  };
}

export function generateMatchesForUser(
  user: UserAccount,
  listings: FishListing[],
  requests: PurchaseRequest[],
  users: UserAccount[],
  sosPerUsdRate: number
): MatchResult[] {
  const userMap = new Map(users.map((u) => [u.id, u]));
  const activeListings = listings.filter((l) => l.status === 'available' || l.status === 'low_stock');
  const openRequests = requests.filter((r) => r.status === 'open' || r.status === 'matched');
  const results: MatchResult[] = [];

  if (user.role === 'buyer' || user.role === 'restaurant_hotel') {
    const myRequests = openRequests.filter((r) => r.buyerId === user.id);
    if (myRequests.length > 0) {
      for (const req of myRequests) {
        for (const listing of activeListings) {
          const seller = userMap.get(listing.sellerId);
          if (!seller) continue;
          const m = scoreListingAgainstRequest(listing, req, seller, sosPerUsdRate, user);
          if (m.score >= 30) results.push(m);
        }
      }
    } else {
      for (const listing of activeListings) {
        const seller = userMap.get(listing.sellerId);
        if (!seller) continue;
        const loc = computeLocationScore(listing.location, user.location);
        const av = listing.status === 'available' ? 10 : 6;
        results.push({
          matchId: `${listing.id}__browse`,
          listing,
          seller,
          buyer: user,
          score: Math.min(100, Math.round(((loc.score + av) / 25) * 85)),
          factors: [
            { key: 'location', labelEn: 'Port Proximity', labelSo: 'Dhowaansho', score: loc.score, maxScore: 15, summaryEn: loc.labelEn, summarySo: loc.labelSo },
            { key: 'availability', labelEn: 'Availability', labelSo: 'Helitaanka', score: av, maxScore: 10, summaryEn: listing.status, summarySo: listing.status },
          ],
          verifiedSummaryEn: `${listing.species} · ${listing.quantityKg} kg at ${formatMoney(listing.pricePerKg, listing.currency)}/kg (${listing.location}).`,
          verifiedSummarySo: `${listing.species} · ${listing.quantityKg} kg qiimaha ${formatMoney(listing.pricePerKg, listing.currency)}/kg (${listing.location}).`,
        });
      }
    }
  } else if (isSellerRole(user.role)) {
    const myListings = activeListings.filter((l) => l.sellerId === user.id);
    for (const listing of myListings) {
      for (const req of openRequests) {
        if (req.buyerId === user.id) continue;
        const buyer = userMap.get(req.buyerId);
        const m = scoreListingAgainstRequest(listing, req, user, sosPerUsdRate, buyer);
        if (m.score >= 30) results.push(m);
      }
    }
    if (results.length === 0 && user.role === 'trader') {
      for (const listing of activeListings.filter((l) => l.sellerId !== user.id)) {
        const seller = userMap.get(listing.sellerId);
        if (!seller) continue;
        const loc = computeLocationScore(listing.location, user.location);
        results.push({
          matchId: `${listing.id}__trader`,
          listing,
          seller,
          buyer: user,
          score: Math.min(90, 45 + loc.score * 2),
          factors: [
            { key: 'location', labelEn: 'Port Proximity', labelSo: 'Dhowaansho', score: loc.score, maxScore: 15, summaryEn: loc.labelEn, summarySo: loc.labelSo },
          ],
          verifiedSummaryEn: `${listing.species} · ${listing.quantityKg} kg at ${formatMoney(listing.pricePerKg, listing.currency)}/kg from ${seller.businessName}.`,
          verifiedSummarySo: `${listing.species} · ${listing.quantityKg} kg qiimaha ${formatMoney(listing.pricePerKg, listing.currency)}/kg (${seller.businessName}).`,
        });
      }
    }
  } else {
    for (const listing of activeListings) {
      const seller = userMap.get(listing.sellerId);
      if (!seller) continue;
      for (const req of openRequests) {
        const buyer = userMap.get(req.buyerId);
        const m = scoreListingAgainstRequest(listing, req, seller, sosPerUsdRate, buyer);
        if (m.score >= 35) results.push(m);
      }
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 12);
}
