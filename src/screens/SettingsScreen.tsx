import React, { useState } from 'react';
import { CreditCard, Download, Globe, LogOut, RotateCcw, Smartphone, UserCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { roleLabel, t } from '../i18n/translations';
import type { UserRole } from '../types';
import { BrandLogo, PWAInstallButton } from '../components/common/CommonUI';

const ALL_ROLES: UserRole[] = [
  'fisherman',
  'supplier',
  'trader',
  'buyer',
  'restaurant_hotel',
  'admin',
];

export const SettingsScreen: React.FC = () => {
  const {
    currentUser,
    lang,
    bootstrapStatus,
    setLanguage,
    quickDemoLogin,
    logout,
    downloadAdminBackup,
    resetDemoData,
    navigate,
  } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);

  if (!currentUser) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#073B5C]">{t(lang, 'settingsTitle')}</h1>
        <BrandLogo size="sm" />
      </div>

      {/* Language & Install */}
      <section className="rounded-2xl border border-[#DCE6EC] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Globe className="h-5 w-5 text-[#087EAA]" />
            <div>
              <h2 className="text-sm font-bold text-[#073B5C]">{t(lang, 'languageTitle')}</h2>
              <p className="text-xs text-[#4A6577]">Af-Soomaali / English</p>
            </div>
          </div>
          <div className="inline-flex rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] p-1">
            <button
              type="button"
              onClick={() => setLanguage('so')}
              className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold cursor-pointer ${
                lang === 'so' ? 'bg-white text-[#073B5C] shadow-sm' : 'text-[#4A6577]'
              }`}
            >
              Soomaali
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold cursor-pointer ${
                lang === 'en' ? 'bg-white text-[#073B5C] shadow-sm' : 'text-[#4A6577]'
              }`}
            >
              English
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE6EC] pt-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-[#20B8B0]" />
            <div>
              <h2 className="text-sm font-bold text-[#073B5C]">{t(lang, 'installApp')}</h2>
              <p className="text-xs text-[#4A6577]">
                {lang === 'so'
                  ? 'Ku rakib PWA taleefankaaga Android ama desktop.'
                  : 'Install standalone PWA to Android or desktop home screen.'}
              </p>
            </div>
          </div>
          <PWAInstallButton />
        </div>

        <div className="flex flex-wrap gap-2.5 border-t border-[#DCE6EC] pt-4">
          <button
            type="button"
            onClick={() => navigate('profile')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#DCE6EC] px-4 text-xs font-semibold text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
          >
            <UserCircle className="h-4 w-4 text-[#087EAA]" />
            {t(lang, 'navProfile')}
          </button>
          {currentUser.role === 'admin' && (
            <>
              <button
                type="button"
                onClick={() => navigate('business_payment_settings')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#073B5C] px-4 text-xs font-semibold text-white cursor-pointer"
              >
                <CreditCard className="h-4 w-4 text-[#20B8B0]" />
                {t(lang, 'navPaymentSettings')}
              </button>
              <button
                type="button"
                onClick={() => void downloadAdminBackup()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#087EAA] px-4 text-xs font-semibold text-[#087EAA] hover:bg-[#087EAA]/5 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                {lang === 'so' ? 'Soo deji Backup JSON' : 'Export Backup JSON'}
              </button>
            </>
          )}
        </div>
      </section>

      {/* Switch Demo Role (all 6 roles) & Sign Out */}
      <section className="rounded-2xl border border-[#DCE6EC] bg-white p-6 space-y-4">
        {bootstrapStatus.demoEnabled && (
          <>
            <h2 className="text-sm font-bold text-[#073B5C]">{t(lang, 'quickDemoTitle')}</h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {ALL_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => void quickDemoLogin(r)}
                  className={`min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer ${
                    currentUser.role === r
                      ? 'border-[#087EAA] bg-[#087EAA]/10 text-[#073B5C]'
                      : 'border-[#DCE6EC] bg-[#F4F8FA] text-[#4A6577] hover:text-[#073B5C]'
                  }`}
                >
                  {roleLabel(lang, r)}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE6EC] pt-4">
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#DCE6EC] px-4 text-xs font-semibold text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            {t(lang, 'signOut')}
          </button>

          {currentUser.role === 'admin' && bootstrapStatus.demoEnabled && (
            !confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-200 px-4 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                {t(lang, 'resetDemoData')}
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-rose-700">{t(lang, 'resetDemoConfirm')}</span>
                <button
                  type="button"
                  onClick={() => {
                    void resetDemoData();
                    setConfirmReset(false);
                  }}
                  className="min-h-[38px] rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[38px] px-2 text-xs font-semibold text-[#4A6577] cursor-pointer"
                >
                  {t(lang, 'cancel')}
                </button>
              </div>
            )
          )}
        </div>
      </section>

      {/* Honest Android & Architecture Note */}
      <section className="rounded-2xl border border-[#DCE6EC] bg-[#F4F8FA] p-5 text-xs leading-relaxed text-[#4A6577]">
        <h2 className="font-semibold text-[#073B5C]">{t(lang, 'androidRoadmapTitle')}</h2>
        <p className="mt-1.5">{t(lang, 'androidRoadmapBody')}</p>
      </section>
    </div>
  );
};
