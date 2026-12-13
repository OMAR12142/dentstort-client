export const BILLING_CYCLES = ['monthly', 'quarterly', 'semiannual', 'annual'];

export const CYCLE_DAYS = {
  monthly: 30,
  quarterly: 90,
  semiannual: 180,
  annual: 365,
};

export const CYCLE_MONTHS = {
  monthly: 1,
  quarterly: 3,
  semiannual: 6,
  annual: 12,
};

export function normalizeBillingCycle(cycle, fallback = 'annual') {
  return BILLING_CYCLES.includes(cycle) ? cycle : fallback;
}

export const PLAN_CATALOG = {
  starter: {
    id: 'starter',
    name: 'Starter',
    prices: {
      EGP: { monthly: 0, quarterly: 0, semiannual: 0, annual: 0 },
      SAR: { monthly: 0, quarterly: 0, semiannual: 0, annual: 0 },
      USD: { monthly: 0, quarterly: 0, semiannual: 0, annual: 0 },
    },
  },
  pro: {
    id: 'pro',
    name: 'Dentist Pro',
    prices: {
      EGP: { monthly: 100, quarterly: 270, semiannual: 500, annual: 1000 },
      SAR: { monthly: 25, quarterly: 69, semiannual: 125, annual: 250 },
      USD: { monthly: 7, quarterly: 19, semiannual: 35, annual: 70 },
    },
  },
  elite: {
    id: 'elite',
    name: 'Elite',
    prices: {
      EGP: { monthly: 150, quarterly: 400, semiannual: 750, annual: 1500 },
      SAR: { monthly: 39, quarterly: 105, semiannual: 195, annual: 390 },
      USD: { monthly: 10, quarterly: 27, semiannual: 50, annual: 100 },
    },
  },
};

export const CURRENCY_SYMBOLS = {
  EGP: { en: 'EGP', ar: 'ج.م' },
  SAR: { en: 'SAR', ar: 'ر.س' },
  USD: { en: '$', ar: '$' },
};

export const CORE_VISIBILITY_KEYS = new Set([
  'clinicInfo',
  'bio',
  'whatsapp',
]);

export const PLAN_LIMITS = {
  starter: {
    maxPatients: 10,
    maxSessions: 15,
    maxSessionImages: 1,
    maxClinics: 1,
    allowPatientCommissionOverride: false,
    maxActiveAppointments: 15,
    maxActiveTasks: 10,
    maxPublishedCases: 3,
    maxCaseImages: 2,
    maxBulkImportRows: 0,
    allowedShowcaseStyles: ['classic'],
    allowedCoverThemes: ['clinical-blue'],
    allowPerCaseCardStyle: false,
    allowCustomCover: false,
    allowHideBranding: false,
    allowPosterDownload: false,
    allowLookbookPdf: false,
    allowJpegExport: false,
    allowPptxExport: false,
    allowFlipbook: false,
    allowCustomFont: false,
    allowCvUpload: false,
    allowAllVisibilityFlags: false,
    allowCaseCaptionsAndPinning: false,
    allowBulkImport: false,
    allowFinancialAnalytics: false,
    allowCareerAnalytics: false,
    allowFinancialExports: false,
    allowPortfolioVideo: false,
    isPriorityVerified: false,
  },
  pro: {
    maxPatients: null,
    maxSessions: null,
    maxSessionImages: 5,
    maxClinics: 3,
    allowPatientCommissionOverride: true,
    maxActiveAppointments: null,
    maxActiveTasks: null,
    maxPublishedCases: null,
    maxCaseImages: 6,
    maxBulkImportRows: 200,
    allowedShowcaseStyles: ['classic', 'surgical-filmstrip', 'radiograph-split', 'clinical-signature'],
    allowedCoverThemes: ['clinical-blue', 'emerald-care', 'midnight-slate', 'pearl-minimal'],
    allowPerCaseCardStyle: true,
    allowCustomCover: true,
    allowHideBranding: true,
    allowPosterDownload: true,
    allowLookbookPdf: true,
    allowJpegExport: true,
    allowPptxExport: false,
    allowFlipbook: false,
    allowCustomFont: true,
    allowCvUpload: true,
    allowAllVisibilityFlags: true,
    allowCaseCaptionsAndPinning: true,
    allowBulkImport: true,
    allowFinancialAnalytics: true,
    allowCareerAnalytics: true,
    allowFinancialExports: false,
    allowPortfolioVideo: true,
    isPriorityVerified: false,
  },
  elite: {
    maxPatients: null,
    maxSessions: null,
    maxSessionImages: 5,
    maxClinics: null,
    allowPatientCommissionOverride: true,
    maxActiveAppointments: null,
    maxActiveTasks: null,
    maxPublishedCases: null,
    maxCaseImages: 8,
    maxBulkImportRows: null,
    allowedShowcaseStyles: ['classic', 'surgical-filmstrip', 'radiograph-split', 'clinical-signature'],
    allowedCoverThemes: ['clinical-blue', 'emerald-care', 'midnight-slate', 'pearl-minimal'],
    allowPerCaseCardStyle: true,
    allowCustomCover: true,
    allowHideBranding: true,
    allowPosterDownload: true,
    allowLookbookPdf: true,
    allowJpegExport: true,
    allowPptxExport: true,
    allowFlipbook: true,
    allowCustomFont: true,
    allowCvUpload: true,
    allowAllVisibilityFlags: true,
    allowCaseCaptionsAndPinning: true,
    allowBulkImport: true,
    allowFinancialAnalytics: true,
    allowCareerAnalytics: true,
    allowFinancialExports: true,
    allowPortfolioVideo: true,
    isPriorityVerified: true,
  },
};

