import React, { useState } from 'react';
import { CheckCircle2, Flag, LogOut, MapPin, MessageSquare, Phone, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  accountStatusLabel,
  requestStatusLabel,
  roleLabel,
  SOMALI_PORTS,
  t,
} from '../i18n/translations';
import { EmptyState, requestStatusTone } from '../components/common/CommonUI';
import { ListingCard } from './HomeScreen';
import { formatMoney } from '../utils/pricing';

export const SupplierProfileScreen: React.FC = () => {
  const { db, currentUser, selectedId, lang, navigate, openConversationWithUser, submitReport } = useApp();
  const profileUser = db.users.find((u) => u.id === selectedId) ?? currentUser;
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState('');

  if (!profileUser) {
    return <EmptyState icon={<User className="h-6 w-6" />} title="Profile not found" />;
  }

  const listings = db.listings.filter((l) => l.sellerId === profileUser.id && l.status !== 'flagged');

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-[#DCE6EC] bg-white p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#087EAA]">
              {roleLabel(lang, profileUser.role)} · {accountStatusLabel(lang, profileUser.accountStatus)}
            </p>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[#073B5C]">
              <span>{profileUser.businessName}</span>
              {profileUser.verified && <CheckCircle2 className="h-5 w-5 text-[#20B8B0]" />}
            </h1>
            <p className="mt-1 text-sm text-[#4A6577]">{profileUser.fullName}</p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#4A6577]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#087EAA]" />
                {profileUser.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5 text-[#087EAA]" />
                {profileUser.phone}
              </span>
            </div>
            {profileUser.bio && (
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#4A6577]">{profileUser.bio}</p>
            )}
          </div>

          {currentUser && currentUser.id !== profileUser.id && (
            <div className="flex flex-col gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const cid = await openConversationWithUser(profileUser.id, `Inquiry — ${profileUser.businessName}`);
                  if (cid) navigate('messages', cid);
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white cursor-pointer"
              >
                <MessageSquare className="h-4 w-4" />
                {t(lang, 'messageSeller')}
              </button>
              <button
                type="button"
                onClick={() => setReportOpen((v) => !v)}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#DCE6EC] px-4 text-xs font-semibold text-[#4A6577] hover:text-rose-700 cursor-pointer"
              >
                <Flag className="h-3.5 w-3.5" />
                {t(lang, 'reportListing')}
              </button>
            </div>
          )}
        </div>

        {reportOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!reason.trim()) return;
              submitReport('user', profileUser.id, reason);
              setReason('');
              setReportOpen(false);
            }}
            className="mt-4 flex flex-col gap-2 border-t border-[#DCE6EC] pt-4 sm:flex-row"
          >
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for admin review..."
              className="flex-1 min-h-[42px] rounded-xl border border-[#DCE6EC] px-3 text-sm"
              required
            />
            <button type="submit" className="min-h-[42px] rounded-xl bg-rose-700 px-4 text-xs font-semibold text-white cursor-pointer">
              {t(lang, 'submit')}
            </button>
          </form>
        )}
      </div>

      <section>
        <h2 className="mb-4 text-lg font-bold text-[#073B5C]">
          {lang === 'so' ? 'Kalluunka Diyaarka ah' : 'Active Listings'} ({listings.length})
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} onOpen={(id) => navigate('product_detail', id)} />
          ))}
        </div>
      </section>
    </div>
  );
};

