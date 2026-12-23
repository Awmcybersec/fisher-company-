import React, { useEffect, useState } from 'react';
import {
  Anchor,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  accountStatusLabel,
  HERO_COAST_IMAGE,
  isSellerRole,
  roleLabel,
  SOMALI_PORTS,
  t,
} from '../i18n/translations';
import type { ScreenId, UserRole } from '../types';
import { BrandLogo, FishImage, PWAInstallButton } from '../components/common/CommonUI';

const ALL_ROLES: UserRole[] = [
  'fisherman',
  'supplier',
  'trader',
  'buyer',
  'restaurant_hotel',
  'admin',
];

function destForRole(role: UserRole): ScreenId {
  if (role === 'admin') return 'admin_dashboard';
  if (isSellerRole(role) && role !== 'trader') return 'seller_dashboard';
  return 'home';
}

const LangTogglePill: React.FC = () => {
  const { lang, setLanguage } = useApp();
  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-[#DCE6EC] bg-white p-1">
      <button
        type="button"
        onClick={() => setLanguage('so')}
        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
          lang === 'so' ? 'bg-[#073B5C] text-white' : 'text-[#4A6577] hover:text-[#073B5C]'
        }`}
      >
        Soomaali
      </button>
      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
          lang === 'en' ? 'bg-[#073B5C] text-white' : 'text-[#4A6577] hover:text-[#073B5C]'
        }`}
      >
        English
      </button>
    </div>
  );
};

export const SplashScreen: React.FC = () => {
  const { db, currentUser, lang, navigate } = useApp();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (currentUser) {
        navigate(destForRole(currentUser.role));
      } else if (db.settings.onboardingDone) {
        navigate('login');
      } else {
        navigate('onboarding');
      }
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [currentUser, db.settings.onboardingDone, navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center">
      <div className="max-w-sm">
        <BrandLogo size="xl" className="mx-auto" />
        <p className="mt-6 text-sm font-medium text-[#4A6577]">{t(lang, 'homeHeroEyebrow')}</p>
        <div className="mx-auto mt-6 h-1 w-32 overflow-hidden rounded-full bg-[#DCE6EC]">
          <div className="h-full w-2/3 rounded-full bg-[#087EAA]" />
        </div>
        <button
          type="button"
          onClick={() =>
            navigate(currentUser ? destForRole(currentUser.role) : db.settings.onboardingDone ? 'login' : 'onboarding')
          }
          className="mt-8 min-h-[40px] text-xs font-semibold text-[#087EAA] hover:underline cursor-pointer"
        >
          {t(lang, 'continueBtn')}
        </button>
      </div>
    </div>
  );
};