export function resolveEffectivePlanFromUser(user, now = new Date()) {
  if (!user) return 'starter';
  if (user.role === 'admin') return 'elite';

  const summaryPlan = user.planSummary?.effectivePlan;
  const sub = user.subscription;
  const isLifetime = Boolean(sub?.isLifetime || user.planSummary?.isLifetime);
  const isFoundingMember = Boolean(
    sub?.isFoundingMember || user.planSummary?.isFoundingMember
  );

  if (isFoundingMember || isLifetime) {
    return 'elite';
  }

  const periodEnd = user.planSummary?.currentPeriodEnd || sub?.currentPeriodEnd;

  if (summaryPlan && PLAN_LIMITS[summaryPlan]) {
    if (
      summaryPlan !== 'starter' &&
      periodEnd &&
      new Date(periodEnd) <= now
    ) {
      return 'starter';
    }
    return summaryPlan;
  }

  if (!sub || sub.plan === 'starter') return 'starter';
  if (['canceled', 'expired', 'past_due'].includes(sub.status)) return 'starter';
  if (sub.status === 'pending_verification') {
    if (sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) > now) {
      return sub.plan;
    }
    return 'starter';
  }
  if (sub.status === 'active') {
    if (sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) <= now) {
      return 'starter';
    }
    return sub.plan;
  }
  return 'starter';
}

export function formatCurrencyAmount(amount, currency = 'EGP', isArabic = false) {
  const sym = CURRENCY_SYMBOLS[currency]?.[isArabic ? 'ar' : 'en'] || currency;
  const num = Number(amount || 0);
  if (currency === 'USD') {
    return `${sym}${num.toLocaleString()}`;
  }
  return `${num.toLocaleString()} ${sym}`;
}

export function formatPlanPrice(planId, currency = 'EGP', cycle = 'annual', isArabic = false) {
  const plan = PLAN_CATALOG[planId] || PLAN_CATALOG.starter;
  const safeCycle = normalizeBillingCycle(cycle, 'annual');
  const price = plan.prices?.[currency]?.[safeCycle] ?? plan.prices?.EGP?.[safeCycle] ?? 0;
  return formatCurrencyAmount(price, currency, isArabic);
}

export function formatEquivalentMonthlyPrice(planId, currency = 'EGP', cycle = 'annual', isArabic = false, catalogOverride = null) {
  const plan = catalogOverride?.[planId] || PLAN_CATALOG[planId] || PLAN_CATALOG.starter;
  const safeCycle = normalizeBillingCycle(cycle, 'annual');
  const months = CYCLE_MONTHS[safeCycle] || 1;
  const total = plan.prices?.[currency]?.[safeCycle] ?? plan.prices?.EGP?.[safeCycle] ?? 0;
  const perMonth = Math.round(total / months);
  return formatCurrencyAmount(perMonth, currency, isArabic);
}
