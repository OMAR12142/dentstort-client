import { create } from 'zustand';
import { normalizeBillingCycle } from '../config/planCatalog';

export const useUpgradeModalStore = create((set) => ({
  isOpen: false,
  mode: 'upgrade',
  defaultPlan: 'pro',
  defaultCycle: 'annual',
  defaultCurrency: 'EGP',
  triggerFeature: null,
  triggerMessage: '',
  quotaInfo: null,

  openUpgradeModal: (options = {}) => {
    const requestedPlan = options.defaultPlan || options.plan;
    const requestedCycle = options.defaultCycle || options.cycle;
    const requestedCurrency = options.defaultCurrency || options.currency;
    set({
      isOpen: true,
      mode: options.mode === 'renewal' ? 'renewal' : 'upgrade',
      defaultPlan: requestedPlan === 'elite' ? 'elite' : 'pro',
      defaultCycle: normalizeBillingCycle(requestedCycle, 'annual'),
      defaultCurrency: ['EGP', 'SAR', 'USD'].includes(requestedCurrency) ? requestedCurrency : 'EGP',
      triggerFeature: options.triggerFeature || options.feature || null,
      triggerMessage: options.triggerMessage || options.message || '',
      quotaInfo: options.quotaInfo || null,
    });
  },

  closeUpgradeModal: () =>
    set({
      isOpen: false,
      mode: 'upgrade',
      triggerFeature: null,
      triggerMessage: '',
      quotaInfo: null,
    }),
}));
