import { useState, useEffect, useMemo } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Check,
  CheckCircle2,
  Copy,
  Layers,
  Crown,
  Gem,
  ShieldCheck,
  Clock,
  Loader2,
  Smartphone,
  Landmark,
  AlertCircle,
  MessageCircle,
  XCircle,
  RotateCcw,
  CalendarPlus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import { useUpgradeModalStore } from '../../store/upgradeModalStore';
import { usePlan } from '../../hooks/usePlan';
import {
  usePlanCatalog,
  useRequestActivation,
  useCancelActivationRequest,
} from '../../hooks/useSubscription';
import {
  BILLING_CYCLES,
  CYCLE_DAYS,
  PLAN_CATALOG,
  normalizeBillingCycle,
  formatPlanPrice,
  formatEquivalentMonthlyPrice,
} from '../../config/planCatalog';

const INSTAPAY_HANDLE = import.meta.env.VITE_INSTAPAY_HANDLE || '01019876800';
const WALLET_NUMBER = import.meta.env.VITE_WALLET_NUMBER || '01090650386';
const SUPPORT_WHATSAPP = (import.meta.env.VITE_SUPPORT_WHATSAPP || '201098854397').replace(/\D/g, '');

export default function UpgradeModal() {
  const isOpen = useUpgradeModalStore((s) => s.isOpen);
  const mode = useUpgradeModalStore((s) => s.mode);
  const defaultPlan = useUpgradeModalStore((s) => s.defaultPlan);
  const defaultCycle = useUpgradeModalStore((s) => s.defaultCycle);
  const defaultCurrency = useUpgradeModalStore((s) => s.defaultCurrency);

  return (
    <AnimatePresence>
      {isOpen && (
        <UpgradeModalContent
          key={`${mode}-${defaultPlan}-${defaultCycle}-${defaultCurrency}`}
        />
      )}
    </AnimatePresence>
  );
}

const DAY_MS = 86400000;

