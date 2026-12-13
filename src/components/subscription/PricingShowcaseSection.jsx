import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Layers,
  Crown,
  Gem,
  ShieldCheck,
  ArrowRight,
  Clock,
  HelpCircle,
  ChevronDown,
  RotateCcw,
  Award,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { usePlan } from '../../hooks/usePlan';
import { useMySubscription } from '../../hooks/useSubscription';
import { useUpgradeModalStore } from '../../store/upgradeModalStore';
import {
  BILLING_CYCLES,
  formatPlanPrice,
  formatEquivalentMonthlyPrice,
} from '../../config/planCatalog';

export default function PricingShowcaseSection({ id = 'pricing', compactHeader = false }) {
  const { t, i18n } = useTranslation(['subscription', 'common']);
  const isArabic = i18n.language?.startsWith('ar');
  const dateLocale = isArabic ? 'ar-EG' : 'en-US';
  const navigate = useNavigate();

  const token = useAuthStore((s) => s.accessToken);
  const isLoggedIn = Boolean(token);
  useMySubscription(isLoggedIn);
  const {
    effectivePlan,
    subscription,
    planSummary,
    isLifetime,
    isPendingVerification,
    isAdmin,
  } = usePlan();
  const openUpgradeModal = useUpgradeModalStore((s) => s.openUpgradeModal);

  const [cycle, setCycle] = useState('annual');
  const [currency, setCurrency] = useState('EGP');
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [mountNowMs] = useState(() => Date.now());

  const currentPeriodEnd = planSummary?.currentPeriodEnd || subscription?.currentPeriodEnd || null;
  const hasFutureExpiry = Boolean(currentPeriodEnd && new Date(currentPeriodEnd).getTime() > mountNowMs);
  const isActivePaid = Boolean(
    isLoggedIn &&
      !isAdmin &&
      effectivePlan !== 'starter' &&
      (isLifetime || (['active', 'pending_verification'].includes(subscription?.status) && hasFutureExpiry))
  );
  const formattedCurrentExpiry = hasFutureExpiry
    ? new Date(currentPeriodEnd).toLocaleDateString(dateLocale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '';

  const handleSelectPlan = (planId, mode = 'upgrade') => {
    if (isLoggedIn) {
      if (planId === 'starter') {
        navigate('/dashboard');
        return;
      }
      openUpgradeModal({
        defaultPlan: planId,
        defaultCycle: cycle,
        defaultCurrency: currency,
        mode,
      });
      return;
    }

    if (planId === 'starter') {
      navigate('/register');
      return;
    }
    navigate(`/register?plan=${planId}&cycle=${cycle}`);
  };

  const starterFeatures = t('subscription:pricingSection.starterFeatures', { returnObjects: true });
  const proFeatures = t('subscription:pricingSection.proFeatures', { returnObjects: true });
  const eliteFeatures = t('subscription:pricingSection.eliteFeatures', { returnObjects: true });

  const tiers = [
    {
      id: 'starter',
      icon: Layers,
      tagline: t('subscription:pricingSection.starterTagline'),
      features: Array.isArray(starterFeatures) ? starterFeatures : [],
      highlight: false,
      accentClass: 'border-neutral-light bg-base-200 hover:border-primary/35',
      badge:
        isLoggedIn && !isAdmin && effectivePlan === 'starter'
          ? t('subscription:badges.currentPlan')
          : null,
    },
    {
      id: 'pro',
      icon: Crown,
      tagline: t('subscription:pricingSection.proTagline'),
      features: Array.isArray(proFeatures) ? proFeatures : [],
      highlight: true,
      accentClass: 'border-primary bg-base-200 ring-2 ring-primary/20 shadow-xl shadow-primary/10',
      badge:
        isLoggedIn && !isAdmin && effectivePlan === 'pro'
          ? isLifetime
            ? t('subscription:badges.activeLifetime')
            : formattedCurrentExpiry
              ? t('subscription:badges.activeUntil', { date: formattedCurrentExpiry })
              : t('subscription:badges.currentPlan')
          : t('subscription:badges.mostPopular'),
    },
    {
      id: 'elite',
      icon: Gem,
      tagline: t('subscription:pricingSection.eliteTagline'),
      features: Array.isArray(eliteFeatures) ? eliteFeatures : [],
      highlight: false,
      accentClass: 'border-neutral-light hover:border-amber-500/45 bg-base-200 shadow-sm',
      badge:
        isLoggedIn && !isAdmin && effectivePlan === 'elite'
          ? isLifetime
            ? t('subscription:badges.activeLifetime')
            : formattedCurrentExpiry
              ? t('subscription:badges.activeUntil', { date: formattedCurrentExpiry })
              : t('subscription:badges.currentPlan')
          : null,
    },
  ];

  return (
    <section id={id} className="py-14 sm:py-20 bg-base-100 border-t border-neutral-light">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        {/* Heading */}
        <div className={`text-center max-w-3xl mx-auto ${compactHeader ? 'mb-8' : 'mb-10 sm:mb-12'}`}>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[11px] font-black mb-3 ${
              isArabic ? '' : 'uppercase tracking-[0.2em]'
            }`}
          >
            <Crown size={12} />
            {t('subscription:pricingSection.eyebrow')}
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-base-content leading-tight">
            {t('subscription:pricingSection.title')}
          </h2>
          <p className="text-sm sm:text-base text-base-content/70 mt-3 leading-relaxed">
            {t('subscription:pricingSection.subtitle')}
          </p>

          {/* Controls Bar: 4-Segment Billing Cycle & Currency */}
          <div className="mt-6 flex flex-col lg:flex-row items-center justify-center gap-3">
            {/* 1 Month / 3 Months / 6 Months / 1 Year */}
            <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-2xl bg-base-200 border border-neutral-light shadow-2xs">
              {BILLING_CYCLES.map((cycleId) => {
                const isSelected = cycle === cycleId;
                const badgeText =
                  cycleId === 'annual'
                    ? t('subscription:billing.saveAnnual')
                    : cycleId === 'semiannual'
                      ? t('subscription:billing.saveSemiannual')
                      : null;
                return (
                  <button
                    key={cycleId}
                    type="button"
                    onClick={() => setCycle(cycleId)}
                    className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 ease-out cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      isSelected
                        ? cycleId === 'annual' || cycleId === 'semiannual'
                          ? 'bg-primary text-primary-content shadow-xs'
                          : 'bg-base-100 text-base-content shadow-xs border border-neutral-light/60'
                        : 'text-base-content/65 hover:text-base-content'
                    }`}
                  >
                    <span>{t(`subscription:billing.${cycleId}`)}</span>
                    {badgeText && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold transition-colors duration-200 ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {badgeText}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Currency Switcher */}
            <div className="inline-flex items-center p-1 rounded-2xl bg-base-200 border border-neutral-light shadow-2xs">
              {['EGP', 'SAR', 'USD'].map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setCurrency(cur)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all duration-200 ease-out cursor-pointer ${
                    currency === cur
                      ? 'bg-base-100 text-primary shadow-xs border border-neutral-light/60'
                      : 'text-base-content/65 hover:text-base-content'
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3 Tier Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {tiers.map((tier) => {
            const Icon = tier.icon;
            const priceLabel = formatPlanPrice(tier.id, currency, cycle, isArabic);
            const eqMonthly =
              tier.id !== 'starter' && cycle !== 'monthly'
                ? formatEquivalentMonthlyPrice(tier.id, currency, cycle, isArabic)
                : null;
            const saveNote =
              tier.id === 'starter' || cycle === 'monthly'
                ? null
                : currency === 'EGP'
                  ? t(`subscription:billing.saveBadge.${tier.id}.${cycle}`)
                  : cycle === 'annual'
                    ? t('subscription:billing.saveAnnual')
                    : cycle === 'semiannual'
                      ? t('subscription:billing.saveSemiannual')
                      : t('subscription:billing.saveQuarterly');

            const isCurrent = isLoggedIn && !isAdmin && effectivePlan === tier.id;
            const isCurrentLifetime = isCurrent && isLifetime;
            const isRenewableCurrent =
              isCurrent && isActivePaid && !isLifetime && tier.id !== 'starter';
            const isLowerIncludedTier =
              isLoggedIn &&
              !isAdmin &&
              ((effectivePlan === 'elite' && isActivePaid && (tier.id === 'pro' || tier.id === 'starter')) ||
                (effectivePlan === 'pro' && isActivePaid && tier.id === 'starter'));

            const ctaDisabled =
              isCurrentLifetime ||
              (isCurrent && tier.id === 'starter') ||
              isLowerIncludedTier;

            const actionMode = isRenewableCurrent ? 'renewal' : 'upgrade';

            let ctaText = '';
            if (!isLoggedIn) {
              ctaText =
                tier.id === 'starter'
                  ? t('subscription:pricingSection.ctaStarterLoggedOut')
                  : tier.id === 'pro'
                    ? t('subscription:pricingSection.ctaProLoggedOut')
                    : t('subscription:pricingSection.ctaEliteLoggedOut');
            } else if (isCurrentLifetime) {
              ctaText = t('subscription:badges.activeLifetime');
            } else if (isLowerIncludedTier) {
              ctaText =
                effectivePlan === 'elite'
                  ? t('subscription:pricingSection.ctaIncludedInElite')
                  : t('subscription:pricingSection.ctaIncludedInPlan');
            } else if (isPendingVerification && tier.id !== 'starter') {
              ctaText = t('subscription:pricingSection.ctaPending');
            } else if (isRenewableCurrent) {
              ctaText = t('subscription:pricingSection.ctaRenewPlan');
            } else if (isCurrent) {
              ctaText = t('subscription:pricingSection.ctaCurrent');
            } else {
              ctaText = t('subscription:pricingSection.ctaUpgradeTo', {
                plan: t(`subscription:planNames.${tier.id}`),
              });
            }

            return (
              <div
                key={tier.id}
                className={`rounded-3xl border p-6 sm:p-8 flex flex-col justify-between transition-all duration-200 ease-out hover:-translate-y-0.5 ${tier.accentClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          tier.highlight
                            ? 'bg-primary text-primary-content shadow-sm shadow-primary/25'
                            : tier.id === 'elite'
                              ? 'bg-amber-500/15 border border-amber-500/25 text-amber-600 dark:text-amber-400'
                              : 'bg-base-100 border border-neutral-light text-base-content/75'
                        }`}
                      >
                        <Icon size={18} />
                      </div>
                      <h3 className="text-lg font-black text-base-content">
                        {t(`subscription:planNames.${tier.id}`)}
                      </h3>
                    </div>

                    {tier.badge && (
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-black whitespace-nowrap tabular-nums inline-flex items-center gap-1 ${
                          isCurrent
                            ? isLifetime
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                            : 'bg-primary text-primary-content'
                        }`}
                      >
                        {isCurrent && isLifetime && <Award size={11} className="shrink-0" />}
                        <span>{tier.badge}</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-base-content/65 min-h-[40px] leading-relaxed">
                    {tier.tagline}
                  </p>

                  {/* Price Display */}
                  <div className="mt-5 pb-5 border-b border-neutral-light">
                    <AnimatePresence mode="wait">
                      <Motion.div
                        key={`${tier.id}-${cycle}-${currency}`}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: 'easeOut' }}
                      >
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-3xl sm:text-4xl font-black text-base-content tracking-tight tabular-nums">
                            {priceLabel}
                          </span>
                          {tier.id !== 'starter' && (
                            <span className="text-xs font-bold text-base-content/60">
                              {t(`subscription:billing.perPeriod.${cycle}`)}
                            </span>
                          )}
                        </div>
                        <div className="min-h-[20px] mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          {saveNote && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                              <Check size={12} strokeWidth={3} />
                              {saveNote}
                            </span>
                          )}
                          {eqMonthly && (
                            <span className="text-[11px] font-semibold text-base-content/55 tabular-nums">
                              {t('subscription:billing.equivalentMonthly', { price: eqMonthly })}
                            </span>
                          )}
                        </div>
                      </Motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Features List */}
                  <ul className="mt-5 space-y-2.5">
                    {tier.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-base-content/85">
                        <Check
                          size={15}
                          className={`shrink-0 mt-0.5 ${
                            tier.id === 'elite'
                              ? 'text-amber-500'
                              : tier.highlight
                                ? 'text-primary'
                                : 'text-emerald-500'
                          }`}
                          strokeWidth={2.75}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* CTA */}
                <button
                  type="button"
                  disabled={ctaDisabled}
                  onClick={() => handleSelectPlan(tier.id, actionMode)}
                  className={`mt-7 w-full py-3.5 px-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all duration-200 ease-out ${
                    ctaDisabled
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 cursor-default opacity-90'
                      : tier.highlight || isRenewableCurrent
                        ? 'bg-primary text-primary-content hover:bg-primary/90 shadow-lg shadow-primary/25 cursor-pointer'
                        : tier.id === 'elite'
                          ? 'bg-base-content text-base-100 hover:opacity-90 cursor-pointer'
                          : 'bg-base-100 border border-neutral-light hover:border-primary text-base-content cursor-pointer'
                  }`}
                >
                  {isPendingVerification && !isCurrent && tier.id !== 'starter' ? (
                    <Clock size={15} />
                  ) : isRenewableCurrent ? (
                    <RotateCcw size={15} />
                  ) : null}
                  <span>{ctaText}</span>
                  {!ctaDisabled && (
                    <ArrowRight size={15} className={isArabic ? 'rotate-180' : ''} />
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer reassurance bar */}
        <div className="mt-10 rounded-2xl bg-base-200 border border-neutral-light p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck size={19} />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-black text-base-content">
                {t('subscription:pricingSection.faqTitle')}
              </p>
              <p className="text-xs text-base-content/75 mt-1 leading-relaxed">
                {t('subscription:pricingSection.faqBody')}
              </p>
            </div>
          </div>
          <p className="text-[11px] font-bold text-primary shrink-0">
            {t('subscription:pricingSection.compareHint')}
          </p>
        </div>

        {/* Pricing FAQ */}
        <div className="mt-6 rounded-2xl bg-base-200 border border-neutral-light p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <HelpCircle size={18} className="text-primary shrink-0" />
            <h3 className="text-sm sm:text-base font-black text-base-content">
              {t('subscription:pricingSection.faqHeading')}
            </h3>
          </div>

          <div className="divide-y divide-neutral-light/70">
            {[0, 1, 2].map((idx) => {
              const q = t(`subscription:pricingSection.faqItems.${idx}.q`);
              const a = t(`subscription:pricingSection.faqItems.${idx}.a`);
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx} className="py-3 first:pt-1 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-3 text-start py-1 cursor-pointer group"
                  >
                    <span className="text-xs sm:text-sm font-bold text-base-content group-hover:text-primary transition-colors">
                      {q}
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-base-content/50 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-primary' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <Motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="overflow-hidden"
                      >
                        <p className="text-xs sm:text-sm text-base-content/75 leading-relaxed pt-2 pb-1">
                          {a}
                        </p>
                      </Motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
