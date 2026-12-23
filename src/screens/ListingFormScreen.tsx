import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  categoryLabel,
  deliveryLabel,
  FISH_SPECIES_OPTIONS,
  isSellerRole,
  listingStatusLabel,
  qualityLabel,
  SOMALI_PORTS,
  t,
} from '../i18n/translations';
import type { CurrencyCode, DeliveryOption, FishCategory, ListingStatus, QualityGrade } from '../types';
import { FishImage } from '../components/common/CommonUI';
import { compressImageFile } from '../utils/image';
import { IMG_YELLOWFIN } from '../data/seedData';

export const ListingFormScreen: React.FC = () => {
  const { db, currentUser, selectedId, lang, createListing, updateListing, navigate } = useApp();
  const editing = selectedId ? db.listings.find((l) => l.id === selectedId) : undefined;

  const [title, setTitle] = useState(editing?.title ?? '');
  const [species, setSpecies] = useState<string>(editing?.species ?? FISH_SPECIES_OPTIONS[0]);
  const [category, setCategory] = useState<FishCategory>(editing?.category ?? 'pelagic');
  const [quantityKg, setQuantityKg] = useState(editing ? String(editing.quantityKg) : '100');
  const [minOrderQtyKg, setMinOrderQtyKg] = useState(editing ? String(editing.minOrderQtyKg) : '10');
  const [currency, setCurrency] = useState<CurrencyCode>(editing?.currency ?? 'USD');
  const [pricePerKg, setPricePerKg] = useState(editing ? String(editing.pricePerKg) : '6.00');
  const [deliveryFee, setDeliveryFee] = useState(editing ? String(editing.deliveryFee) : '10');
  const [location, setLocation] = useState(editing?.location ?? currentUser?.location ?? 'Mogadishu');
  const [qualityGrade, setQualityGrade] = useState<QualityGrade>(editing?.qualityGrade ?? 'fresh_daily');
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>(editing?.deliveryOption ?? 'local_delivery');
  const [catchDate, setCatchDate] = useState(editing?.catchDate ?? new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<ListingStatus>(editing?.status ?? 'available');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [imageUrl, setImageUrl] = useState(editing?.imageUrl ?? IMG_YELLOWFIN);
  const [error, setError] = useState('');

  if (!currentUser || (!isSellerRole(currentUser.role) && currentUser.role !== 'admin')) {
    return (
      <div className="rounded-2xl border border-[#DCE6EC] bg-white p-8 text-center">
        <p className="text-sm font-semibold text-[#073B5C]">
          {lang === 'so'
            ? 'Kaliya kalluumeysatada, qeybiyayaasha, ganacsatada, iyo maamulka ayaa soo gelin kara kalluun.'
            : 'Only Fishermen, Suppliers, Traders, or Administrators can publish fish listings.'}
        </p>
      </div>
    );
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const dataUrl = await compressImageFile(file, 800, 0.78);
      setImageUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const payload = {
      title,
      species,
      category,
      description,
      quantityKg: Number(quantityKg),
      minOrderQtyKg: Number(minOrderQtyKg),
      pricePerKg: Number(pricePerKg),
      currency,
      deliveryFee: Number(deliveryFee) || 0,
      location,
      qualityGrade,
      deliveryOption,
      catchDate,
      status,
      imageUrl,
    };

    if (editing) {
      const res = await updateListing(editing.id, payload);
      if (!res.ok) {
        setError(res.error ?? 'Failed to update.');
        return;
      }
      navigate('product_detail', editing.id);
    } else {
      const res = await createListing(payload);
      if (!res.ok) {
        setError(res.error ?? 'Failed to publish.');
        return;
      }
      navigate('product_detail', res.id);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#073B5C]">
          {editing ? t(lang, 'editListingTitle') : t(lang, 'addListingTitle')}
        </h1>
        <p className="mt-1 text-sm text-[#4A6577]">
          {lang === 'so'
            ? 'Geli kaydka kg, ugu yaraan dalab, khidmada gaarsiinta, iyo qiimaha USD ama SOS.'
            : 'Specify available weight in kg, minimum order, delivery fee, and price in USD or SOS.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-[#DCE6EC] bg-white p-6 lg:p-8">
        <div className="grid gap-4 sm:grid-cols-12 items-center">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-[#F4F8FA] sm:col-span-5">
            <FishImage src={imageUrl} alt={species} className="h-full w-full" />
          </div>
          <div className="sm:col-span-7 space-y-2">
            <p className="text-sm font-semibold text-[#073B5C]">{t(lang, 'uploadPhotoLabel')}</p>
            <p className="text-xs text-[#4A6577]">{t(lang, 'uploadPhotoHint')}</p>
            <label className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-4 text-xs font-semibold text-[#073B5C] hover:border-[#087EAA] cursor-pointer">
              <Upload className="h-4 w-4 text-[#087EAA]" />
              <span>{lang === 'so' ? 'Dooro sawir' : 'Choose photo'}</span>
              <input type="file" accept="image/*" onChange={(e) => void handlePhotoUpload(e)} className="sr-only" />
            </label>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
            {t(lang, 'listingTitleLabel')}
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Fresh Whole Yellowfin Tuna — Morning Landing"
            className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'speciesLabel')}
            </label>
            <select
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-sm"
            >
              {FISH_SPECIES_OPTIONS.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'categoryLabel')}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FishCategory)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-sm"
            >
              {(['pelagic', 'reef', 'crustacean', 'shellfish', 'dried'] as FishCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {categoryLabel(lang, cat)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'currencyLabel')}
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-sm font-semibold"
            >
              <option value="USD">USD ($)</option>
              <option value="SOS">SOS (Shilling)</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'pricePerKgLabel')} ({currency})
            </label>
            <input
              type="number"
              min={currency === 'SOS' ? 1000 : 0.5}
              step={currency === 'SOS' ? '500' : '0.1'}
              required
              value={pricePerKg}
              onChange={(e) => setPricePerKg(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'deliveryFeeLabel')} ({currency})
            </label>
            <input
              type="number"
              min={0}
              step={currency === 'SOS' ? '1000' : '0.5'}
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'quantityKgLabel')}
            </label>
            <input
              type="number"
              min={1}
              required
              value={quantityKg}
              onChange={(e) => setQuantityKg(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'minOrderQtyLabel')}
            </label>
            <input
              type="number"
              min={1}
              required
              value={minOrderQtyKg}
              onChange={(e) => setMinOrderQtyKg(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'locationLabel')}
            </label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-sm"
            >
              {SOMALI_PORTS.map((port) => (
                <option key={port} value={port}>
                  {port}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'qualityLabel')}
            </label>
            <select
              value={qualityGrade}
              onChange={(e) => setQualityGrade(e.target.value as QualityGrade)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-sm"
            >
              {(['export_grade', 'fresh_daily', 'standard', 'frozen'] as QualityGrade[]).map((q) => (
                <option key={q} value={q}>
                  {qualityLabel(lang, q)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'deliveryMethod')}
            </label>
            <select
              value={deliveryOption}
              onChange={(e) => setDeliveryOption(e.target.value as DeliveryOption)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-sm"
            >
              {(['pickup', 'local_delivery', 'cold_chain'] as DeliveryOption[]).map((d) => (
                <option key={d} value={d}>
                  {deliveryLabel(lang, d)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'statusLabel')}
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ListingStatus)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-sm"
            >
              {(['available', 'low_stock', 'sold_out', 'paused'] as ListingStatus[]).map((st) => (
                <option key={st} value={st}>
                  {listingStatusLabel(lang, st)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
            {t(lang, 'catchDateLabel')}
          </label>
          <input
            type="date"
            value={catchDate}
            onChange={(e) => setCatchDate(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
            {t(lang, 'descriptionLabel')}
          </label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-[#DCE6EC] px-3.5 py-2.5 text-sm"
          />
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            className="min-h-[48px] flex-1 rounded-xl bg-[#087EAA] px-6 text-sm font-semibold text-white hover:bg-[#066387] cursor-pointer"
          >
            {editing ? t(lang, 'save') : t(lang, 'postNewCatch')}
          </button>
          <button
            type="button"
            onClick={() => navigate(editing ? 'product_detail' : 'seller_dashboard', editing?.id ?? null)}
            className="min-h-[48px] rounded-xl border border-[#DCE6EC] px-5 text-sm font-semibold text-[#4A6577] hover:bg-[#F4F8FA] cursor-pointer"
          >
            {t(lang, 'cancel')}
          </button>
        </div>
      </form>
    </div>
  );
};
