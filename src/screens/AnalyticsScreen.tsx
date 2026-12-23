import React, { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { categoryLabel, isBuyerRole, isSellerRole, t } from '../i18n/translations';
import type { AIMarketSummaryResponse, FishCategory } from '../types';
import { convertCurrency, formatMoney } from '../utils/pricing';

export const AnalyticsScreen: React.FC = () => {
  const { db, currentUser, lang } = useApp();
  const [aiSummary, setAiSummary] = useState<AIMarketSummaryResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const sosRate = db.businessPaymentSettings.sosPerUsdRate;

  const stats = useMemo(() => {
    const activeListings = db.listings.filter((l) => l.status === 'available' || l.status === 'low_stock');
    const availableQtyKg = activeListings.reduce((sum, l) => sum + l.quantityKg, 0);
    const activeBuyers = db.users.filter((u) => isBuyerRole(u.role) && u.accountStatus !== 'suspended').length;
    const activeSellers = db.users.filter((u) => isSellerRole(u.role) && u.accountStatus !== 'suspended').length;

    const totalOrders = db.orders.length;
    const verifiedOrders = db.orders.filter((o) => o.paymentStatus === 'verified');
    const totalVerifiedSalesUsd = verifiedOrders.reduce(
      (sum, o) => sum + convertCurrency(o.totalPayable, o.currency, 'USD', sosRate),
      0
    );

    const verifiedPayments = db.payments.filter((p) => p.status === 'verified').length;
    const pendingPayments = db.payments.filter(
      (p) => p.status === 'payment_submitted' || p.status === 'under_verification'
    ).length;
    const rejectedPayments = db.payments.filter((p) => p.status === 'rejected').length;

    const bySpecies = new Map<string, { kg: number; revenueUsd: number; orders: number }>();
    for (const o of verifiedOrders) {
      const prev = bySpecies.get(o.speciesSnapshot) ?? { kg: 0, revenueUsd: 0, orders: 0 };
      prev.kg += o.quantityKg;
      prev.revenueUsd += convertCurrency(o.totalPayable, o.currency, 'USD', sosRate);
      prev.orders += 1;
      bySpecies.set(o.speciesSnapshot, prev);
    }

    const byCategory = new Map<FishCategory, { count: number; kg: number; avgPriceUsd: number; totalPriceUsd: number }>();
    for (const l of activeListings) {
      const prev = byCategory.get(l.category) ?? { count: 0, kg: 0, avgPriceUsd: 0, totalPriceUsd: 0 };
      prev.count += 1;
      prev.kg += l.quantityKg;
      prev.totalPriceUsd += convertCurrency(l.pricePerKg, l.currency, 'USD', sosRate);
      prev.avgPriceUsd = prev.totalPriceUsd / prev.count;
      byCategory.set(l.category, prev);
    }

    return {
      totalListings: db.listings.length,
      availableQtyKg,
      activeBuyers,
      activeSellers,
      totalOrders,
      totalVerifiedSalesUsd,
      verifiedPayments,
      pendingPayments,
      rejectedPayments,
      hasDemoData: db.listings.some((l) => l.isDemo) || db.orders.some((o) => o.isDemo),
      bestSellingSpecies: Array.from(bySpecies.entries()).sort((a, b) => b[1].revenueUsd - a[1].revenueUsd),
      categories: Array.from(byCategory.entries()).sort((a, b) => b[1].kg - a[1].kg),
    };
  }, [db, sosRate]);

  const maxSpeciesRev = Math.max(1, ...stats.bestSellingSpecies.map(([, v]) => v.revenueUsd));
  const maxCatKg = Math.max(1, ...stats.categories.map(([, v]) => v.kg));

  const handleAiSummary = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/market-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: lang,
          role: currentUser?.role ?? 'buyer',
          snapshot: {
            totalListings: stats.totalListings,
            availableQtyKg: stats.availableQtyKg,
            activeBuyers: stats.activeBuyers,
            activeSellers: stats.activeSellers,
            totalOrders: stats.totalOrders,
            verifiedPayments: stats.verifiedPayments,
            pendingPayments: stats.pendingPayments,
            rejectedPayments: stats.rejectedPayments,
            completedSalesUsd: Number(stats.totalVerifiedSalesUsd.toFixed(2)),
            includesDemoRecords: stats.hasDemoData,
            categoryBreakdown: stats.categories.map(([cat, v]) => ({
              category: cat,
              listings: v.count,
              availableKg: v.kg,
              avgUsdPerKg: Number(v.avgPriceUsd.toFixed(2)),
            })),
            bestSellingSpecies: stats.bestSellingSpecies.map(([sp, v]) => ({
              species: sp,
              kg: v.kg,
              revenueUsd: Number(v.revenueUsd.toFixed(2)),
            })),
          },
        }),
      });
      const json = (await res.json()) as { data?: AIMarketSummaryResponse; error?: string };
      if (!res.ok || !json.data) {
        setAiError(json.error ?? 'Failed to generate AI market summary.');
        return;
      }
      setAiSummary(json.data);
    } catch {
      setAiError('Could not connect to AI service. Numeric records above are verified.');
    } finally {
      setAiLoading(false);
    }
  };

  const kpis = [
    { label: t(lang, 'totalSalesKpi'), value: formatMoney(stats.totalVerifiedSalesUsd, 'USD') },
    { label: t(lang, 'totalOrdersKpi'), value: stats.totalOrders },
    { label: t(lang, 'verifiedPaymentsKpi'), value: stats.verifiedPayments },
    { label: t(lang, 'pendingPaymentsKpi'), value: stats.pendingPayments },
    { label: t(lang, 'rejectedPaymentsKpi'), value: stats.rejectedPayments },
    { label: t(lang, 'activeSellersKpi'), value: stats.activeSellers },
    { label: t(lang, 'activeBuyersKpi'), value: stats.activeBuyers },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#087EAA]">
            {t(lang, 'verifiedDataLabel')} {stats.hasDemoData ? `· ${t(lang, 'demoDataLabel')}` : ''}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#073B5C] lg:text-3xl">{t(lang, 'analyticsTitle')}</h1>
          <p className="mt-1 text-sm text-[#4A6577]">{t(lang, 'analyticsSub')}</p>
        </div>

        <button
          type="button"
          onClick={() => void handleAiSummary()}
          disabled={aiLoading}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#073B5C] px-5 text-sm font-semibold text-white hover:bg-[#052A42] disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          <Sparkles className="h-4 w-4 text-[#20B8B0]" />
          <span>{aiLoading ? t(lang, 'generatingAi') : t(lang, 'aiSummaryBtn')}</span>
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl border border-[#DCE6EC] bg-white p-5">
            <p className="text-xs font-medium text-[#4A6577]">{k.label}</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#073B5C] tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      {aiError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {aiError}
        </div>
      )}

      {aiSummary && (
        <div className="rounded-2xl border border-[#20B8B0]/50 bg-white p-6 space-y-4">
          <div>
            <p className="text-xs font-semibold text-[#087EAA]">{t(lang, 'aiGeneratedLabel')} · Gemini</p>
            <h2 className="mt-1 text-lg font-bold text-[#073B5C]">{aiSummary.headline}</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2 text-sm text-[#073B5C]">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#4A6577]">
                {lang === 'so' ? 'Falanqayn' : 'Observations'}
              </p>
              <ul className="space-y-1.5 list-disc pl-4">
                {aiSummary.observations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#4A6577]">
                {lang === 'so' ? 'Talooyin' : 'Suggested Actions'}
              </p>
              <ul className="space-y-1.5 list-disc pl-4">
                {aiSummary.recommendations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="border-t border-[#DCE6EC] pt-3 text-xs text-[#4A6577]">{aiSummary.dataNote}</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#DCE6EC] bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#073B5C]">{t(lang, 'bestSellingFishTitle')}</h2>
          {stats.bestSellingSpecies.length === 0 ? (
            <p className="text-sm text-[#4A6577]">
              {lang === 'so' ? 'Weli ma jiraan iib la xaqiijiyay.' : 'No verified sales recorded yet.'}
            </p>
          ) : (
            <div className="space-y-3.5">
              {stats.bestSellingSpecies.map(([sp, v]) => (
                <div key={sp}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#073B5C]">{sp}</span>
                    <span className="font-mono text-[#4A6577] tabular-nums">
                      {v.kg} kg · {formatMoney(v.revenueUsd, 'USD')}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F4F8FA]">
                    <div
                      className="h-full rounded-full bg-[#20B8B0]"
                      style={{ width: `${Math.round((v.revenueUsd / maxSpeciesRev) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#DCE6EC] bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#073B5C]">
            {lang === 'so' ? 'Kaydka Nooca Kalluunka' : 'Available Stock by Category'}
          </h2>
          <div className="space-y-3.5">
            {stats.categories.map(([cat, v]) => (
              <div key={cat}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#073B5C]">{categoryLabel(lang, cat)}</span>
                  <span className="font-mono text-[#4A6577] tabular-nums">
                    {v.kg} kg · avg {formatMoney(v.avgPriceUsd, 'USD')}/kg
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F4F8FA]">
                  <div
                    className="h-full rounded-full bg-[#087EAA]"
                    style={{ width: `${Math.round((v.kg / maxCatKg) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
