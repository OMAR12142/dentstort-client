import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  Award,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  FileText,
  Gem,
  Hash,
  Infinity as InfinityIcon,
  Layers,
  Loader2,
  Lock,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
  Building2,
  Briefcase,
  Activity,
  XCircle,
  ArrowUpRight,
} from 'lucide-react';
import SEO from '../components/common/SEO';
import { usePlan } from '../hooks/usePlan';
import {
  useMySubscription,
  useCancelActivationRequest,
  usePlanCatalog,
} from '../hooks/useSubscription';
import { useAuthStore } from '../store/authStore';
import {
  PLAN_CATALOG,
  normalizeBillingCycle,
  formatPlanPrice,
} from '../config/planCatalog';

const DAY_MS = 86400000;
const SUPPORT_WHATSAPP = (import.meta.env.VITE_SUPPORT_WHATSAPP || '201098854397').replace(/\D/g, '');

export default function BillingPage() {
  const { t, i18n } = useTranslation(['subscription', 'common']);
  const isArabic = i18n.language?.startsWith('ar');
  const dateLocale = isArabic ? 'ar-EG' : 'en-US';
  const user = useAuthStore((s) => s.user);

  const {
    effectivePlan,
    isStarter,
    isElite,
    isLifetime,
    isFoundingMember,
    isPendingVerification,
    isDowngraded,
    subscription,
    planSummary,
    limits,
    can,
    getLimit,
    openUpgradeModal,
  } = usePlan();

  const { data: subData, isLoading } = useMySubscription(true);
  const { data: catalogData } = usePlanCatalog();
  const { mutateAsync: cancelRequest, isPending: isCancelling } = useCancelActivationRequest();
  const [mountNowMs] = useState(() => Date.now());

  const usage = subData?.usage || null;
  const catalog = catalogData?.plans || PLAN_CATALOG;
  const activeSub = subData?.subscription || subscription || {};
  const rawStatus =
    planSummary?.status ||
    activeSub?.status ||
    'active';
  const hasLifetimeAccess = Boolean(isLifetime || isFoundingMember);
  const effectiveStatus = hasLifetimeAccess ? 'active' : rawStatus;

  const periodStartRaw = planSummary?.currentPeriodStart || activeSub?.currentPeriodStart || null;
  const periodEndRaw = planSummary?.currentPeriodEnd || activeSub?.currentPeriodEnd || null;

  const formatDate = (val) => {
    if (!val) return t('subscription:billingPage.notProvided');
    try {
      return new Date(val).toLocaleDateString(dateLocale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return t('subscription:billingPage.notProvided');
    }
  };

  const periodMetrics = (() => {
    if (hasLifetimeAccess || effectivePlan === 'starter' || !periodEndRaw) {
      return null;
    }
    const endMs = new Date(periodEndRaw).getTime();
    if (!Number.isFinite(endMs)) return null;
    const startMs = periodStartRaw ? new Date(periodStartRaw).getTime() : endMs - 30 * DAY_MS;
    const totalMs = Math.max(DAY_MS, endMs - (Number.isFinite(startMs) ? startMs : endMs - 30 * DAY_MS));
    const remainingMs = Math.max(0, endMs - mountNowMs);
    const totalDays = Math.max(1, Math.round(totalMs / DAY_MS));
    const remainingDays = Math.max(0, Math.ceil(remainingMs / DAY_MS));
    const remainingPct = Math.max(4, Math.min(100, Math.round((remainingMs / totalMs) * 100)));

    return {
      totalDays,
      remainingDays,
      remainingPct,
      isExpiringSoon: remainingDays <= 7,
    };
  })();

  const TierIcon = effectivePlan === 'elite' ? Gem : effectivePlan === 'pro' ? Crown : Layers;
  const tierName = t(`subscription:planNames.${effectivePlan}`);
  const normalizedRenewCycle = normalizeBillingCycle(activeSub?.billingCycle, 'annual');

  const pendingPlan = activeSub?.requestedPlan === 'elite' ? 'elite' : 'pro';
  const pendingCycle = normalizeBillingCycle(activeSub?.requestedCycle, 'annual');
  const pendingCurrency = ['EGP', 'SAR', 'USD'].includes(activeSub?.requestedCurrency)
    ? activeSub.requestedCurrency
    : 'EGP';
  const pendingServerPrice = catalog?.[pendingPlan]?.prices?.[pendingCurrency]?.[pendingCycle];
  const pendingAmount =
    pendingServerPrice !== undefined
      ? pendingCurrency === 'USD'
        ? `$${pendingServerPrice.toLocaleString()}`
        : `${Number(pendingServerPrice).toLocaleString()} ${
            pendingCurrency === 'SAR'
              ? isArabic
                ? 'ر.س'
                : 'SAR'
              : isArabic
                ? 'ج.م'
                : 'EGP'
          }`
      : formatPlanPrice(pendingPlan, pendingCurrency, pendingCycle, isArabic);

  const pendingWhatsappHref = (() => {
    const msg = t('subscription:modal.whatsappPrefill', {
      amount: pendingAmount,
      name: user?.name || 'Doctor',
      email: user?.email || '',
      plan: t(`subscription:planNames.${pendingPlan}`),
      cycle: t(`subscription:billing.${pendingCycle}`),
      reference: activeSub?.manualReference || '-',
    });
    return `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`;
  })();

  const handleCancelPending = async () => {
    if (isCancelling) return;
    try {
      await cancelRequest();
      toast.success(t('subscription:modal.cancelSuccessToast'));
    } catch (err) {
      toast.error(err?.response?.data?.message || t('subscription:modal.cancelFailedToast'));
    }
  };

  const quotaRows = [
    {
      key: 'patients',
      icon: Users,
      label: t('subscription:billingPage.usagePatients'),
      current: usage?.activePatients,
      limit: getLimit('maxPatients'),
    },
    {
      key: 'sessions',
      icon: Activity,
      label: t('subscription:billingPage.usageSessions'),
      current: usage?.totalSessions,
      limit: getLimit('maxSessions'),
      note: t('subscription:billingPage.photosPerSessionValue', {
        count: limits?.maxSessionImages ?? 1,
      }),
    },
    {
      key: 'clinics',
      icon: Building2,
      label: t('subscription:billingPage.usageClinics'),
      current: usage?.clinics,
      limit: getLimit('maxClinics'),
    },
    {
      key: 'cases',
      icon: Briefcase,
      label: t('subscription:billingPage.usageCases'),
      current: usage?.publishedCases,
      limit: getLimit('maxPublishedCases'),
      note: t('subscription:billingPage.photosPerCaseValue', {
        count: limits?.maxCaseImages ?? 2,
      }),
    },
  ];

  const capabilityItems = [
    {
      key: 'video',
      icon: Video,
      label: t('subscription:billingPage.features.video'),
      enabled: can('allowPortfolioVideo'),
    },
    {
      key: 'pdfExport',
      icon: FileText,
      label: t('subscription:billingPage.features.pdfExport'),
      enabled: can('allowLookbookPdf'),
    },
    {
      key: 'jpegExport',
      icon: Layers,
      label: t('subscription:billingPage.features.jpegExport'),
      enabled: can('allowJpegExport'),
    },
    {
      key: 'pptxExport',
      icon: Sparkles,
      label: t('subscription:billingPage.features.pptxExport'),
      enabled: can('allowPptxExport'),
    },
    {
      key: 'flipbook',
      icon: Briefcase,
      label: t('subscription:billingPage.features.flipbook'),
      enabled: can('allowFlipbook'),
    },
    {
      key: 'financialAnalytics',
      icon: CreditCard,
      label: t('subscription:billingPage.features.financialAnalytics'),
      enabled: can('allowFinancialAnalytics'),
    },
    {
      key: 'financialExports',
      icon: FileText,
      label: t('subscription:billingPage.features.financialExports'),
      enabled: can('allowFinancialExports'),
    },
    {
      key: 'careerAnalytics',
      icon: Activity,
      label: t('subscription:billingPage.features.careerAnalytics'),
      enabled: can('allowCareerAnalytics'),
    },
  ];

  const providerKey = ['manual_instapay', 'manual_wallet', 'admin_grant', 'none'].includes(
    activeSub?.provider
  )
    ? activeSub.provider
    : 'none';

  const cycleKey = hasLifetimeAccess
    ? 'lifetime'
    : effectivePlan === 'starter' && !isDowngraded
      ? 'free'
      : ['monthly', 'quarterly', 'semiannual', 'annual', 'lifetime'].includes(activeSub?.billingCycle)
        ? activeSub.billingCycle
        : 'monthly';

  const statusBadgeClasses =
    effectiveStatus === 'pending_verification'
      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
      : effectiveStatus === 'expired' || effectiveStatus === 'canceled' || effectiveStatus === 'past_due'
        ? 'bg-error/10 text-error border-error/25'
        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';

  if (isLoading && !subData && !user) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-base-100" />
        <div className="h-56 rounded-2xl bg-base-100" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-64 rounded-2xl bg-base-100" />
          <div className="h-64 rounded-2xl bg-base-100" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <SEO
        title={`${t('subscription:billingPage.seoTitle')} | DentStory`}
        description={t('subscription:billingPage.pageSubtitle')}
      />

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-base-content tracking-tight">
            {t('subscription:billingPage.pageTitle')}
          </h1>
          <p className="text-sm text-base-content/65 mt-1">
            {t('subscription:billingPage.pageSubtitle')}
          </p>
        </div>

        <Link
          to="/pricing"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-primary hover:underline self-start sm:self-auto"
        >
          <span>{t('subscription:billingPage.comparePlansLink')}</span>
          <ArrowUpRight size={15} className="shrink-0 rtl:-scale-x-100" />
        </Link>
      </div>

      {/* 1. Active Membership Hero Card */}
      <section className="rounded-3xl bg-base-100 border border-neutral-light shadow-sm p-5 sm:p-7 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className={`w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 border ${
                effectivePlan === 'elite'
                  ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25'
                  : effectivePlan === 'pro'
                    ? 'bg-primary/12 text-primary border-primary/25'
                    : 'bg-base-200 text-base-content/70 border-neutral-light'
              }`}
            >
              <TierIcon size={24} />
            </div>

            <div className="min-w-0 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-base-content/50">
                {t('subscription:billingPage.currentTierLabel')}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black text-base-content">
                  {tierName}
                </h2>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold ${statusBadgeClasses}`}
                >
                  {effectiveStatus === 'pending_verification' ? (
                    <Clock size={12} className="shrink-0" />
                  ) : effectiveStatus === 'active' ? (
                    <CheckCircle2 size={12} className="shrink-0" />
                  ) : (
                    <XCircle size={12} className="shrink-0" />
                  )}
                  <span>{t(`subscription:billingPage.status.${effectiveStatus}`)}</span>
                </span>

                {hasLifetimeAccess && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-extrabold">
                    <Award size={12} className="shrink-0" />
                    <span>
                      {isFoundingMember
                        ? t('subscription:badges.foundingLifetime')
                        : t('subscription:badges.lifetime')}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 2. Explicit Self-Service Action Bar */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
            {isStarter ? (
              <>
                <Link
                  to="/pricing"
                  className="btn btn-sm sm:btn-md btn-ghost border border-neutral-light rounded-xl font-bold"
                >
                  {t('subscription:billingPage.explorePlansBtn')}
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    openUpgradeModal({
                      defaultPlan: isDowngraded && activeSub?.plan === 'elite' ? 'elite' : 'pro',
                      defaultCycle: 'annual',
                    })
                  }
                  className="btn btn-sm sm:btn-md btn-primary rounded-xl font-bold gap-2 cursor-pointer"
                >
                  <Crown size={16} />
                  <span>{t('subscription:billingPage.upgradePlanBtn')}</span>
                </button>
              </>
            ) : hasLifetimeAccess ? (
              isElite ? (
                <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs sm:text-sm font-extrabold">
                  <Award size={16} className="shrink-0" />
                  <span>
                    {isFoundingMember
                      ? t('subscription:billingPage.activeFoundingLifetimeBadge')
                      : t('subscription:billingPage.activeLifetimeBadge')}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary/10 border border-primary/25 text-primary text-xs font-bold">
                    <Award size={15} />
                    <span>{t('subscription:billingPage.activeLifetimeBadge')}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      openUpgradeModal({
                        defaultPlan: 'elite',
                        defaultCycle: 'annual',
                        mode: 'upgrade',
                      })
                    }
                    className="btn btn-sm sm:btn-md btn-primary rounded-xl font-bold gap-2 cursor-pointer"
                  >
                    <Gem size={16} />
                    <span>{t('subscription:billingPage.upgradeToEliteBtn')}</span>
                  </button>
                </div>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    openUpgradeModal({
                      defaultPlan: effectivePlan === 'elite' ? 'elite' : 'pro',
                      defaultCycle: normalizedRenewCycle,
                      mode: 'renewal',
                    })
                  }
                  className="btn btn-sm sm:btn-md btn-primary rounded-xl font-bold gap-2 cursor-pointer"
                >
                  <CalendarPlus size={16} />
                  <span>{t('subscription:billingPage.extendRenewBtn')}</span>
                </button>

                {effectivePlan === 'pro' && (
                  <button
                    type="button"
                    onClick={() =>
                      openUpgradeModal({
                        defaultPlan: 'elite',
                        defaultCycle: 'annual',
                        mode: 'upgrade',
                      })
                    }
                    className="btn btn-sm sm:btn-md btn-ghost border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 rounded-xl font-bold gap-2 cursor-pointer"
                  >
                    <Gem size={16} />
                    <span>{t('subscription:billingPage.upgradeToEliteBtn')}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Period & Remaining Days Meter OR Lifetime Status */}
        {hasLifetimeAccess ? (
          <div className="rounded-2xl bg-amber-500/8 border border-amber-500/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <InfinityIcon size={20} />
              </div>
              <div>
                <p className="text-sm font-black text-base-content">
                  {t('subscription:billingPage.lifetimeNeverExpires')}
                </p>
                <p className="text-xs text-base-content/70 mt-0.5 leading-relaxed">
                  {isElite
                    ? t('subscription:billingPage.noRenewalNeededNote')
                    : t('subscription:billingPage.proLifetimeNote')}
                </p>
              </div>
            </div>
            {periodStartRaw && (
              <div className="text-xs text-base-content/65 font-semibold tabular-nums shrink-0">
                {t('subscription:billingPage.periodStartLabel')}:{' '}
                <span className="text-base-content font-bold">{formatDate(periodStartRaw)}</span>
              </div>
            )}
          </div>
        ) : periodMetrics ? (
          <div className="rounded-2xl bg-base-200/70 border border-neutral-light p-4 sm:p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm tabular-nums">
              <div>
                <p className="text-[11px] font-bold text-base-content/55">
                  {t('subscription:billingPage.periodStartLabel')}
                </p>
                <p className="font-bold text-base-content mt-0.5">
                  {formatDate(periodStartRaw)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold text-base-content/55">
                  {t('subscription:billingPage.periodEndLabel')}
                </p>
                <p className="font-bold text-base-content mt-0.5">
                  {formatDate(periodEndRaw)}
                </p>
              </div>
              <div className="sm:text-end">
                <p className="text-[11px] font-bold text-base-content/55">
                  {t('subscription:billingPage.elapsedProgressLabel')}
                </p>
                <p
                  className={`font-black mt-0.5 ${
                    periodMetrics.isExpiringSoon ? 'text-amber-600 dark:text-amber-400' : 'text-primary'
                  }`}
                >
                  {t('subscription:billingPage.remainingDaysLabel', {
                    count: periodMetrics.remainingDays,
                  })}
                </p>
              </div>
            </div>

            <div className="w-full h-2.5 rounded-full bg-base-100 border border-neutral-light overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  periodMetrics.isExpiringSoon ? 'bg-amber-500' : 'bg-primary'
                }`}
                style={{ width: `${periodMetrics.remainingPct}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-base-200/70 border border-neutral-light p-4 text-xs sm:text-sm text-base-content/75 leading-relaxed">
            {isDowngraded
              ? t('subscription:billingPage.expiredPeriodNote')
              : t('subscription:billingPage.starterPeriodNote')}
          </div>
        )}

        {/* Pending Verification Banner */}
        {isPendingVerification && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Clock size={19} />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-black text-base-content">
                  {t('subscription:billingPage.pendingBannerTitle')}
                </p>
                <p className="text-xs text-base-content/75 leading-relaxed">
                  {t('subscription:billingPage.pendingBannerBody', {
                    plan: t(`subscription:planNames.${pendingPlan}`),
                    cycle: t(`subscription:billing.${pendingCycle}`),
                  })}
                </p>
                {activeSub?.manualReference && (
                  <p className="text-xs font-semibold text-base-content/75">
                    {t('subscription:billingPage.referenceLabel')}:{' '}
                    <span dir="ltr" className="font-mono font-bold text-base-content tabular-nums">
                      {activeSub.manualReference}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={pendingWhatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm bg-emerald-600 hover:bg-emerald-700 text-white border-0 rounded-xl gap-1.5 font-bold text-xs"
              >
                <MessageCircle size={14} />
                <span>{t('subscription:modal.whatsappButton')}</span>
              </a>
              <button
                type="button"
                onClick={handleCancelPending}
                disabled={isCancelling}
                className="btn btn-sm btn-ghost border border-neutral-light rounded-xl gap-1.5 font-bold text-xs text-error hover:bg-error/10 cursor-pointer"
              >
                {isCancelling ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <XCircle size={14} />
                )}
                <span>{t('subscription:modal.cancelRequest')}</span>
              </button>
            </div>
          </div>
        )}

        <div className="pt-1 border-t border-neutral-light/70 flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link
            to="/pricing"
            className="inline-flex items-center gap-1 font-bold text-base-content/70 hover:text-primary transition-colors"
          >
            <span>{t('subscription:billingPage.comparePlansLink')}</span>
            <ArrowUpRight size={13} className="rtl:-scale-x-100" />
          </Link>
        </div>
      </section>

      {/* Bottom 2-Column Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 3. Included Plan Entitlements & Current Usage Card */}
        <section className="lg:col-span-2 rounded-3xl bg-base-100 border border-neutral-light shadow-sm p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="text-lg font-black text-base-content">
              {t('subscription:billingPage.entitlementsTitle')}
            </h3>
            <p className="text-xs sm:text-sm text-base-content/65 mt-0.5">
              {t('subscription:billingPage.entitlementsSubtitle')}
            </p>
          </div>

          {/* Quotas & Live Usage */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {quotaRows.map((row) => {
              const IconComp = row.icon;
              const isUnlimited = row.limit === null || row.limit === undefined;
              const currentCount = typeof row.current === 'number' ? row.current : 0;
              return (
                <div
                  key={row.key}
                  className="rounded-2xl bg-base-200/60 border border-neutral-light p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-base-100 border border-neutral-light text-primary flex items-center justify-center shrink-0">
                      <IconComp size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-base-content truncate">{row.label}</p>
                      {row.note && (
                        <p className="text-[11px] text-base-content/60 truncate">{row.note}</p>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-black text-base-content tabular-nums shrink-0">
                    {usage ? `${currentCount.toLocaleString(dateLocale)} / ` : ''}
                    {isUnlimited
                      ? t('subscription:billingPage.unlimited')
                      : Number(row.limit).toLocaleString(dateLocale)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Capability Flags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {capabilityItems.map((item) => {
              const CapIcon = item.icon;
              return (
                <div
                  key={item.key}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs ${
                    item.enabled
                      ? 'bg-base-200/40 border-neutral-light text-base-content'
                      : 'bg-base-200/20 border-neutral-light/60 text-base-content/50'
                  }`}
                >
                  <span className="flex items-center gap-2 font-semibold min-w-0">
                    <CapIcon
                      size={14}
                      className={item.enabled ? 'text-primary shrink-0' : 'text-base-content/40 shrink-0'}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.enabled ? (
                    <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Lock size={14} className="text-base-content/40 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Permanence Guarantee */}
          <div className="rounded-2xl bg-primary/5 border border-primary/20 p-3.5 flex items-start gap-2.5 text-xs text-base-content/80">
            <ShieldCheck size={16} className="text-primary shrink-0 mt-0.5" />
            <p className="leading-relaxed font-medium">
              {t('subscription:billingPage.permanenceStrip')}
            </p>
          </div>
        </section>

        {/* 4. Billing & Payment Details Card */}
        <section className="rounded-3xl bg-base-100 border border-neutral-light shadow-sm p-5 sm:p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <CreditCard size={18} className="text-primary shrink-0" />
            <h3 className="text-lg font-black text-base-content">
              {t('subscription:billingPage.detailsTitle')}
            </h3>
          </div>

          <div className="space-y-3 text-xs sm:text-sm">
            <div className="rounded-2xl bg-base-200/60 border border-neutral-light p-3.5 space-y-1">
              <p className="text-[11px] font-bold text-base-content/55 flex items-center gap-1.5">
                <CreditCard size={12} />
                <span>{t('subscription:billingPage.providerLabel')}</span>
              </p>
              <p className="font-bold text-base-content">
                {t(`subscription:billingPage.providers.${providerKey}`)}
              </p>
            </div>

            <div className="rounded-2xl bg-base-200/60 border border-neutral-light p-3.5 space-y-1">
              <p className="text-[11px] font-bold text-base-content/55 flex items-center gap-1.5">
                <Hash size={12} />
                <span>{t('subscription:billingPage.referenceLabel')}</span>
              </p>
              <p
                dir="ltr"
                className="font-mono font-bold text-base-content tabular-nums break-all"
              >
                {activeSub?.manualReference || t('subscription:billingPage.notProvided')}
              </p>
            </div>

            <div className="rounded-2xl bg-base-200/60 border border-neutral-light p-3.5 space-y-1">
              <p className="text-[11px] font-bold text-base-content/55 flex items-center gap-1.5">
                <RefreshCw size={12} />
                <span>{t('subscription:billingPage.cycleLabel')}</span>
              </p>
              <p className="font-bold text-base-content">
                {t(`subscription:billingPage.cycles.${cycleKey}`)}
              </p>
            </div>

            <div className="rounded-2xl bg-base-200/60 border border-neutral-light p-3.5 space-y-1">
              <p className="text-[11px] font-bold text-base-content/55 flex items-center gap-1.5">
                <CalendarDays size={12} />
                <span>{t('subscription:billingPage.lastUpdatedLabel')}</span>
              </p>
              <p className="font-bold text-base-content tabular-nums">
                {formatDate(periodStartRaw || user?.createdAt)}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
