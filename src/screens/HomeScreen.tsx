import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, MapPin, PlusCircle, Search, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  categoryLabel,
  HERO_COAST_IMAGE,
  isSellerRole,
  listingStatusLabel,
  roleLabel,
  t,
} from '../i18n/translations';
import type { FishCategory, FishListing } from '../types';
import { FishImage, listingStatusTone } from '../components/common/CommonUI';
import { convertCurrency, formatMoney } from '../utils/pricing';

export const ListingCard: React.FC<{ listing: FishListing; onOpen: (id: string) => void }> = ({
  listing,
  onOpen,
}) => {
  const { lang, db } = useApp();
  const seller = db.users.find((u) => u.id === listing.sellerId);
  const altCurrency = listing.currency === 'USD' ? 'SOS' : 'USD';
  const altPrice = convertCurrency(
    listing.pricePerKg,
    listing.currency,
    altCurrency,
    db.businessPaymentSettings.sosPerUsdRate
  );

  return (
    <button
      type="button"
      onClick={() => onOpen(listing.id)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white text-left transition-all hover:-translate-y-0.5 hover:border-[#087EAA]/60 hover:shadow-md cursor-pointer"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4F8FA]">
        <FishImage
          src={listing.imageUrl}
          alt={listing.species}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#4A6577]">
          <span>{categoryLabel(lang, listing.category)}</span>
          <span aria-hidden="true">·</span>
          <span>{listing.location}</span>
          {listing.isDemo && (
            <>
              <span aria-hidden="true">·</span>
              <span>{t(lang, 'demoDataLabel')}</span>
            </>
          )}
        </div>
        <h3 className="mt-1.5 line-clamp-2 font-display text-base font-semibold leading-snug text-[#073B5C]">
          {listing.title}
        </h3>
        <p className="mt-1 text-xs text-[#4A6577] truncate">
          {seller ? seller.businessName : listing.species}
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 border-t border-[#DCE6EC]/70 pt-3.5">
          <div>
            <p className="font-mono text-base font-semibold text-[#073B5C] tabular-nums">
              {formatMoney(listing.pricePerKg, listing.currency)}
              <span className="font-sans text-xs font-normal text-[#4A6577]">{t(lang, 'perKg')}</span>
            </p>
            <p className="font-mono text-[11px] text-[#4A6577] tabular-nums">
              ≈ {formatMoney(altPrice, altCurrency)} · {listing.quantityKg} {t(lang, 'kgUnit')}
            </p>
            <p className="mt-0.5 text-[11px] text-[#4A6577] tabular-nums">
              Min {listing.minOrderQtyKg} kg · {t(lang, 'deliveryFeeLabel')}:{' '}
              {formatMoney(listing.deliveryFee, listing.currency)}
            </p>
          </div>
          <span className={`text-xs font-semibold shrink-0 ${listingStatusTone(listing.status)}`}>
            {listingStatusLabel(lang, listing.status)}
          </span>
        </div>
      </div>
    </button>
  );
};

export const HomeScreen: React.FC<{ onQuickSearch: (keyword: string, cat?: FishCategory | 'all') => void }> = ({
  onQuickSearch,
}) => {
  const { db, currentUser, lang, navigate } = useApp();
  const [query, setQuery] = useState('');

  const available = db.listings.filter((l) => l.status === 'available' || l.status === 'low_stock');
  const featured = available.slice(0, 3);
  const recent = [...available].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);
  const suppliers = db.users
    .filter((u) => isSellerRole(u.role) && u.accountStatus !== 'suspended')
    .slice(0, 4);
  const canSell = currentUser ? isSellerRole(currentUser.role) : false;

  const categories: Array<FishCategory | 'all'> = ['all', 'pelagic', 'reef', 'crustacean', 'dried'];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickSearch(query.trim(), 'all');
  };

  return (
    <div className="space-y-9">
      {/* Hero & Primary Search */}
      <section className="overflow-hidden rounded-3xl border border-[#DCE6EC] bg-white lg:grid lg:grid-cols-12 items-stretch">
        <div className="flex flex-col justify-between p-6 lg:col-span-7 lg:p-10">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#087EAA]">
              {t(lang, 'homeHeroEyebrow')}
            </p>
            <h1 className="mt-2.5 text-3xl font-bold leading-tight text-[#073B5C] lg:text-4xl">
              {t(lang, 'homeHeroTitle')}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#4A6577] lg:text-base">
              {t(lang, 'homeHeroSub')}
            </p>

            <form onSubmit={handleSearch} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A6577]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(lang, 'homeSearchPlaceholder')}
                  className="w-full min-h-[48px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] pl-10 pr-4 text-sm text-[#073B5C] focus:border-[#087EAA] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="min-h-[48px] rounded-xl bg-[#073B5C] px-6 text-sm font-semibold text-white hover:bg-[#052A42] whitespace-nowrap cursor-pointer"
              >
                {t(lang, 'search')}
              </button>
            </form>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {canSell ? (
              <button
                type="button"
                onClick={() => navigate('add_listing')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white hover:bg-[#066387] whitespace-nowrap cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" />
                {t(lang, 'postNewCatch')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('marketplace')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white hover:bg-[#066387] whitespace-nowrap cursor-pointer"
              >
                {t(lang, 'browseMarket')}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('ai_matching')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DCE6EC] bg-white px-5 text-sm font-semibold text-[#073B5C] hover:bg-[#F4F8FA] whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[#20B8B0]" />
              {t(lang, 'navMatch')}
            </button>
          </div>
        </div>

        <div className="relative aspect-[16/9] lg:col-span-5 lg:aspect-auto">
          <FishImage src={HERO_COAST_IMAGE} alt="Somali fishing harbor" className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#073B5C]/75 via-[#073B5C]/15 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums">{available.length}</p>
              <p className="text-xs text-white/85">{t(lang, 'ls_available')} · {t(lang, 'demoDataLabel')}</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-2xl font-bold tabular-nums">
                {available.reduce((acc, l) => acc + l.quantityKg, 0).toLocaleString()} {t(lang, 'kgUnit')}
              </p>
              <p className="text-xs text-white/85">{t(lang, 'availableStock')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Strip */}
      <section className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => onQuickSearch('', cat)}
            className="min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-4 text-sm font-medium text-[#073B5C] transition-colors hover:border-[#087EAA] hover:text-[#087EAA] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {categoryLabel(lang, cat)}
          </button>
        ))}
      </section>

      {/* Featured Catch */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 className="text-xl font-bold text-[#073B5C] lg:text-2xl">{t(lang, 'featuredCatch')}</h2>
          <button
            type="button"
            onClick={() => navigate('marketplace')}
            className="text-sm font-semibold text-[#087EAA] hover:underline whitespace-nowrap cursor-pointer"
          >
            {t(lang, 'viewAll')}
          </button>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((listing) => (
            <ListingCard key={listing.id} listing={listing} onOpen={(id) => navigate('product_detail', id)} />
          ))}
        </div>
      </section>

      {/* Recent Listings & Active Suppliers */}
      <section className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <h2 className="mb-4 text-xl font-bold text-[#073B5C]">{t(lang, 'recentListings')}</h2>
          <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
            {recent.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => navigate('product_detail', l.id)}
                className="flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-[#F4F8FA] cursor-pointer"
              >
                <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-[#F4F8FA]">
                  <FishImage src={l.imageUrl} alt={l.species} className="h-full w-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-[#073B5C]">{l.species}</p>
                  <p className="mt-0.5 text-xs text-[#4A6577]">
                    {l.location} · {l.quantityKg} {t(lang, 'kgUnit')} · Min {l.minOrderQtyKg} kg ·{' '}
                    {listingStatusLabel(lang, l.status)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-semibold text-[#073B5C] tabular-nums">
                    {formatMoney(l.pricePerKg, l.currency)}
                  </p>
                  <p className="text-[11px] text-[#4A6577]">{t(lang, 'perKg')}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4">
          <h2 className="mb-4 text-xl font-bold text-[#073B5C]">{t(lang, 'nearbySuppliers')}</h2>
          <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
            {suppliers.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => navigate('supplier_profile', s.id)}
                className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-[#F4F8FA] cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-[#073B5C]">
                    <span className="truncate">{s.businessName}</span>
                    {s.verified && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#20B8B0]" />}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-[#4A6577]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{s.location} · {roleLabel(lang, s.role)}</span>
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#4A6577]" />
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
