import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { useUpgradeModalStore } from '../store/upgradeModalStore';
import { PLAN_LIMITS, resolveEffectivePlanFromUser } from '../config/planCatalog';

const MAX_TIMEOUT_MS = 2147483647;

export function usePlan() {
  const user = useAuthStore((s) => s.user);
  const openModalRaw = useUpgradeModalStore((s) => s.openUpgradeModal);

  const isAdmin = user?.role === 'admin';
  const subscription = user?.subscription || {
    plan: 'starter',
    status: 'active',
    billingCycle: 'monthly',
  };
  const planSummary = user?.planSummary || null;
  const isLifetime = Boolean(subscription.isLifetime || planSummary?.isLifetime);
  const isFoundingMember = Boolean(subscription.isFoundingMember || planSummary?.isFoundingMember);
  const periodEnd = planSummary?.currentPeriodEnd || subscription?.currentPeriodEnd || null;

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (isAdmin || isLifetime || isFoundingMember || !periodEnd) return undefined;

    const endMs = new Date(periodEnd).getTime();
    if (!Number.isFinite(endMs)) return undefined;

    const remaining = endMs - Date.now();
    let timerId = null;

    // Schedule exact wakeup at periodEnd (+50ms) when within 32-bit timer range
    if (remaining <= MAX_TIMEOUT_MS - 100) {
      const delay = remaining > 0 ? remaining + 50 : 0;
      timerId = window.setTimeout(() => setNowMs(Date.now()), delay);
    }

    const syncClock = () => setNowMs(Date.now());
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', syncClock);

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, [isAdmin, isLifetime, isFoundingMember, periodEnd]);

  const effectivePlan = useMemo(
    () => resolveEffectivePlanFromUser(user, new Date(nowMs)),
    [user, nowMs]
  );

  const limits = useMemo(() => {
    const base = PLAN_LIMITS[effectivePlan] || PLAN_LIMITS.starter;
    if (planSummary?.limits && planSummary.effectivePlan === effectivePlan) {
      const definedLimits = Object.fromEntries(
        Object.entries(planSummary.limits).filter(([, value]) => value !== undefined)
      );
      return { ...base, ...definedLimits };
    }
    return base;
  }, [effectivePlan, planSummary]);

  const isStarter = effectivePlan === 'starter';
  const isPro = effectivePlan === 'pro' || effectivePlan === 'elite';
  const isElite = effectivePlan === 'elite';
  const isPendingVerification = subscription.status === 'pending_verification';
  const isPaidRaw = subscription.plan === 'pro' || subscription.plan === 'elite';
  const periodExpired = Boolean(
    isPaidRaw &&
      !isLifetime &&
      !isFoundingMember &&
      periodEnd &&
      new Date(periodEnd).getTime() <= nowMs
  );
  const isDowngraded = Boolean(
    !(isLifetime || isFoundingMember) &&
      (planSummary?.isDowngraded ||
        (effectivePlan === 'starter' &&
          isPaidRaw &&
          (periodExpired || ['expired', 'canceled', 'past_due'].includes(subscription.status))))
  );

  const can = useCallback(
    (featureKey) => {
      if (isAdmin) return true;
      return Boolean(limits?.[featureKey]);
    },
    [isAdmin, limits]
  );

  const getLimit = useCallback(
    (quotaKey) => {
      if (isAdmin) return null;
      return limits?.[quotaKey] ?? null;
    },
    [isAdmin, limits]
  );

  const openUpgradeModal = useCallback(
    (context = {}) => {
      openModalRaw(context);
    },
    [openModalRaw]
  );

  return {
    effectivePlan,
    isAdmin,
    isStarter,
    isPro,
    isElite,
    isLifetime,
    isFoundingMember,
    isPendingVerification,
    isDowngraded,
    subscription,
    planSummary,
    limits,
    features: limits,
    can,
    getLimit,
    openUpgradeModal,
  };
}
