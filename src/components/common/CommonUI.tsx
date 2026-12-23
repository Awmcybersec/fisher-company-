import React, { useState } from 'react';
import { CheckCircle2, Download, Fish, Info, ShieldAlert, WifiOff, X } from 'lucide-react';
import { BRAND_LOGO_PATH, t } from '../../i18n/translations';
import { useApp } from '../../context/AppContext';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import type { ListingStatus, OrderStatus, PaymentStatus, RequestStatus } from '../../types';

export const BrandLogo: React.FC<{
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}> = ({ size = 'md', className = '' }) => {
  const dims =
    size === 'sm'
      ? 'h-9 w-auto'
      : size === 'md'
      ? 'h-16 w-auto'
      : size === 'lg'
      ? 'h-32 w-auto'
      : 'h-48 w-auto';
  return (
    <img
      src={BRAND_LOGO_PATH}
      alt="AI Fisheries Sales & Buyer Matching"
      referrerPolicy="no-referrer"
      className={`${dims} object-contain select-none ${className}`}
    />
  );
};

export const FishImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#073B5C]/10 via-[#087EAA]/15 to-[#20B8B0]/15 text-[#073B5C] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Fish className="h-9 w-9 text-[#087EAA]" strokeWidth={1.6} />
        <span className="mt-2 px-3 text-center text-xs font-medium text-[#4A6577] line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};

export function orderStatusTone(status: OrderStatus): string {
  switch (status) {
    case 'completed':
    case 'payment_verified':
      return 'text-teal-800';
    case 'accepted':
    case 'processing':
    case 'ready_for_delivery':
      return 'text-[#087EAA]';
    case 'pending':
    case 'awaiting_payment':
    case 'payment_submitted':
      return 'text-amber-800';
    case 'rejected':
    case 'cancelled':
      return 'text-rose-700';
  }
}

export function paymentStatusTone(status: PaymentStatus): string {
  switch (status) {
    case 'verified':
      return 'text-teal-800';
    case 'payment_submitted':
    case 'under_verification':
      return 'text-amber-800';
    case 'unpaid':
      return 'text-[#4A6577]';
    case 'rejected':
    case 'refunded':
      return 'text-rose-700';
  }
}

export function listingStatusTone(status: ListingStatus): string {
  switch (status) {
    case 'available':
      return 'text-teal-800';
    case 'low_stock':
      return 'text-amber-800';
    case 'sold_out':
    case 'paused':
      return 'text-[#4A6577]';
    case 'flagged':
      return 'text-rose-700';
  }
}

export function requestStatusTone(status: RequestStatus): string {
  switch (status) {
    case 'open':
      return 'text-[#087EAA]';
    case 'matched':
      return 'text-teal-800';
    case 'fulfilled':
      return 'text-[#073B5C]';
    case 'closed':
      return 'text-[#4A6577]';
  }
}

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({ variant = 'compact' }) => {
  const { lang } = useApp();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#087EAA] font-semibold text-white transition-colors hover:bg-[#066387] whitespace-nowrap shrink-0 cursor-pointer ${
          variant === 'full' ? 'w-full min-h-[48px] px-5 py-3 text-sm' : 'min-h-[40px] px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{t(lang, 'installApp')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE6EC] bg-white font-semibold text-[#073B5C] transition-colors hover:bg-[#F4F8FA] whitespace-nowrap shrink-0 cursor-pointer ${
            variant === 'full' ? 'w-full min-h-[48px] px-5 py-3 text-sm' : 'min-h-[40px] px-3.5 py-2 text-xs'
          }`}
        >
          <Download className="h-4 w-4 shrink-0 text-[#087EAA]" />
          <span>{t(lang, 'installApp')}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#073B5C]/45 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-bold text-[#073B5C]">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#4A6577] hover:bg-[#F4F8FA]"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#4A6577]">
                1. Tap <strong className="text-[#073B5C]">Share</strong> in Safari.
                <br />
                2. Tap <strong className="text-[#073B5C]">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#073B5C] text-sm font-semibold text-white"
              >
                {t(lang, 'close')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const { lang } = useApp();
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg lg:bottom-4 lg:left-auto lg:right-4">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>{t(lang, 'offlineBanner')}</span>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  body?: string;
  action?: React.ReactNode;
}> = ({ icon, title, body, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-[#DCE6EC] bg-white px-6 py-12 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#F4F8FA] text-[#087EAA]">
      {icon}
    </div>
    <h3 className="text-base font-semibold text-[#073B5C]">{title}</h3>
    {body && <p className="mt-1.5 max-w-sm text-sm text-[#4A6577]">{body}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-16 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 lg:top-4">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-start gap-2.5 rounded-xl border bg-white px-4 py-3 text-sm font-medium shadow-lg ${
            toast.tone === 'success'
              ? 'border-teal-200 text-[#073B5C]'
              : toast.tone === 'error'
              ? 'border-rose-200 text-rose-800'
              : 'border-[#DCE6EC] text-[#073B5C]'
          }`}
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#20B8B0]" />
          ) : toast.tone === 'error' ? (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#087EAA]" />
          )}
          <span className="flex-1 leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-[#4A6577] hover:text-[#073B5C]"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