export const BuyerProfileScreen: React.FC = () => {
  const { db, currentUser, selectedId, lang, navigate, openConversationWithUser } = useApp();
  const profileUser = db.users.find((u) => u.id === selectedId) ?? currentUser;

  if (!profileUser) {
    return <EmptyState icon={<User className="h-6 w-6" />} title="Buyer profile not found" />;
  }

  const requests = db.requests.filter((r) => r.buyerId === profileUser.id);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-[#DCE6EC] bg-white p-6 lg:p-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#087EAA]">
            {roleLabel(lang, profileUser.role)} · {accountStatusLabel(lang, profileUser.accountStatus)}
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[#073B5C]">
            <span>{profileUser.businessName}</span>
            {profileUser.verified && <CheckCircle2 className="h-5 w-5 text-[#20B8B0]" />}
          </h1>
          <p className="mt-1 text-sm text-[#4A6577]">
            {profileUser.fullName} · {profileUser.location}
          </p>
          {profileUser.bio && (
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#4A6577]">{profileUser.bio}</p>
          )}
        </div>
        {currentUser && currentUser.id !== profileUser.id && (
          <button
            type="button"
            onClick={async () => {
              const cid = await openConversationWithUser(profileUser.id, `Trade Inquiry — ${profileUser.businessName}`);
              if (cid) navigate('messages', cid);
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white cursor-pointer"
          >
            <MessageSquare className="h-4 w-4" />
            {lang === 'so' ? 'Fariin u dir' : 'Message Buyer'}
          </button>
        )}
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold text-[#073B5C]">
          {t(lang, 'navRequests')} ({requests.length})
        </h2>
        <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
          {requests.length === 0 ? (
            <div className="p-6 text-sm text-[#4A6577]">{t(lang, 'noRequestsYet')}</div>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-[#073B5C]">{r.species}</p>
                  <p className="text-xs text-[#4A6577]">
                    <span className="font-mono tabular-nums">{r.quantityKg} kg</span> ·{' '}
                    {formatMoney(r.minPrice, r.currency)}–{formatMoney(r.maxPrice, r.currency)}/kg ·{' '}
                    {r.preferredLocation}
                  </p>
                </div>
                <span className={`text-xs font-semibold ${requestStatusTone(r.status)}`}>
                  {requestStatusLabel(lang, r.status)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

export const UserProfileScreen: React.FC = () => {
  const { currentUser, lang, updateProfile, verifyUserAccount, logout } = useApp();
  const [fullName, setFullName] = useState(currentUser?.fullName ?? '');
  const [businessName, setBusinessName] = useState(currentUser?.businessName ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [location, setLocation] = useState(currentUser?.location ?? 'Mogadishu');
  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [verifyCode, setVerifyCode] = useState(currentUser?.verificationCode ?? '');
  const [verifyMsg, setVerifyMsg] = useState('');

  if (!currentUser) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#087EAA]">
            {roleLabel(lang, currentUser.role)} · {accountStatusLabel(lang, currentUser.accountStatus)}
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[#073B5C]">
            <span>{currentUser.fullName}</span>
            {currentUser.verified && <CheckCircle2 className="h-5 w-5 text-[#20B8B0]" />}
          </h1>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#DCE6EC] bg-white px-4 text-xs font-semibold text-[#073B5C] cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          {t(lang, 'signOut')}
        </button>
      </div>

      {!currentUser.verified && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#073B5C]">{t(lang, 'verifyAccountTitle')}</h2>
          <p className="text-xs text-[#4A6577]">
            Simulated code:{' '}
            <span className="font-mono font-semibold text-[#073B5C]">
              {currentUser.verificationCode ?? '123456'}
            </span>
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              className="flex-1 min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 font-mono text-sm"
            />
            <button
              type="button"
              onClick={async () => {
                const res = await verifyUserAccount(currentUser.id, verifyCode);
                setVerifyMsg(res.ok ? 'Verified!' : res.error ?? 'Error');
              }}
              className="min-h-[42px] rounded-xl bg-[#087EAA] px-4 text-xs font-semibold text-white cursor-pointer"
            >
              Verify
            </button>
          </div>
          {verifyMsg && <p className="text-xs font-medium text-[#073B5C]">{verifyMsg}</p>}
        </section>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateProfile({ fullName, businessName, phone, location, bio });
        }}
        className="space-y-4 rounded-3xl border border-[#DCE6EC] bg-white p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'fullNameLabel')}</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'businessNameLabel')}</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'phoneLabel')}</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'locationLabel')}</label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-sm"
            >
              {SOMALI_PORTS.map((port) => (
                <option key={port} value={port}>{port}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#073B5C]">{t(lang, 'bioLabel')}</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl border border-[#DCE6EC] px-3.5 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          className="min-h-[46px] rounded-xl bg-[#073B5C] px-6 text-sm font-semibold text-white cursor-pointer"
        >
          {t(lang, 'save')}
        </button>
      </form>
    </div>
  );
};
