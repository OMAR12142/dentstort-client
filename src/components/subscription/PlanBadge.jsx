import { Layers, Crown, Gem, Award, Clock, ArrowUpRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePlan } from '../../hooks/usePlan';

export default function PlanBadge({ compact = false }) {
  const { t } = useTranslation('subscription');
  const navigate = useNavigate();
  const {
    effectivePlan,
    subscription,
    isAdmin,
    isStarter,
    isElite,
    isLifetime,
    isFoundingMember,
    isPendingVerification,
  } = usePlan();

  if (isAdmin) return null;

  const rawStatus = subscription?.status || 'active';
  const shouldOpenBilling = Boolean(
    isPendingVerification ||
      isFoundingMember ||
      isLifetime ||
      (!isStarter &&
        effectivePlan !== 'starter' &&
        !['expired', 'canceled'].includes(rawStatus))
  );

  const handleClick = () => {
    navigate(shouldOpenBilling ? '/billing' : '/pricing');
  };

  if (isPendingVerification) {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold hover:bg-amber-500/25 active:scale-95 transition-all duration-200 ease-out cursor-pointer shrink-0 whitespace-nowrap"
      >
        <Clock size={12} className="shrink-0" />
        <span className="truncate">{t('badges.pendingActivation')}</span>
      </button>
    );
  }

  if (isFoundingMember || isLifetime) {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold hover:bg-amber-500/25 active:scale-95 transition-all duration-200 ease-out cursor-pointer shrink-0 whitespace-nowrap"
      >
        <Award size={12} className="shrink-0" />
        <span className="truncate">
          {isFoundingMember ? t('badges.foundingLifetime') : t('badges.lifetime')}
        </span>
      </button>
    );
  }

  if (isElite) {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold hover:bg-amber-500/25 active:scale-95 transition-all duration-200 ease-out cursor-pointer shrink-0 whitespace-nowrap"
      >
        <Gem size={12} className="shrink-0" />
        <span>{t('badges.elite')}</span>
      </button>
    );
  }

  if (effectivePlan === 'pro') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/12 text-primary border border-primary/25 text-[11px] font-bold hover:bg-primary/20 active:scale-95 transition-all duration-200 ease-out cursor-pointer shrink-0 whitespace-nowrap"
      >
        <Crown size={12} className="shrink-0" />
        <span>{t('badges.pro')}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/25 text-[11px] font-bold hover:bg-primary hover:text-primary-content active:scale-95 transition-all duration-200 ease-out cursor-pointer shrink-0 whitespace-nowrap"
    >
      <Layers size={12} className="shrink-0" />
      <span>
        {compact
          ? t('badges.upgrade')
          : `${t('badges.starter')} · ${t('badges.upgrade')}`}
      </span>
      <ArrowUpRight size={11} className="shrink-0 rtl:-scale-x-100" />
    </button>
  );
}
