import { Lock, Crown, Gem, ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePlan } from '../../hooks/usePlan';

/**
 * Compact Pro / Elite lock pill for sidebar links, feature buttons, and option toggles.
 */
export function PlanLockPill({ requiredPlan = 'pro', className = '' }) {
  const { t } = useTranslation('subscription');
  const isElite = requiredPlan === 'elite';

  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-black shrink-0 transition-colors duration-200 ${
        isElite
          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
          : 'bg-primary/12 text-primary border border-primary/25'
      } ${className}`}
    >
      <Lock size={9} strokeWidth={2.75} className="shrink-0" />
      <span>{isElite ? t('gates.eliteBadge') : t('gates.proBadge')}</span>
    </span>
  );
}

/**
 * Compact quota progress pill (e.g. "7 / 10 Patients · Upgrade")
 */
export function QuotaMeterPill({ label, current, limit, featureKey, requiredPlan = 'pro' }) {
  const { t } = useTranslation('subscription');
  const { openUpgradeModal } = usePlan();

  if (limit === null || limit === undefined) return null;

  const atLimit = current >= limit;

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold tabular-nums transition-all duration-200 ${
        atLimit
          ? 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-amber-300'
          : 'bg-base-200 border-neutral-light text-base-content/75'
      }`}
    >
      <span>{label}</span>
      <button
        type="button"
        onClick={() =>
          openUpgradeModal({
            defaultPlan: requiredPlan,
            triggerFeature: featureKey,
            quotaInfo: { current, limit },
          })
        }
        className="inline-flex items-center gap-0.5 text-primary hover:underline font-extrabold cursor-pointer transition-colors duration-200"
      >
        <span>{t('badges.upgrade')}</span>
        <ArrowUpRight size={12} className="shrink-0 rtl:-scale-x-100" />
      </button>
    </div>
  );
}

/**
 * "Show & Tease" blurred preview wrapper for Starter users on Pro Analytics / Expenses / Career pages.
 */
export function TeaserBlurOverlay({
  title,
  description,
  featureKey,
  requiredPlan = 'pro',
  ctaLabel,
  children,
}) {
  const { t } = useTranslation('subscription');
  const { openUpgradeModal } = usePlan();
  const isElite = requiredPlan === 'elite';
  const TierIcon = isElite ? Gem : Crown;

  return (
    <div className="relative rounded-3xl overflow-hidden border border-neutral-light/60">
      <div
        aria-hidden="true"
        className="pointer-events-none select-none blur-[6px] opacity-55 saturate-75 transition-all duration-300"
      >
        {children}
      </div>

      <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-base-100/55 dark:bg-black/55 backdrop-blur-md">
        <div className="max-w-md w-full rounded-3xl bg-base-200/95 border border-primary/25 shadow-2xl p-6 sm:p-8 text-center space-y-4 transition-all duration-300">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto border ${
              isElite
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                : 'bg-primary/12 text-primary border-primary/25'
            }`}
          >
            <TierIcon size={26} />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-lg sm:text-xl font-black text-base-content">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-base-content/70 leading-relaxed">
              {description}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              openUpgradeModal({
                defaultPlan: requiredPlan,
                triggerFeature: featureKey,
              })
            }
            className="btn btn-primary w-full rounded-2xl text-primary-content font-bold border-0 shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all duration-200"
          >
            <TierIcon size={16} />
            <span>{ctaLabel || t('gates.upgradeToProCta')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