export const OnboardingScreen: React.FC = () => {
  const { lang, navigate, completeOnboarding } = useApp();
  const [step, setStep] = useState(0);

  const slides = [
    {
      icon: <Anchor className="h-6 w-6 text-[#087EAA]" />,
      title: t(lang, 'ob1Title'),
      body: t(lang, 'ob1Body'),
      image: HERO_COAST_IMAGE,
    },
    {
      icon: <Truck className="h-6 w-6 text-[#20B8B0]" />,
      title: t(lang, 'ob2Title'),
      body: t(lang, 'ob2Body'),
      image: '/src/assets/images/yellowfin_tuna_1798033587443.jpg',
    },
    {
      icon: <Sparkles className="h-6 w-6 text-[#073B5C]" />,
      title: t(lang, 'ob3Title'),
      body: t(lang, 'ob3Body'),
      image: '/src/assets/images/somali_lobster_1798033589078.jpg',
    },
  ];

  const active = slides[step];

  const finish = (dest: 'login' | 'role_select') => {
    completeOnboarding();
    navigate(dest);
  };

  return (
    <div className="min-h-screen bg-[#F4F8FA] flex flex-col">
      <header className="flex items-center justify-between px-5 py-4 lg:px-10">
        <BrandLogo size="sm" />
        <div className="flex items-center gap-3">
          <LangTogglePill />
          <button
            type="button"
            onClick={() => finish('login')}
            className="min-h-[40px] px-2 text-xs font-semibold text-[#4A6577] hover:text-[#073B5C] cursor-pointer"
          >
            {t(lang, 'skip')}
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-5 pb-10 lg:px-10">
        <div className="grid items-stretch gap-6 overflow-hidden rounded-3xl border border-[#DCE6EC] bg-white lg:grid-cols-2">
          <div className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[440px]">
            <FishImage src={active.image} alt={active.title} className="h-full w-full" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#073B5C]/70 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 text-white">
              <p className="font-mono text-xs font-medium tracking-wide text-white/85 tabular-nums">
                0{step + 1} / 03
              </p>
              <p className="mt-1 text-sm font-semibold">{t(lang, 'tagline')}</p>
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 lg:p-10">
            <div>
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F8FA]">
                {active.icon}
              </div>
              <h1 className="mt-6 text-2xl font-bold leading-tight text-[#073B5C] lg:text-3xl">
                {active.title}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#4A6577] lg:text-base">{active.body}</p>
            </div>

            <div className="mt-8 space-y-5">
              <div className="flex items-center gap-2">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setStep(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === step ? 'w-8 bg-[#087EAA]' : 'w-2 bg-[#DCE6EC]'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-3">
                {step < slides.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s + 1)}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#073B5C] px-5 text-sm font-semibold text-white hover:bg-[#052A42] cursor-pointer"
                  >
                    <span>{t(lang, 'continueBtn')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => finish('role_select')}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#087EAA] px-5 text-sm font-semibold text-white hover:bg-[#066387] cursor-pointer"
                  >
                    <span>{t(lang, 'getStarted')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-[#4A6577]">
                <button
                  type="button"
                  onClick={() => finish('login')}
                  className="font-semibold text-[#087EAA] hover:underline cursor-pointer"
                >
                  {t(lang, 'signIn')}
                </button>
                <PWAInstallButton />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export const LoginScreen: React.FC = () => {
  const {
    lang,
    navigate,
    login,
    quickDemoLogin,
    claimAdminPassword,
    requestPasswordReset,
    resetLocalPassword,
    bootstrapStatus,
  } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recId, setRecId] = useState('');
  const [recCode, setRecCode] = useState('');
  const [recCodeSent, setRecCodeSent] = useState(false);
  const [recPass, setRecPass] = useState('');
  const [recMsg, setRecMsg] = useState('');
  const [claimOpen, setClaimOpen] = useState(false);
  const [claimPassword, setClaimPassword] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimError, setClaimError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await login(identifier, password);
    if (!res.ok) setError(res.error ?? 'Sign in failed.');
  };

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecMsg('');
    const res = await requestPasswordReset(recId);
    if (res.ok) {
      setRecCodeSent(true);
      if (res.devResetCode) {
        setRecCode(res.devResetCode);
        setRecMsg(
          lang === 'so'
            ? `Koodhka beddelka (tijaabo): ${res.devResetCode}`
            : `Reset code issued (dev simulation): ${res.devResetCode}`
        );
      } else {
        setRecMsg(
          lang === 'so'
            ? 'Haddii akoonku jiro, koodhka beddelka waa la diray.'
            : 'If the account exists, a reset code was sent.'
        );
      }
    } else {
      setRecMsg(res.error ?? 'Failed.');
    }
  };

  const handleRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await resetLocalPassword(recId, recPass, recCode);
    if (res.ok) {
      setRecMsg(lang === 'so' ? 'Furaha waa la cusbooneysiiyay. Hadda waad gali kartaa.' : 'Password updated. You can sign in now.');
      setRecPass('');
      setRecCode('');
      setRecCodeSent(false);
    } else {
      setRecMsg(res.error ?? 'Failed.');
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError('');
    const res = await claimAdminPassword({
      email: claimEmail.trim() || undefined,
      password: claimPassword,
    });
    if (!res.ok) {
      setClaimError(res.error ?? 'Failed to configure administrator password.');
      return;
    }
    setClaimPassword('');
    setClaimOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F4F8FA] px-4 py-6 lg:flex lg:items-center lg:justify-center lg:py-10">
      <div className="mx-auto w-full max-w-5xl overflow-hidden rounded-3xl border border-[#DCE6EC] bg-white lg:grid lg:grid-cols-12">
        <div className="flex flex-col justify-between bg-[#F4F8FA] p-6 lg:col-span-5 lg:border-r lg:border-[#DCE6EC] lg:p-8">
          <div className="flex items-center justify-between gap-2">
            <LangTogglePill />
            <PWAInstallButton />
          </div>

          <div className="my-8 flex flex-col items-center text-center">
            <BrandLogo size="lg" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#4A6577]">
              {t(lang, 'homeHeroSub')}
            </p>
          </div>

          <div className="rounded-xl border border-[#DCE6EC] bg-white p-3.5 text-xs leading-relaxed text-[#4A6577]">
            <strong className="text-[#073B5C]">
              {lang === 'so' ? 'Kaydinta Server-ka:' : 'Server Backend:'}
            </strong>{' '}
            {lang === 'so'
              ? 'Xogta ganacsiga, dalabyada, iyo lacagaha EVC waxaa si ammaan ah loogu keydiyaa server-ka. Xaqiijinta EVC waa mid gacanta ah.'
              : 'Accounts, listings, orders, and EVC Plus audit logs persist on the server API with scrypt password hashing and manual admin verification.'}
          </div>
        </div>

        <div className="p-6 lg:col-span-7 lg:p-10">
          {!recoveryOpen ? (
            <>
              <h1 className="text-2xl font-bold text-[#073B5C]">{t(lang, 'welcomeBack')}</h1>
              <p className="mt-1 text-sm text-[#4A6577]">{t(lang, 'signInSubtitle')}</p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
                    {t(lang, 'emailOrPhoneLabel')}
                  </label>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="+252615000101 / fisherman@demo.so"
                    className="w-full min-h-[46px] rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-sm text-[#073B5C] focus:border-[#087EAA] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#073B5C]">
                      {t(lang, 'passwordLabel')}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryOpen(true);
                        setRecMsg('');
                      }}
                      className="text-xs font-semibold text-[#087EAA] hover:underline cursor-pointer"
                    >
                      {t(lang, 'forgotPassword')}
                    </button>
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[46px] rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-sm text-[#073B5C] focus:border-[#087EAA] focus:outline-none"
                    required
                  />
                </div>

                {error && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-[#073B5C] text-sm font-semibold text-white transition-colors hover:bg-[#052A42] cursor-pointer"
                >
                  {t(lang, 'signIn')}
                </button>
              </form>

              {bootstrapStatus.needsAdminClaim && (
                <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-amber-950">
                      {lang === 'so'
                        ? 'Dejinta koowaad ee furaha Maamulaha'
                        : 'First-run Administrator password setup'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setClaimOpen((v) => !v)}
                      className="text-xs font-semibold text-[#087EAA] hover:underline cursor-pointer"
                    >
                      {claimOpen ? t(lang, 'cancel') : lang === 'so' ? 'Deji' : 'Set Password'}
                    </button>
                  </div>
                  {claimOpen && (
                    <form onSubmit={handleClaimAdmin} className="space-y-2.5">
                      <input
                        type="email"
                        value={claimEmail}
                        onChange={(e) => setClaimEmail(e.target.value)}
                        placeholder="admin@fisheries.local (optional)"
                        className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-xs text-[#073B5C]"
                      />
                      <input
                        type="password"
                        value={claimPassword}
                        onChange={(e) => setClaimPassword(e.target.value)}
                        placeholder={lang === 'so' ? 'Furaha cusub (ugu yaraan 8 xaraf)' : 'New admin password (min 8 chars)'}
                        minLength={8}
                        required
                        className="w-full min-h-[42px] rounded-xl border border-[#DCE6EC] bg-white px-3 text-xs text-[#073B5C]"
                      />
                      {claimError && <p className="text-xs font-medium text-rose-700">{claimError}</p>}
                      <button
                        type="submit"
                        className="w-full min-h-[42px] rounded-xl bg-[#073B5C] text-xs font-semibold text-white cursor-pointer"
                      >
                        {lang === 'so' ? 'Xafid furaha maamulaha' : 'Save Administrator Password'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {bootstrapStatus.demoEnabled && (
                <div className="mt-6 border-t border-[#DCE6EC] pt-5">
                  <p className="text-xs font-semibold text-[#4A6577]">
                    {t(lang, 'quickDemoTitle')}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {ALL_ROLES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => void quickDemoLogin(r)}
                        className="min-h-[44px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-3 text-xs font-semibold text-[#073B5C] transition-colors hover:border-[#087EAA] hover:bg-white cursor-pointer"
                      >
                        {roleLabel(lang, r)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6 flex items-center justify-between text-sm">
                <span className="text-[#4A6577]">
                  {lang === 'so' ? 'Akoon cusub ma rabtaa?' : 'New to AI Fisheries?'}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('role_select')}
                  className="font-semibold text-[#087EAA] hover:underline cursor-pointer"
                >
                  {t(lang, 'register')}
                </button>
              </div>
            </>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => setRecoveryOpen(false)}
                className="mb-4 inline-flex items-center gap-1 text-xs font-semibold text-[#087EAA] hover:underline cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                {t(lang, 'back')}
              </button>
              <h2 className="text-xl font-bold text-[#073B5C]">{t(lang, 'resetPasswordTitle')}</h2>
              <p className="mt-1 text-sm text-[#4A6577]">{t(lang, 'resetPasswordNote')}</p>
              <form onSubmit={recCodeSent ? handleRecovery : handleRequestCode} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
                    {t(lang, 'emailOrPhoneLabel')}
                  </label>
                  <input
                    type="text"
                    value={recId}
                    onChange={(e) => setRecId(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
                    required
                  />
                </div>
                {recCodeSent && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
                        {lang === 'so' ? 'Koodhka beddelka' : 'Reset Code'}
                      </label>
                      <input
                        type="text"
                        value={recCode}
                        onChange={(e) => setRecCode(e.target.value)}
                        placeholder="123456"
                        className="w-full min-h-[46px] rounded-xl border border-[#DCE6EC] px-3.5 font-mono text-sm"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
                        {t(lang, 'newPasswordLabel')}
                      </label>
                      <input
                        type="password"
                        value={recPass}
                        onChange={(e) => setRecPass(e.target.value)}
                        className="w-full min-h-[46px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
                        required
                        minLength={6}
                      />
                    </div>
                  </>
                )}
                {recMsg && (
                  <p className="rounded-xl bg-[#F4F8FA] px-3.5 py-2.5 text-xs font-medium text-[#073B5C]">
                    {recMsg}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-[#087EAA] text-sm font-semibold text-white hover:bg-[#066387] cursor-pointer"
                >
                  {recCodeSent
                    ? t(lang, 'save')
                    : lang === 'so'
                    ? 'Codso koodhka beddelka'
                    : 'Request Reset Code'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const RoleSelectScreen: React.FC = () => {
  const { lang, setPendingRole, navigate } = useApp();

  const roles: Array<{ role: UserRole; icon: React.ReactNode; descEn: string; descSo: string }> = [
    {
      role: 'fisherman',
      icon: <Anchor className="h-6 w-6 text-[#087EAA]" />,
      descEn: 'Publish daily catches, upload photos, set USD/SOS prices, and track sales.',
      descSo: 'Daabac kalluunka maalinlaha ah, soo geli sawirro, deji qiimo USD/SOS, oo la soco iibka.',
    },
    {
      role: 'supplier',
      icon: <Store className="h-6 w-6 text-[#20B8B0]" />,
      descEn: 'Manage seafood inventory, minimum order sizes, delivery fees, and cold-chain orders.',
      descSo: 'Maamul kaydka kalluunka, ugu yaraan dalabka, khidmada gaarsiinta, iyo dalabyada qabow.',
    },
    {
      role: 'trader',
      icon: <ArrowLeftRight className="h-6 w-6 text-[#087EAA]" />,
      descEn: 'Buy and sell wholesale catches across Somali ports with full order and EVC tracking.',
      descSo: 'Iibso kana iibi kalluun jumlad ah dekedaha Soomaaliya adigoo raacaya EVC Plus.',
    },
    {
      role: 'buyer',
      icon: <ShoppingBag className="h-6 w-6 text-[#073B5C]" />,
      descEn: 'Browse seafood, compare USD/SOS pricing, checkout via cart, and submit EVC references.',
      descSo: 'Baadh kalluunka, isbarbar dhig USD/SOS, ku iibso gaariga, oo soo gudbi tixraaca EVC.',
    },
    {
      role: 'restaurant_hotel',
      icon: <UtensilsCrossed className="h-6 w-6 text-[#20B8B0]" />,
      descEn: 'Source reliable daily seafood supplies for kitchens, menus, and hospitality orders.',
      descSo: 'Ka hel kalluun cusub oo joogto ah makhaayadaha iyo hoteelada.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F8FA] px-4 py-6 lg:py-10">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('login')}
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#073B5C] hover:text-[#087EAA] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            {t(lang, 'back')}
          </button>
          <LangTogglePill />
        </div>

        <div className="mt-6 flex flex-col items-center text-center">
          <BrandLogo size="md" />
          <h1 className="mt-5 text-2xl font-bold text-[#073B5C] lg:text-3xl">
            {t(lang, 'chooseRoleTitle')}
          </h1>
          <p className="mt-1.5 max-w-lg text-sm text-[#4A6577]">{t(lang, 'chooseRoleSubtitle')}</p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((item) => (
            <button
              key={item.role}
              type="button"
              onClick={() => {
                setPendingRole(item.role);
                navigate('register');
              }}
              className="group flex flex-col items-start rounded-2xl border border-[#DCE6EC] bg-white p-6 text-left transition-all hover:border-[#087EAA] hover:shadow-md cursor-pointer"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F4F8FA]">
                {item.icon}
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#073B5C]">{roleLabel(lang, item.role)}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4A6577]">
                {lang === 'so' ? item.descSo : item.descEn}
              </p>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#087EAA] group-hover:translate-x-0.5 transition-transform">
                {t(lang, 'continueBtn')} <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const RegisterScreen: React.FC = () => {
  const { lang, pendingRole, currentUser, navigate, register, verifyUserAccount } = useApp();
  const role: UserRole = pendingRole ?? 'fisherman';

  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [location, setLocation] = useState<string>('Mogadishu');
  const [bio, setBio] = useState('');
  const [error, setError] = useState('');
  const [verifyCodeIssued, setVerifyCodeIssued] = useState<string | null>(null);
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyError, setVerifyError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await register({
      fullName,
      email,
      phone,
      password,
      role,
      businessName,
      location,
      bio,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not register.');
      return;
    }
    setVerifyCodeIssued(res.code ?? null);
    setVerifyInput(res.code ?? '');
    if (!res.code) {
      navigate(destForRole(role));
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const res = await verifyUserAccount(currentUser.id, verifyInput);
    if (!res.ok) {
      setVerifyError(res.error ?? 'Invalid code.');
      return;
    }
    navigate(destForRole(currentUser.role));
  };

  if (verifyCodeIssued && currentUser) {
    return (
      <div className="min-h-screen bg-[#F4F8FA] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl border border-[#DCE6EC] bg-white p-7">
          <div className="flex justify-center">
            <CheckCircle2 className="h-12 w-12 text-[#20B8B0]" />
          </div>
          <h1 className="mt-4 text-center text-xl font-bold text-[#073B5C]">
            {t(lang, 'verifyAccountTitle')}
          </h1>
          <p className="mt-1 text-center text-xs font-medium text-[#4A6577]">
            {accountStatusLabel(lang, currentUser.accountStatus)}
          </p>
          <p className="mt-3 text-center text-sm text-[#4A6577]">
            {lang === 'so'
              ? `Koodhka xaqiijinta tijaabada: ${verifyCodeIssued}`
              : `Simulated verification code for this local prototype: ${verifyCodeIssued}`}
          </p>
          <form onSubmit={handleVerify} className="mt-5 space-y-4">
            <input
              type="text"
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
              placeholder="123456"
              className="w-full min-h-[48px] rounded-xl border border-[#DCE6EC] px-4 text-center font-mono text-lg tracking-widest tabular-nums"
            />
            {verifyError && <p className="text-xs font-medium text-rose-700">{verifyError}</p>}
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#087EAA] text-sm font-semibold text-white cursor-pointer"
            >
              {t(lang, 'continueBtn')}
            </button>
            <button
              type="button"
              onClick={() => navigate(destForRole(currentUser.role))}
              className="w-full min-h-[40px] text-xs font-semibold text-[#4A6577] hover:text-[#073B5C] cursor-pointer"
            >
              {t(lang, 'skip')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F8FA] px-4 py-6 lg:py-10">
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#DCE6EC] bg-white p-6 lg:p-9">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('role_select')}
            className="inline-flex min-h-[40px] items-center gap-1 text-sm font-semibold text-[#073B5C] hover:text-[#087EAA] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            {t(lang, 'back')}
          </button>
          <BrandLogo size="sm" />
        </div>

        <div className="mt-5">
          <p className="text-xs font-semibold text-[#087EAA]">{roleLabel(lang, role)}</p>
          <h1 className="mt-1 text-2xl font-bold text-[#073B5C]">{t(lang, 'register')}</h1>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
                {t(lang, 'fullNameLabel')}
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
                {t(lang, 'businessNameLabel')}
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
                {t(lang, 'phoneLabel')}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+252 61 ..."
                required
                className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
                Email ({lang === 'so' ? 'Ikhtiyaari' : 'Optional'})
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
                {t(lang, 'passwordLabel')}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
                className="w-full min-h-[44px] rounded-xl border border-[#DCE6EC] px-3.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#073B5C]">
              {t(lang, 'bioLabel')}
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-[#DCE6EC] px-3.5 py-2.5 text-sm"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#073B5C] text-sm font-semibold text-white hover:bg-[#052A42] cursor-pointer"
          >
            {t(lang, 'register')}
          </button>
        </form>
      </div>
    </div>
  );
};
