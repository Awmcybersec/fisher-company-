import React, { useMemo, useState } from 'react';
import { Fish, PlusCircle, RotateCcw, Search, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { categoryLabel, FISH_SPECIES_OPTIONS, isSellerRole, SOMALI_PORTS, t } from '../i18n/translations';
import type { AISmartSearchResponse, CurrencyCode, FishCategory, MarketplaceFilter } from '../types';
import { EmptyState } from '../components/common/CommonUI';
import { ListingCard } from './HomeScreen';
import { convertCurrency } from '../utils/pricing';

export const MarketplaceScreen: React.FC<{
  initialFilter: MarketplaceFilter;
  onResetInitialFilter: () => void;
}> = ({ initialFilter, onResetInitialFilter }) => {
  const { db, currentUser, lang, navigate } = useApp();
  const [filter, setFilter] = useState<MarketplaceFilter>(initialFilter);
  const [smartLoading, setSmartLoading] = useState(false);
  const [smartNote, setSmartNote] = useState<string | null>(null);
  const [smartError, setSmartError] = useState<string | null>(null);

  const canSell = currentUser ? isSellerRole(currentUser.role) || currentUser.role === 'admin' : false;
  const sosRate = db.businessPaymentSettings.sosPerUsdRate;

  const handleSmartSearch = async () => {
    if (!filter.keyword.trim()) return;
    setSmartLoading(true);
    setSmartError(null);
    setSmartNote(null);
    try {
      const res = await fetch('/api/ai/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: filter.keyword,
          language: lang,
          availableSpecies: [...FISH_SPECIES_OPTIONS],
          availableLocations: [...SOMALI_PORTS],
        }),
      });
      const json = (await res.json()) as { data?: AISmartSearchResponse; error?: string };
      if (!res.ok || !json.data) {
        setSmartError(json.error ?? 'Smart search unavailable.');
        return;
      }
      const d = json.data;
      setFilter((prev) => ({
        ...prev,
        keyword: d.keyword ?? prev.keyword,
        category:
          ['pelagic', 'reef', 'shellfish', 'crustacean', 'dried'].includes(d.category)
            ? (d.category as FishCategory)
            : 'all',
        location: SOMALI_PORTS.includes(d.location as (typeof SOMALI_PORTS)[number]) ? d.location : '',
        maxPrice: d.maxPriceUsd && d.maxPriceUsd > 0 ? String(d.maxPriceUsd) : prev.maxPrice,
        minQty: d.minQtyKg && d.minQtyKg > 0 ? String(d.minQtyKg) : prev.minQty,
      }));
      setSmartNote(d.interpretation);
    } catch {
      setSmartError('Could not reach the AI search endpoint. Standard filters still work.');
    } finally {
      setSmartLoading(false);
    }
  };

  const results = useMemo(() => {
    const kw = filter.keyword.trim().toLowerCase();
    const maxP = Number(filter.maxPrice);
    const minQ = Number(filter.minQty);

    return db.listings.filter((l) => {
      if (filter.onlyAvailable && l.status !== 'available' && l.status !== 'low_stock') return false;
      if (currentUser?.role !== 'admin' && l.status === 'flagged') return false;
      if (filter.category !== 'all' && l.category !== filter.category) return false;
      if (filter.currency !== 'all' && l.currency !== filter.currency) return false;
      if (filter.location && l.location !== filter.location) return false;
      if (filter.maxPrice && !Number.isNaN(maxP) && maxP > 0) {
        const cmpCurrency: CurrencyCode = filter.currency === 'all' ? 'USD' : filter.currency;
        const unitInCmp = convertCurrency(l.pricePerKg, l.currency, cmpCurrency, sosRate);
        if (unitInCmp > maxP) return false;
      }
      if (filter.minQty && !Number.isNaN(minQ) && l.quantityKg < minQ) return false;
      if (kw) {
        const sellerName = db.users.find((u) => u.id === l.sellerId)?.businessName ?? '';
        const hay = `${l.title} ${l.species} ${l.location} ${l.description} ${sellerName}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [db.listings, db.users, filter, currentUser?.role, sosRate]);

  const resetAll = () => {
    setFilter({
      keyword: '',
      category: 'all',
      location: '',
      currency: 'all',
      maxPrice: '',
      minQty: '',
      onlyAvailable: true,
    });
    setSmartNote(null);
    setSmartError(null);
    onResetInitialFilter();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#073B5C] lg:text-3xl">{t(lang, 'navMarket')}</h1>
          <p className="mt-1 text-sm text-[#4A6577]">
            <span className="font-mono tabular-nums">{results.length}</span>{' '}
            {lang === 'so' ? 'xayeysiis oo la helay' : 'listings matching filters'} · USD / SOS
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">1 USD = {sosRate.toLocaleString()} SOS</span>
          </p>
        </div>
        {canSell && (
          <button
            type="button"
            onClick={() => navigate('add_listing')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#087EAA] px-4 text-sm font-semibold text-white hover:bg-[#066387] whitespace-nowrap cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            {t(lang, 'navAddListing')}
          </button>
        )}
      </div>

      {/* Search & Filters Panel */}
      <div className="rounded-2xl border border-[#DCE6EC] bg-white p-4 lg:p-5 space-y-4">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A6577]" />
            <input
              type="text"
              value={filter.keyword}
              onChange={(e) => setFilter((f) => ({ ...f, keyword: e.target.value }))}
              placeholder={t(lang, 'homeSearchPlaceholder')}
              className="w-full min-h-[46px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] pl-10 pr-4 text-sm focus:border-[#087EAA] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleSmartSearch()}
            disabled={smartLoading || !filter.keyword.trim()}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#073B5C] px-4 text-sm font-semibold text-white hover:bg-[#052A42] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-[#20B8B0]" />
            <span>{smartLoading ? '...' : t(lang, 'smartSearchBtn')}</span>
          </button>
        </div>

        {smartNote && (
          <p className="rounded-xl border border-[#20B8B0]/40 bg-[#20B8B0]/10 px-3.5 py-2 text-xs text-[#073B5C]">
            <strong>{t(lang, 'aiGeneratedLabel')}:</strong> {smartNote}
          </p>
        )}
        {smartError && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
            {smartError}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <select
            value={filter.category}
            onChange={(e) => setFilter((f) => ({ ...f, category: e.target.value as FishCategory | 'all' }))}
            className="min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-sm"
            aria-label={t(lang, 'categoryLabel')}
          >
            {(['all', 'pelagic', 'reef', 'crustacean', 'shellfish', 'dried'] as Array<FishCategory | 'all'>).map((c) => (
              <option key={c} value={c}>
                {categoryLabel(lang, c)}
              </option>
            ))}
          </select>

          <select
            value={filter.location}
            onChange={(e) => setFilter((f) => ({ ...f, location: e.target.value }))}
            className="min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-sm"
            aria-label={t(lang, 'locationLabel')}
          >
            <option value="">{t(lang, 'allLocations')}</option>
            {SOMALI_PORTS.map((port) => (
              <option key={port} value={port}>
                {port}
              </option>
            ))}
          </select>

          <select
            value={filter.currency}
            onChange={(e) => setFilter((f) => ({ ...f, currency: e.target.value as CurrencyCode | 'all' }))}
            className="min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-sm"
            aria-label={t(lang, 'currencyLabel')}
          >
            <option value="all">{t(lang, 'allCurrencies')}</option>
            <option value="USD">USD</option>
            <option value="SOS">SOS</option>
          </select>

          <input
            type="number"
            min={0}
            step="0.5"
            value={filter.maxPrice}
            onChange={(e) => setFilter((f) => ({ ...f, maxPrice: e.target.value }))}
            placeholder={`${t(lang, 'priceMaxLabel')} (${filter.currency === 'all' ? 'USD' : filter.currency})`}
            className="min-h-[42px] rounded-xl border border-[#DCE6EC] px-3 text-sm tabular-nums"
          />

          <input
            type="number"
            min={0}
            value={filter.minQty}
            onChange={(e) => setFilter((f) => ({ ...f, minQty: e.target.value }))}
            placeholder={t(lang, 'minQtyLabel')}
            className="min-h-[42px] rounded-xl border border-[#DCE6EC] px-3 text-sm tabular-nums"
          />

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-[#073B5C] cursor-pointer">
              <input
                type="checkbox"
                checked={filter.onlyAvailable}
                onChange={(e) => setFilter((f) => ({ ...f, onlyAvailable: e.target.checked }))}
                className="h-4 w-4 accent-[#087EAA]"
              />
              <span className="truncate">{t(lang, 'onlyAvailable')}</span>
            </label>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#4A6577] hover:bg-[#F4F8FA] hover:text-[#073B5C] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t(lang, 'reset')}
            </button>
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {results.length === 0 ? (
        <EmptyState
          icon={<Fish className="h-6 w-6" />}
          title={t(lang, 'noListingsFound')}
          action={
            <button
              type="button"
              onClick={resetAll}
              className="min-h-[42px] rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white cursor-pointer"
            >
              {t(lang, 'reset')}
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((listing) => (
            <ListingCard key={listing.id} listing={listing} onOpen={(id) => navigate('product_detail', id)} />
          ))}
        </div>
      )}
    </div>
  );
};
