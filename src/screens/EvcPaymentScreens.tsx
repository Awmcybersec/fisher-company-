import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  History,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { paymentStatusLabel, t } from '../i18n/translations';
import type { CurrencyCode, PaymentStatus } from '../types';
import { EmptyState, paymentStatusTone } from '../components/common/CommonUI';
import { compressImageFile, formatShortDate } from '../utils/image';
import { formatMoney } from '../utils/pricing';

/* 1. EVC Plus Payment Instructions */
export const EvcInstructionsScreen: React.FC = () => {
  const { db, selectedId, lang, navigate, pushToast } = useApp();
  const order = db.orders.find((o) => o.id === selectedId);
  const cfg = db.businessPaymentSettings;

  if (!order) {
    return (
      <EmptyState
        icon={<CreditCard className="h-6 w-6" />}
        title={t(lang, 'noOrdersYet')}
        action={
          <button
            type="button"
            onClick={() => navigate('orders')}
            className="min-h-[44px] rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white cursor-pointer"
          >
            {t(lang, 'navOrders')}
          </button>
        }
      />
    );
  }

  const copyValue = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      pushToast(t(lang, 'copied'), 'success');
    } catch {
      pushToast(val, 'info');
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#073B5C]">{t(lang, 'evcTitle')}</h1>
        <p className="mt-1 text-sm text-[#4A6577]">{t(lang, 'verificationMethodManual')}</p>
      </div>

      {/* Explicit security notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <p>{t(lang, 'evcSecurityBanner')}</p>
      </div>

      <div className="space-y-5 rounded-3xl border border-[#DCE6EC] bg-white p-6 lg:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-[#F4F8FA] p-4">
            <p className="text-xs text-[#4A6577]">{t(lang, 'evcBusinessNameLabel')}</p>
            <p className="mt-1 text-base font-bold text-[#073B5C]">{cfg.businessName}</p>
          </div>
          <div className="rounded-2xl bg-[#F4F8FA] p-4">
            <p className="text-xs text-[#4A6577]">{t(lang, 'evcOrderRefLabel')}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="font-mono text-base font-bold text-[#073B5C] tabular-nums">{order.orderRef}</p>
              <button
                type="button"
                onClick={() => void copyValue(order.orderRef)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DCE6EC] bg-white px-2.5 text-xs font-semibold text-[#087EAA] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                {t(lang, 'copy')}
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#087EAA]/30 bg-[#073B5C] p-5 text-white">
          <p className="text-xs text-white/80">{t(lang, 'evcReceivingNumberLabel')}</p>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-2xl font-bold tracking-wide tabular-nums">
              {cfg.evcReceivingNumber}
            </p>
            <button
              type="button"
              onClick={() => void copyValue(cfg.evcReceivingNumber)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#20B8B0] px-4 text-xs font-bold text-[#073B5C] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              {t(lang, 'copy')}
            </button>
          </div>
          <div className="mt-4 border-t border-white/15 pt-4 flex items-end justify-between gap-3">
            <span className="text-xs text-white/80">{t(lang, 'evcExactAmountLabel')}</span>
            <span className="font-mono text-2xl font-bold tabular-nums">
              {formatMoney(order.totalPayable, order.currency)}
            </span>
          </div>
        </div>

        <div className="space-y-1.5 rounded-2xl bg-[#F4F8FA] p-4 text-sm">
          <div className="flex justify-between text-[#4A6577]">
            <span>{order.speciesSnapshot} ({order.quantityKg} kg)</span>
            <span className="font-mono tabular-nums text-[#073B5C]">{formatMoney(order.subtotal, order.currency)}</span>
          </div>
          <div className="flex justify-between text-[#4A6577]">
            <span>{t(lang, 'deliveryFeeLabel')}</span>
            <span className="font-mono tabular-nums text-[#073B5C]">{formatMoney(order.deliveryFee, order.currency)}</span>
          </div>
          <div className="flex justify-between border-t border-[#DCE6EC] pt-2 font-bold text-[#073B5C]">
            <span>{t(lang, 'totalPayableLabel')}</span>
            <span className="font-mono tabular-nums">{formatMoney(order.totalPayable, order.currency)}</span>
          </div>
        </div>

        <div className="text-sm leading-relaxed text-[#4A6577]">
          <p className="font-semibold text-[#073B5C] mb-1">
            {lang === 'so' ? 'Tallaabooyinka lacag dirista' : 'Transfer instructions'}
          </p>
          <p>{lang === 'so' ? cfg.instructionsSo : cfg.instructionsEn}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => navigate('submit_payment', order.id)}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white hover:bg-[#066387] cursor-pointer"
          >
            <span>{t(lang, 'evcProceedSubmit')}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate('payment_status', order.id)}
            className="min-h-[48px] rounded-xl border border-[#DCE6EC] px-4 text-sm font-semibold text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
          >
            {t(lang, 'viewPaymentBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 2. Submit EVC Plus Payment Details (NO PIN / NO OTP / NO PASSWORD) */
export const SubmitPaymentScreen: React.FC = () => {
  const { db, currentUser, selectedId, lang, navigate, submitPayment } = useApp();
  const order = db.orders.find((o) => o.id === selectedId);

  const [evcSenderPhone, setEvcSenderPhone] = useState(currentUser?.phone ?? '');
  const [txRef, setTxRef] = useState('');
  const [amountSent, setAmountSent] = useState(order ? String(order.totalPayable) : '');
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [receiptImageUrl, setReceiptImageUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');

  if (!order) {
    return (
      <EmptyState
        icon={<CreditCard className="h-6 w-6" />}
        title={t(lang, 'noOrdersYet')}
        action={
          <button
            type="button"
            onClick={() => navigate('orders')}
            className="min-h-[44px] rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white cursor-pointer"
          >
            {t(lang, 'navOrders')}
          </button>
        }
      />
    );
  }

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const dataUrl = await compressImageFile(file, 900, 0.75);
      setReceiptImageUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process screenshot.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await submitPayment({
      orderId: order.id,
      evcSenderPhone,
      txRef,
      amountSent: Number(amountSent),
      paidAt: paidAt ? new Date(paidAt).toISOString() : new Date().toISOString(),
      receiptImageUrl,
    });
    if (!res.ok) {
      setError(res.error ?? 'Payment submission failed.');
      return;
    }
    navigate('payment_status', order.id);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#073B5C]">{t(lang, 'submitPaymentTitle')}</h1>
        <p className="mt-1 text-sm text-[#4A6577]">
          {order.orderRef} · {t(lang, 'evcExactAmountLabel')}:{' '}
          <strong className="font-mono text-[#073B5C] tabular-nums">
            {formatMoney(order.totalPayable, order.currency)}
          </strong>
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <span>{t(lang, 'evcSecurityBanner')}</span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-3xl border border-[#DCE6EC] bg-white p-6 lg:p-8">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
            {t(lang, 'evcSenderPhoneLabel')}
          </label>
          <input
            type="tel"
            required
            value={evcSenderPhone}
            onChange={(e) => setEvcSenderPhone(e.target.value)}
            placeholder="+252 61 ..."
            className="w-full min-h-[46px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3.5 text-sm font-mono tabular-nums"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
            {t(lang, 'txRefLabel')}
          </label>
          <input
            type="text"
            required
            value={txRef}
            onChange={(e) => setTxRef(e.target.value)}
            placeholder="EVC-2026-XXXXX"
            className="w-full min-h-[46px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3.5 text-sm font-mono uppercase"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'amountSentLabel')} ({order.currency})
            </label>
            <input
              type="number"
              required
              min={order.currency === 'SOS' ? 1 : 0.01}
              step={order.currency === 'SOS' ? '1' : '0.01'}
              value={amountSent}
              onChange={(e) => setAmountSent(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'paymentDateTimeLabel')}
            </label>
            <input
              type="datetime-local"
              required
              value={paidAt}
              onChange={(e) => setPaidAt(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3.5 text-sm"
            />
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#073B5C]">{t(lang, 'receiptUploadLabel')}</p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-4 text-xs font-semibold text-[#073B5C] hover:border-[#087EAA] cursor-pointer">
              <Upload className="h-4 w-4 text-[#087EAA]" />
              <span>{lang === 'so' ? 'Soo geli sawir' : 'Upload screenshot'}</span>
              <input type="file" accept="image/*" onChange={(e) => void handleReceiptUpload(e)} className="sr-only" />
            </label>
            {receiptImageUrl && (
              <span className="text-xs font-semibold text-teal-800">
                {lang === 'so' ? 'Rasiid waa la lifaaqay' : 'Receipt attached'}
              </span>
            )}
          </div>
          {receiptImageUrl && (
            <img
              src={receiptImageUrl}
              alt="Receipt preview"
              className="mt-3 max-h-52 rounded-xl border border-[#DCE6EC] object-contain"
            />
          )}
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            className="min-h-[48px] flex-1 rounded-xl bg-[#073B5C] px-6 text-sm font-semibold text-white hover:bg-[#052A42] cursor-pointer"
          >
            {t(lang, 'submit')}
          </button>
          <button
            type="button"
            onClick={() => navigate('evc_instructions', order.id)}
            className="min-h-[48px] rounded-xl border border-[#DCE6EC] px-5 text-sm font-semibold text-[#4A6577] cursor-pointer"
          >
            {t(lang, 'back')}
          </button>
        </div>
      </form>
    </div>
  );
};

/* 3. Payment Status Tracking Screen */
export const PaymentStatusScreen: React.FC = () => {
  const { db, selectedId, lang, navigate } = useApp();
  const order = db.orders.find((o) => o.id === selectedId);
  const payments = useMemo(
    () =>
      order
        ? db.payments
            .filter((p) => p.orderId === order.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [],
    [db.payments, order]
  );

  if (!order) {
    return (
      <EmptyState
        icon={<Clock className="h-6 w-6" />}
        title={t(lang, 'noOrdersYet')}
        action={
          <button
            type="button"
            onClick={() => navigate('orders')}
            className="min-h-[44px] rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white cursor-pointer"
          >
            {t(lang, 'navOrders')}
          </button>
        }
      />
    );
  }

  const latest = payments[0];
  const amountMismatch = latest ? Math.abs(latest.amountSent - latest.expectedAmount) > 0.01 : false;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B5C]">{t(lang, 'paymentStatusTitle')}</h1>
          <p className="mt-1 font-mono text-sm text-[#4A6577]">{order.orderRef}</p>
        </div>
        <span className={`text-sm font-bold ${paymentStatusTone(order.paymentStatus)}`}>
          {paymentStatusLabel(lang, order.paymentStatus)}
        </span>
      </div>

      <div className="rounded-3xl border border-[#DCE6EC] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#DCE6EC] pb-3 text-sm">
          <span className="text-[#4A6577]">{t(lang, 'evcExactAmountLabel')}</span>
          <span className="font-mono font-bold text-[#073B5C] tabular-nums">
            {formatMoney(order.totalPayable, order.currency)}
          </span>
        </div>

        {!latest ? (
          <div className="space-y-4 py-4 text-center">
            <p className="text-sm text-[#4A6577]">
              {lang === 'so'
                ? 'Weli ma soo gudbin xogta lacag-bixinta EVC Plus.'
                : 'No EVC Plus payment details have been submitted for this order yet.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('evc_instructions', order.id)}
              className="min-h-[46px] rounded-xl bg-[#087EAA] px-6 text-sm font-semibold text-white cursor-pointer"
            >
              {t(lang, 'evcPayNowBtn')}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {amountMismatch && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  {lang === 'so'
                    ? 'Lacagta la diray kuma mid aha lacagta dalabka! Maamuluhu wuu hubin doonaa.'
                    : 'Submitted amount does not match the expected order total. An administrator will review this discrepancy.'}
                </span>
              </div>
            )}

            <dl className="grid gap-3 sm:grid-cols-2 text-sm">
              <div>
                <dt className="text-xs text-[#4A6577]">{t(lang, 'txRefLabel')}</dt>
                <dd className="mt-0.5 font-mono font-semibold text-[#073B5C]">{latest.txRef}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A6577]">{t(lang, 'evcSenderPhoneLabel')}</dt>
                <dd className="mt-0.5 font-mono font-semibold text-[#073B5C]">{latest.evcSenderPhone}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A6577]">{t(lang, 'amountSentLabel')}</dt>
                <dd className="mt-0.5 font-mono font-bold text-[#073B5C] tabular-nums">
                  {formatMoney(latest.amountSent, latest.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A6577]">{t(lang, 'paymentDateTimeLabel')}</dt>
                <dd className="mt-0.5 text-[#073B5C]">{formatShortDate(latest.paidAt)}</dd>
              </div>
            </dl>

            {latest.adminNote && (
              <div className="rounded-xl bg-[#F4F8FA] p-3.5 text-xs text-[#073B5C]">
                <p className="font-semibold text-[#4A6577]">{t(lang, 'adminNoteLabel')}</p>
                <p className="mt-1">{latest.adminNote}</p>
              </div>
            )}

            {latest.receiptImageUrl && (
              <img
                src={latest.receiptImageUrl}
                alt="Payment receipt"
                className="max-h-60 rounded-xl border border-[#DCE6EC] object-contain"
              />
            )}

            <div className="flex flex-wrap gap-2.5 pt-2">
              {order.paymentStatus === 'rejected' && (
                <button
                  type="button"
                  onClick={() => navigate('submit_payment', order.id)}
                  className="min-h-[44px] rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white cursor-pointer"
                >
                  {lang === 'so' ? 'Mar kale soo gudbi' : 'Resubmit Payment Details'}
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('orders', order.id)}
                className="min-h-[44px] rounded-xl border border-[#DCE6EC] px-5 text-sm font-semibold text-[#073B5C] cursor-pointer"
              >
                {t(lang, 'navOrders')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* 4. Admin Payment Verification Queue */
export const PaymentVerificationScreen: React.FC = () => {
  const { db, currentUser, lang, adminReviewPayment, navigate } = useApp();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-6 w-6" />}
        title={lang === 'so' ? 'Maamulaha kaliya ayaa geli kara' : 'Administrator access required'}
      />
    );
  }

  const queue = db.payments
    .filter((p) => p.status === 'payment_submitted' || p.status === 'under_verification')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const handleDecision = async (
    paymentId: string,
    decision: Exclude<PaymentStatus, 'unpaid' | 'payment_submitted'>
  ) => {
    setErrors((e) => ({ ...e, [paymentId]: '' }));
    const res = await adminReviewPayment(paymentId, decision, notes[paymentId] ?? '');
    if (!res.ok) {
      setErrors((e) => ({ ...e, [paymentId]: res.error ?? 'Failed.' }));
    } else {
      setNotes((n) => ({ ...n, [paymentId]: '' }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#073B5C] lg:text-3xl">{t(lang, 'navVerifyPayments')}</h1>
          <p className="mt-1 text-sm text-[#4A6577]">
            <span className="font-mono tabular-nums">{queue.length}</span>{' '}
            {lang === 'so' ? 'lacag oo sugaya xaqiijin' : 'pending verification'} ·{' '}
            {t(lang, 'verificationMethodManual')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('payment_history')}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#DCE6EC] bg-white px-4 text-xs font-semibold text-[#073B5C] cursor-pointer"
        >
          <History className="h-4 w-4 text-[#087EAA]" />
          {t(lang, 'navPaymentHistory')}
        </button>
      </div>

      {queue.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6 text-[#20B8B0]" />}
          title={lang === 'so' ? 'Dhammaan lacagaha waa la hubiyay' : 'No pending EVC Plus submissions'}
        />
      ) : (
        <div className="space-y-4">
          {queue.map((p) => {
            const buyer = db.users.find((u) => u.id === p.buyerId);
            const mismatch = Math.abs(p.amountSent - p.expectedAmount) > 0.01;
            return (
              <div key={p.id} className="space-y-4 rounded-2xl border border-[#DCE6EC] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-base font-bold text-[#073B5C]">{p.txRef}</p>
                    <p className="mt-0.5 text-xs text-[#4A6577]">
                      {p.orderRef} · {buyer?.businessName ?? buyer?.fullName ?? p.buyerId} · {p.evcSenderPhone} ·{' '}
                      {formatShortDate(p.paidAt)}
                    </p>
                  </div>
                  <span className={`text-xs font-bold ${paymentStatusTone(p.status)}`}>
                    {paymentStatusLabel(lang, p.status)}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 rounded-xl bg-[#F4F8FA] p-3.5 text-sm">
                  <div>
                    <p className="text-xs text-[#4A6577]">{t(lang, 'amountSentLabel')}</p>
                    <p className={`font-mono font-bold tabular-nums ${mismatch ? 'text-rose-700' : 'text-[#073B5C]'}`}>
                      {formatMoney(p.amountSent, p.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#4A6577]">{t(lang, 'evcExactAmountLabel')}</p>
                    <p className="font-mono font-bold tabular-nums text-[#073B5C]">
                      {formatMoney(p.expectedAmount, p.currency)}
                    </p>
                  </div>
                </div>

                {mismatch && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {lang === 'so'
                      ? 'DIGNIIN: Lacagta la soo diray way ka duwan tahay tan dalabka!'
                      : 'WARNING: Amount sent does not match expected order total!'}
                  </p>
                )}

                {p.receiptImageUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewImg(p.receiptImageUrl ?? null)}
                    className="text-xs font-semibold text-[#087EAA] hover:underline cursor-pointer"
                  >
                    {lang === 'so' ? 'Fur sawirka rasiidka' : 'View uploaded receipt screenshot'}
                  </button>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#073B5C]">
                    {t(lang, 'adminNoteLabel')}
                  </label>
                  <input
                    type="text"
                    value={notes[p.id] ?? ''}
                    onChange={(e) => setNotes((n) => ({ ...n, [p.id]: e.target.value }))}
                    placeholder={
                      lang === 'so'
                        ? 'Tixraaca ayaa lagu xaqiijiyay EVC statement...'
                        : 'Confirmed against EVC Plus merchant statement...'
                    }
                    className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3 text-sm"
                  />
                </div>

                {errors[p.id] && <p className="text-xs font-semibold text-rose-700">{errors[p.id]}</p>}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleDecision(p.id, 'verified')}
                    className="min-h-[42px] rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white cursor-pointer"
                  >
                    {t(lang, 'verifyBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(p.id, 'under_verification')}
                    className="min-h-[42px] rounded-xl bg-[#087EAA] px-4 text-xs font-semibold text-white cursor-pointer"
                  >
                    {t(lang, 'underReviewBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(p.id, 'rejected')}
                    className="min-h-[42px] rounded-xl border border-rose-300 bg-rose-50 px-4 text-xs font-semibold text-rose-800 cursor-pointer"
                  >
                    {t(lang, 'rejectPaymentBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(p.id, 'refunded')}
                    className="min-h-[42px] rounded-xl border border-[#DCE6EC] px-4 text-xs font-semibold text-[#4A6577] cursor-pointer"
                  >
                    {t(lang, 'refundBtn')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#073B5C]/70 p-4 backdrop-blur-sm"
          onClick={() => setPreviewImg(null)}
        >
          <div className="max-w-lg rounded-2xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <img src={previewImg} alt="Receipt" className="max-h-[75vh] w-full rounded-xl object-contain" />
            <button
              type="button"
              onClick={() => setPreviewImg(null)}
              className="mt-3 w-full min-h-[42px] rounded-xl bg-[#073B5C] text-sm font-semibold text-white cursor-pointer"
            >
              {t(lang, 'close')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* 5. Payment History + Immutable Administrator Audit Log */
export const PaymentHistoryScreen: React.FC = () => {
  const { db, currentUser, lang } = useApp();
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all');

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <EmptyState
        icon={<History className="h-6 w-6" />}
        title={lang === 'so' ? 'Maamulaha kaliya ayaa geli kara' : 'Administrator access required'}
      />
    );
  }

  const filtered = db.payments.filter((p) => statusFilter === 'all' || p.status === statusFilter);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#073B5C] lg:text-3xl">{t(lang, 'navPaymentHistory')}</h1>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as PaymentStatus | 'all')}
          className="min-h-[40px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-sm"
        >
          <option value="all">{t(lang, 'cat_all')}</option>
          {(
            ['payment_submitted', 'under_verification', 'verified', 'rejected', 'refunded'] as PaymentStatus[]
          ).map((st) => (
            <option key={st} value={st}>
              {paymentStatusLabel(lang, st)}
            </option>
          ))}
        </select>
      </div>

      <section className="overflow-x-auto rounded-2xl border border-[#DCE6EC] bg-white">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-[#DCE6EC] bg-[#F4F8FA] text-xs font-semibold text-[#4A6577]">
            <tr>
              <th className="px-4 py-3">Transaction ID</th>
              <th className="px-4 py-3">{t(lang, 'evcOrderRefLabel')}</th>
              <th className="px-4 py-3">{t(lang, 'evcSenderPhoneLabel')}</th>
              <th className="px-4 py-3">{t(lang, 'amountSentLabel')}</th>
              <th className="px-4 py-3">{t(lang, 'statusLabel')}</th>
              <th className="px-4 py-3">{t(lang, 'adminNoteLabel')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE6EC]">
            {filtered.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-xs font-semibold text-[#073B5C]">{p.txRef}</td>
                <td className="px-4 py-3 font-mono text-xs text-[#4A6577]">{p.orderRef}</td>
                <td className="px-4 py-3 font-mono text-xs text-[#4A6577]">{p.evcSenderPhone}</td>
                <td className="px-4 py-3 font-mono text-xs font-bold tabular-nums text-[#073B5C]">
                  {formatMoney(p.amountSent, p.currency)}
                </td>
                <td className={`px-4 py-3 text-xs font-bold ${paymentStatusTone(p.status)}`}>
                  {paymentStatusLabel(lang, p.status)}
                </td>
                <td className="px-4 py-3 text-xs text-[#4A6577] max-w-xs truncate">{p.adminNote || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-[#073B5C]">{t(lang, 'auditLogTitle')}</h2>
        <div className="overflow-x-auto rounded-2xl border border-[#DCE6EC] bg-white">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-[#DCE6EC] bg-[#F4F8FA] text-xs font-semibold text-[#4A6577]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Order / TxRef</th>
                <th className="px-4 py-3">Change</th>
                <th className="px-4 py-3">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE6EC]">
              {db.paymentAuditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 text-xs text-[#4A6577] whitespace-nowrap">
                    {formatShortDate(log.timestamp)}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#073B5C]">{log.adminName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#4A6577]">
                    {log.orderRef} · {log.txRef}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#073B5C] whitespace-nowrap">
                    {paymentStatusLabel(lang, log.prevStatus)} →{' '}
                    <span className={`font-bold ${paymentStatusTone(log.nextStatus)}`}>
                      {paymentStatusLabel(lang, log.nextStatus)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4A6577]">{log.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

/* 6. Business Payment Settings (Admin Only — never hardcoded) */
export const BusinessPaymentSettingsScreen: React.FC = () => {
  const { db, currentUser, lang, updateBusinessPaymentSettings } = useApp();
  const cfg = db.businessPaymentSettings;

  const [businessName, setBusinessName] = useState(cfg.businessName);
  const [evcReceivingNumber, setEvcReceivingNumber] = useState(cfg.evcReceivingNumber);
  const [sosPerUsdRate, setSosPerUsdRate] = useState(String(cfg.sosPerUsdRate));
  const [instructionsEn, setInstructionsEn] = useState(cfg.instructionsEn);
  const [instructionsSo, setInstructionsSo] = useState(cfg.instructionsSo);
  const [supportedCurrencies, setSupportedCurrencies] = useState<CurrencyCode[]>(cfg.supportedCurrencies);
  const [error, setError] = useState('');

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <EmptyState
        icon={<CreditCard className="h-6 w-6" />}
        title={lang === 'so' ? 'Maamulaha kaliya ayaa geli kara' : 'Administrator access required'}
      />
    );
  }

  const toggleCurrency = (cur: CurrencyCode) => {
    setSupportedCurrencies((prev) =>
      prev.includes(cur) ? (prev.length > 1 ? prev.filter((c) => c !== cur) : prev) : [...prev, cur]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await updateBusinessPaymentSettings({
      businessName,
      evcReceivingNumber,
      sosPerUsdRate: Number(sosPerUsdRate),
      supportedCurrencies,
      instructionsEn,
      instructionsSo,
      verificationMethod: 'manual_admin',
    });
    if (!res.ok) setError(res.error ?? 'Failed to save.');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#073B5C]">{t(lang, 'paymentSettingsTitle')}</h1>
        <p className="mt-1 text-sm text-[#4A6577]">{t(lang, 'verificationMethodManual')}</p>
      </div>

      <form onSubmit={handleSave} className="space-y-4 rounded-3xl border border-[#DCE6EC] bg-white p-6 lg:p-8">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
            {t(lang, 'evcBusinessNameLabel')}
          </label>
          <input
            type="text"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3.5 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'evcReceivingNumberLabel')}
            </label>
            <input
              type="tel"
              required
              value={evcReceivingNumber}
              onChange={(e) => setEvcReceivingNumber(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3.5 text-sm font-mono"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'sosRateLabel')}
            </label>
            <input
              type="number"
              required
              min={1}
              value={sosPerUsdRate}
              onChange={(e) => setSosPerUsdRate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#073B5C]">{t(lang, 'currencyLabel')}</p>
          <div className="flex gap-3">
            {(['USD', 'SOS'] as CurrencyCode[]).map((cur) => (
              <label key={cur} className="inline-flex items-center gap-2 text-sm font-semibold text-[#073B5C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={supportedCurrencies.includes(cur)}
                  onChange={() => toggleCurrency(cur)}
                  className="h-4 w-4 accent-[#087EAA]"
                />
                {cur}
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
            {t(lang, 'evcInstructionsSoLabel')}
          </label>
          <textarea
            rows={3}
            required
            value={instructionsSo}
            onChange={(e) => setInstructionsSo(e.target.value)}
            className="w-full rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
            {t(lang, 'evcInstructionsEnLabel')}
          </label>
          <textarea
            rows={3}
            required
            value={instructionsEn}
            onChange={(e) => setInstructionsEn(e.target.value)}
            className="w-full rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="rounded-xl bg-[#F4F8FA] p-3 text-xs text-[#4A6577]">
          <strong className="text-[#073B5C]">Verification method:</strong>{' '}
          <span className="font-mono">manual_admin</span> · Last updated by {cfg.updatedBy}
        </div>

        {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl bg-[#073B5C] text-sm font-semibold text-white hover:bg-[#052A42] cursor-pointer"
        >
          {t(lang, 'save')}
        </button>
      </form>
    </div>
  );
};
