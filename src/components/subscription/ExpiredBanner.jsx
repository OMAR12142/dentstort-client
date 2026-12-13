import { useState } from 'react';
import { ShieldCheck, ArrowUpRight, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePlan } from '../../hooks/usePlan';

export default function ExpiredBanner() {
  const { t } = useTranslation(['subscription', 'common']);
  const {
    isAdmin,
    isDowngraded,
    isPendingVerification,
    subscription,
    openUpgradeModal,
  } = usePlan();
  const [dismissed, setDismissed] = useState(false);

  if (isAdmin || !isDowngraded || isPendingVerification || dismissed) {
    return null;
  }

  const priorPlan = subscription?.plan === 'elite' ? 'elite' : 'pro';

  return (
    <div className="px-4 sm:px-6 md:px-8 pt-4 sm:pt-5 max-w-7xl mx-auto w-full">
      <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck size={17} />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-black text-base-content">
              {t('subscription:banner.expiredTitle')}
            </p>
            <p className="text-xs text-base-content/75 mt-0.5 leading-relaxed">
              {t('subscription:banner.expiredBody')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={() => openUpgradeModal({ defaultPlan: priorPlan, defaultCycle: 'annual' })}
            className="btn btn-xs sm:btn-sm btn-primary rounded-xl font-bold gap-1 cursor-pointer"
          >
            <span>{t('subscription:banner.renewCta')}</span>
            <ArrowUpRight size={14} className="shrink-0 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1.5 rounded-lg text-base-content/50 hover:text-base-content hover:bg-base-200 transition-colors cursor-pointer"
            aria-label={t('common:actions.close')}
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