function UpgradeModalContent() {
  const { t, i18n } = useTranslation(['subscription', 'common']);
  const isArabic = i18n.language?.startsWith('ar');
  const dateLocale = isArabic ? 'ar-EG' : 'en-US';

  const user = useAuthStore((s) => s.user);
  const {
    mode: modalMode,
    defaultPlan,
    defaultCycle,
    defaultCurrency,
    triggerFeature,
    triggerMessage,
    quotaInfo,
    closeUpgradeModal,
  } = useUpgradeModalStore();

  const {
    isPendingVerification,
    subscription,
    planSummary,
    effectivePlan,
    isLifetime,
  } = usePlan();

  const { data: catalogData } = usePlanCatalog();
  const { mutateAsync: requestActivation, isPending: isSubmitting } = useRequestActivation();
  const { mutateAsync: cancelRequest, isPending: isCancelling } = useCancelActivationRequest();

  const [selectedPlan, setSelectedPlan] = useState(
    defaultPlan === 'elite' ? 'elite' : 'pro'
  );
  const [selectedCycle, setSelectedCycle] = useState(
    normalizeBillingCycle(defaultCycle, 'annual')
  );
  const [selectedCurrency, setSelectedCurrency] = useState(
    ['EGP', 'SAR', 'USD'].includes(defaultCurrency) ? defaultCurrency : 'EGP'
  );
  const [provider, setProvider] = useState('manual_instapay');
  const [manualReference, setManualReference] = useState('');
  const [copiedKey, setCopiedKey] = useState(null);
  const [mountNowMs] = useState(() => Date.now());

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeUpgradeModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeUpgradeModal]);

  const catalog = catalogData?.plans || PLAN_CATALOG;
  const activePlanId = selectedPlan === 'elite' ? 'elite' : 'pro';
  const activePlanName = t(`subscription:planNames.${activePlanId}`);

  const currentPeriodEnd = planSummary?.currentPeriodEnd || subscription?.currentPeriodEnd || null;
  const currentPeriodEndMs = currentPeriodEnd ? new Date(currentPeriodEnd).getTime() : 0;
  const isRenewal = Boolean(
    subscription?.plan === activePlanId &&
      ['active', 'pending_verification'].includes(subscription?.status) &&
      !isLifetime &&
      currentPeriodEndMs > mountNowMs
  );

  const renewalTimeline = useMemo(() => {
    if (!isRenewal) return null;
    const addedDays = CYCLE_DAYS[selectedCycle] || 30;
    const baseMs = Math.max(mountNowMs, currentPeriodEndMs);
    const extendedEndMs = baseMs + addedDays * DAY_MS;
    const fmtDate = (ms) =>
      new Date(ms).toLocaleDateString(dateLocale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    return {
      currentExpiry: fmtDate(currentPeriodEndMs),
      addedDays,
      newExpiry: fmtDate(extendedEndMs),
    };
  }, [isRenewal, selectedCycle, mountNowMs, currentPeriodEndMs, dateLocale]);

  const formattedAmount = useMemo(() => {
    const serverPrice = catalog?.[activePlanId]?.prices?.[selectedCurrency]?.[selectedCycle];
    if (serverPrice !== undefined) {
      if (selectedCurrency === 'USD') return `$${serverPrice.toLocaleString()}`;
      const unit = selectedCurrency === 'SAR' ? (isArabic ? 'ر.س' : 'SAR') : (isArabic ? 'ج.م' : 'EGP');
      return `${Number(serverPrice).toLocaleString()} ${unit}`;
    }
    return formatPlanPrice(activePlanId, selectedCurrency, selectedCycle, isArabic);
  }, [catalog, activePlanId, selectedCurrency, selectedCycle, isArabic]);

  const highlights = useMemo(() => {
    const raw = t(
      activePlanId === 'elite'
        ? 'subscription:pricingSection.eliteFeatures'
        : 'subscription:pricingSection.proFeatures',
      { returnObjects: true }
    );
    return Array.isArray(raw) ? raw.slice(0, 5) : [];
  }, [t, activePlanId]);

  const handleCopy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error(text);
    }
  };

  const buildWhatsappHref = (planNameOverride, cycleOverride, amountOverride, refOverride) => {
    const msg = t('subscription:modal.whatsappPrefill', {
      amount: amountOverride || formattedAmount,
      name: user?.name || 'Doctor',
      email: user?.email || '',
      plan: planNameOverride || activePlanName,
      cycle: t(`subscription:billing.${cycleOverride || selectedCycle}`),
      reference: refOverride || manualReference.trim() || '-',
    });
    return `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`;
  };

  const handleSubmitActivation = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const cleanRef =
      manualReference.trim() ||
      (provider === 'manual_wallet' ? 'Wallet Transfer' : 'InstaPay Transfer');
    try {
      await requestActivation({
        requestedPlan: activePlanId,
        requestedCycle: selectedCycle,
        requestedCurrency: selectedCurrency,
        provider,
        manualReference: cleanRef,
      });
      toast.success(t('subscription:modal.requestSubmittedToast'));
    } catch (err) {
      toast.error(err?.response?.data?.message || t('subscription:modal.requestFailedToast'));
    }
  };

  const handleCancelPending = async () => {
    if (isCancelling) return;
    try {
      await cancelRequest();
      toast.success(t('subscription:modal.cancelSuccessToast'));
    } catch {
      toast.error(t('subscription:modal.cancelFailedToast'));
    }
  };

  const pendingPlanName = t(`subscription:planNames.${subscription?.requestedPlan || 'pro'}`);
  const pendingCycle = subscription?.requestedCycle || 'annual';
  const pendingAmount = formatPlanPrice(
    subscription?.requestedPlan || 'pro',
    subscription?.requestedCurrency || 'EGP',
    pendingCycle,
    isArabic
  );

  return (
    <Motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="fixed inset-0 z-[130] flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
    >
      <div
        onClick={closeUpgradeModal}
        className="absolute inset-0 bg-black/65 backdrop-blur-sm cursor-pointer"
      />

      <Motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-2xl max-h-[92dvh] bg-base-200 text-base-content border border-neutral-light rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-neutral-light bg-base-100/70 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/12 border border-primary/25 text-primary flex items-center justify-center shrink-0">
              {isRenewal ? <RotateCcw size={20} /> : <Crown size={20} />}
            </div>
            <div className="min-w-0">
              <h2 id="upgrade-modal-title" className="text-base sm:text-lg font-black text-base-content leading-tight">
                {isRenewal
                  ? t('subscription:modal.renewTitle', { planName: activePlanName })
                  : t('subscription:modal.title')}
              </h2>
              <p className="text-xs text-base-content/65 mt-0.5 leading-relaxed">
                {isRenewal
                  ? t('subscription:modal.renewSubtitle')
                  : t('subscription:modal.subtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeUpgradeModal}
            className="p-2 rounded-xl border border-neutral-light bg-base-200 hover:bg-base-100 text-base-content/70 hover:text-base-content transition-all duration-200 cursor-pointer shrink-0"
            aria-label={t('common:actions.close')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Context trigger banner (if triggered by a specific gate or quota) */}
          {(triggerFeature || triggerMessage || quotaInfo) && (
            <div className="rounded-xl bg-amber-500/12 border border-amber-500/30 p-3 flex items-start gap-2.5 text-xs transition-all duration-200">
              <AlertCircle size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                {triggerFeature && (
                  <p className="font-bold text-amber-800 dark:text-amber-300">
                    {t('subscription:modal.triggeredByPrefix')}{' '}
                    <span className="underline decoration-amber-500/50">
                      {t(`subscription:featureLabels.${triggerFeature}`, triggerMessage || triggerFeature)}
                    </span>
                  </p>
                )}
                {!triggerFeature && triggerMessage && (
                  <p className="font-bold text-amber-800 dark:text-amber-300">{triggerMessage}</p>
                )}
                {quotaInfo?.limit !== undefined && (
                  <p className="text-base-content/75 font-semibold tabular-nums">
                    {t('subscription:modal.quotaAlert', {
                      current: quotaInfo.current ?? quotaInfo.limit,
                      limit: quotaInfo.limit,
                    })}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Smooth switch between Pending Verification & Activation Form */}
          <AnimatePresence mode="wait">
            {isPendingVerification ? (
              <Motion.div
                key="pending-view"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Clock size={22} />
                  </div>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 mb-1.5">
                      <Clock size={11} />
                      {t('subscription:badges.pendingActivation')}
                    </span>
                    <h3 className="text-base font-black text-base-content">
                      {t('subscription:modal.pendingTitle')}
                    </h3>
                    <p className="text-xs sm:text-sm text-base-content/75 mt-1 leading-relaxed">
                      {t('subscription:modal.pendingDesc', {
                        plan: pendingPlanName,
                        cycle: t(`subscription:billing.${pendingCycle}`),
                      })}
                    </p>
                    {subscription?.manualReference && (
                      <p className="text-xs font-mono font-bold text-base-content/75 mt-2 tabular-nums">
                        {t('subscription:modal.pendingReference')}: {subscription.manualReference}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <a
                    href={buildWhatsappHref(
                      pendingPlanName,
                      pendingCycle,
                      pendingAmount,
                      subscription?.manualReference || '-'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 btn bg-emerald-600 hover:bg-emerald-700 text-white border-0 rounded-xl gap-2 font-bold text-xs sm:text-sm transition-all duration-200"
                  >
                    <MessageCircle size={16} />
                    <span>{t('subscription:modal.whatsappButton')}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCancelPending}
                    disabled={isCancelling}
                    className="btn btn-ghost border border-neutral-light rounded-xl gap-1.5 font-bold text-xs text-error hover:bg-error/10 transition-all duration-200"
                  >
                    {isCancelling ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <XCircle size={14} />
                    )}
                    <span>{t('subscription:modal.cancelRequest')}</span>
                  </button>
                </div>
              </Motion.div>
            ) : (
              <Motion.form
                key="form-view"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                onSubmit={handleSubmitActivation}
                className="space-y-5"
              >
                {/* Step 1: Plan, Cycle & Currency */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-base-content/70 flex items-center gap-1.5">
                      <Layers size={14} className="text-primary" />
                      {t('subscription:modal.stepChoosePlan')}
                    </span>

                    {/* Currency Switcher */}
                    <div className="inline-flex rounded-xl bg-base-100 p-0.5 border border-neutral-light">
                      {['EGP', 'SAR', 'USD'].map((cur) => (
                        <button
                          key={cur}
                          type="button"
                          onClick={() => setSelectedCurrency(cur)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all duration-200 cursor-pointer ${
                            selectedCurrency === cur
                              ? 'bg-base-200 text-primary shadow-xs border border-neutral-light/60'
                              : 'text-base-content/60 hover:text-base-content'
                          }`}
                        >
                          {cur}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 4-Option Billing Cycle Switch */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-base-100 border border-neutral-light">
                    {BILLING_CYCLES.map((cycleId) => {
                      const isSelected = selectedCycle === cycleId;
                      const isBonusCycle = cycleId === 'annual' || cycleId === 'semiannual';
                      return (
                        <button
                          key={cycleId}
                          type="button"
                          onClick={() => setSelectedCycle(cycleId)}
                          className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all duration-200 cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                            isSelected
                              ? isBonusCycle
                                ? 'bg-primary text-primary-content shadow-xs'
                                : 'bg-base-200 text-base-content shadow-xs border border-neutral-light/60'
                              : 'text-base-content/65 hover:text-base-content'
                          }`}
                        >
                          <span>{t(`subscription:billing.short.${cycleId}`)}</span>
                          {cycleId === 'annual' && (
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded-full font-extrabold transition-colors duration-200 ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              -17%
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Plan Cards */}
                  {(() => {
                    const isLockedRenewal = modalMode === 'renewal' && isRenewal;
                    const displayedPlans = isLockedRenewal ? [activePlanId] : ['pro', 'elite'];
                    return (
                      <div
                        className={`grid gap-3 ${
                          isLockedRenewal ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                        }`}
                      >
                        {displayedPlans.map((planId) => {
                          const isSelected = activePlanId === planId;
                          const priceText = formatPlanPrice(planId, selectedCurrency, selectedCycle, isArabic);
                          const eqMonthly =
                            selectedCycle !== 'monthly'
                              ? formatEquivalentMonthlyPrice(planId, selectedCurrency, selectedCycle, isArabic, catalog)
                              : null;
                          const saveBadge =
                            selectedCycle === 'monthly'
                              ? null
                              : selectedCurrency === 'EGP'
                                ? t(`subscription:billing.saveBadge.${planId}.${selectedCycle}`)
                                : selectedCycle === 'annual'
                                  ? t('subscription:billing.saveAnnual')
                                  : selectedCycle === 'semiannual'
                                    ? t('subscription:billing.saveSemiannual')
                                    : t('subscription:billing.saveQuarterly');
                          const isAlreadyActive = effectivePlan === planId;

                          return (
                            <button
                              key={planId}
                              type="button"
                              onClick={() => !isLockedRenewal && setSelectedPlan(planId)}
                              className={`text-start p-3.5 rounded-2xl border transition-all duration-200 ease-out relative ${
                                isLockedRenewal ? 'cursor-default' : 'cursor-pointer'
                              } ${
                                isSelected
                                  ? 'border-primary bg-primary/8 ring-1 ring-primary/30 shadow-sm'
                                  : 'border-neutral-light bg-base-100/70 hover:border-primary/40 hover:bg-base-100'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="font-black text-sm text-base-content flex items-center gap-1.5">
                                  {planId === 'elite' ? (
                                    <Gem size={15} className="text-amber-500 shrink-0" />
                                  ) : (
                                    <Crown size={15} className="text-primary shrink-0" />
                                  )}
                                  {t(`subscription:planNames.${planId}`)}
                                </span>
                                {isAlreadyActive ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                                    <CheckCircle2 size={10} />
                                    {t('subscription:badges.currentPlan')}
                                  </span>
                                ) : planId === 'pro' ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary text-primary-content">
                                    {t('subscription:badges.mostPopular')}
                                  </span>
                                ) : null}
                              </div>

                              <div className="flex items-baseline gap-1 mt-1.5">
                                <span className="text-xl font-black text-base-content tabular-nums">{priceText}</span>
                                <span className="text-[11px] font-semibold text-base-content/60">
                                  {t(`subscription:billing.perPeriod.${selectedCycle}`)}
                                </span>
                              </div>

                              {(saveBadge || eqMonthly) && (
                                <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums flex flex-wrap items-center gap-1.5">
                                  {saveBadge && <span>{saveBadge}</span>}
                                  {eqMonthly && (
                                    <span className="text-base-content/55 font-semibold">
                                      ({t('subscription:billing.equivalentMonthly', { price: eqMonthly })})
                                    </span>
                                  )}
                                </p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* Live Renewal Expiry Extension Preview OR Feature Highlights */}
                  {isRenewal && renewalTimeline ? (
                    <div className="rounded-2xl bg-base-200 border border-neutral-light p-3.5 sm:p-4 space-y-2.5 transition-all duration-200">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-primary">
                        <CalendarPlus size={14} className="shrink-0" />
                        <span>{t('subscription:modal.renewalPreviewTitle')}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
                        <div className="rounded-xl bg-base-100 border border-neutral-light p-2.5">
                          <p className="text-[10px] font-bold text-base-content/55">
                            {t('subscription:modal.currentExpiryLabel')}
                          </p>
                          <p className="font-bold text-base-content mt-0.5">
                            {renewalTimeline.currentExpiry}
                          </p>
                        </div>
                        <div className="rounded-xl bg-base-100 border border-neutral-light p-2.5">
                          <p className="text-[10px] font-bold text-base-content/55">
                            {t('subscription:modal.extensionAddedLabel')}
                          </p>
                          <p className="font-black text-primary mt-0.5">
                            +{t('subscription:modal.daysUnit', { count: renewalTimeline.addedDays })}
                          </p>
                        </div>
                        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-2.5">
                          <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            {t('subscription:modal.newExpiryLabel')}
                          </p>
                          <p className="font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
                            {renewalTimeline.newExpiry}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-base-100 border border-neutral-light p-3.5 transition-all duration-200">
                      <p className="text-[11px] font-extrabold text-base-content/70 mb-2">
                        {t('subscription:modal.unlockedHighlightsTitle', { plan: activePlanName })}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {highlights.map((item, idx) => (
                          <div key={idx} className="flex items-start gap-1.5 text-[11px] text-base-content/80">
                            <Check size={13} className="text-emerald-500 shrink-0 mt-0.5" strokeWidth={3} />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Step 2: InstaPay / Vodafone Cash Transfer Details */}
                <div className="space-y-3 pt-2 border-t border-neutral-light">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-base-content/70">
                      {t('subscription:modal.stepTransfer', { amount: formattedAmount })}
                    </span>
                    <span className="text-xs font-black text-primary bg-primary/10 border border-primary/20 px-2.5 py-0.5 rounded-full tabular-nums">
                      {formattedAmount}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* InstaPay Card */}
                    <div
                      onClick={() => setProvider('manual_instapay')}
                      className={`rounded-xl p-3 border transition-all duration-200 cursor-pointer ${
                        provider === 'manual_instapay'
                          ? 'border-primary bg-primary/8 ring-1 ring-primary/25'
                          : 'border-neutral-light bg-base-100/70 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11px] font-bold text-base-content/75 flex items-center gap-1.5">
                          <Landmark size={13} className="text-primary shrink-0" />
                          {t('subscription:modal.instapayLabel')}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setProvider('manual_instapay');
                            handleCopy(INSTAPAY_HANDLE, 'instapay');
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all duration-200 cursor-pointer ${
                            copiedKey === 'instapay'
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                              : 'bg-base-200 border-neutral-light hover:border-primary text-primary'
                          }`}
                        >
                          {copiedKey === 'instapay' ? <Check size={11} /> : <Copy size={11} />}
                          <span>{copiedKey === 'instapay' ? t('subscription:modal.copied') : t('subscription:modal.copy')}</span>
                        </button>
                      </div>
                      <p className="font-mono text-xs sm:text-sm font-black text-base-content truncate tabular-nums" dir="ltr">
                        {INSTAPAY_HANDLE}
                      </p>
                    </div>

                    {/* Mobile Wallet Card */}
                    <div
                      onClick={() => setProvider('manual_wallet')}
                      className={`rounded-xl p-3 border transition-all duration-200 cursor-pointer ${
                        provider === 'manual_wallet'
                          ? 'border-primary bg-primary/8 ring-1 ring-primary/25'
                          : 'border-neutral-light bg-base-100/70 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11px] font-bold text-base-content/75 flex items-center gap-1.5">
                          <Smartphone size={13} className="text-error shrink-0" />
                          {t('subscription:modal.walletLabel')}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setProvider('manual_wallet');
                            handleCopy(WALLET_NUMBER, 'wallet');
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all duration-200 cursor-pointer ${
                            copiedKey === 'wallet'
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                              : 'bg-base-200 border-neutral-light hover:border-primary text-primary'
                          }`}
                        >
                          {copiedKey === 'wallet' ? <Check size={11} /> : <Copy size={11} />}
                          <span>{copiedKey === 'wallet' ? t('subscription:modal.copied') : t('subscription:modal.copy')}</span>
                        </button>
                      </div>
                      <p className="font-mono text-xs sm:text-sm font-black text-base-content truncate tabular-nums" dir="ltr">
                        {WALLET_NUMBER}
                      </p>
                    </div>
                  </div>

                  {/* Optional Reference Input */}
                  <div>
                    <label className="block text-xs font-bold text-base-content/75 mb-1">
                      {t('subscription:modal.referenceLabel')}
                    </label>
                    <input
                      type="text"
                      value={manualReference}
                      onChange={(e) => setManualReference(e.target.value)}
                      placeholder={t('subscription:modal.referencePlaceholder')}
                      maxLength={120}
                      className="input input-bordered w-full h-10 rounded-xl bg-base-100 border-neutral-light text-sm focus:border-primary focus:outline-none transition-colors duration-200"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 btn btn-primary text-primary-content border-0 rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-primary/20 transition-all duration-200"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>{t('subscription:modal.submitting')}</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={16} />
                        <span>
                          {isRenewal
                            ? t('subscription:modal.confirmRenewalBtn')
                            : t('subscription:modal.submitActivation')}
                        </span>
                      </>
                    )}
                  </button>

                  <a
                    href={buildWhatsappHref()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn bg-emerald-600 hover:bg-emerald-700 text-white border-0 rounded-xl gap-2 font-bold text-xs sm:text-sm transition-all duration-200"
                  >
                    <MessageCircle size={16} />
                    <span>{t('subscription:modal.whatsappButton')}</span>
                  </a>
                </div>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-base-content/65 text-center leading-relaxed pt-0.5">
                  <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
                  <span>{t('subscription:modal.permanenceReassurance')}</span>
                </p>
              </Motion.form>
            )}
          </AnimatePresence>
        </div>
      </Motion.div>
    </Motion.div>
  );
}
