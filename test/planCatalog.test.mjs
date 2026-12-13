import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BILLING_CYCLES,
  CYCLE_DAYS,
  PLAN_CATALOG,
  PLAN_LIMITS,
  normalizeBillingCycle,
  resolveEffectivePlanFromUser,
  formatPlanPrice,
  formatEquivalentMonthlyPrice,
} from '../src/config/planCatalog.js';

function collectKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

test('resolveEffectivePlanFromUser handles missing, admin, lifetime, expired, and pending plans', () => {
  assert.equal(resolveEffectivePlanFromUser(null), 'starter');
  assert.equal(resolveEffectivePlanFromUser({ role: 'admin' }), 'elite');
  assert.equal(resolveEffectivePlanFromUser({ role: 'dentist' }), 'starter');

  const activePro = {
    role: 'dentist',
    subscription: {
      plan: 'pro',
      status: 'active',
      currentPeriodEnd: '2099-01-01T00:00:00Z',
    },
  };
  assert.equal(resolveEffectivePlanFromUser(activePro), 'pro');

  const expiredPro = {
    role: 'dentist',
    subscription: {
      plan: 'pro',
      status: 'active',
      currentPeriodEnd: '2020-01-01T00:00:00Z',
    },
  };
  assert.equal(resolveEffectivePlanFromUser(expiredPro), 'starter');

  const lifetimeElite = {
    role: 'dentist',
    subscription: {
      plan: 'elite',
      status: 'expired',
      isLifetime: true,
    },
  };
  assert.equal(resolveEffectivePlanFromUser(lifetimeElite), 'elite');

  // Founding Lifetime doctors resolve to Elite even if raw plan/planSummary was stored as pro/starter
  const foundingFromPro = {
    role: 'dentist',
    subscription: {
      plan: 'pro',
      status: 'active',
      billingCycle: 'lifetime',
      isLifetime: true,
      isFoundingMember: true,
    },
    planSummary: {
      effectivePlan: 'pro',
      isLifetime: true,
      isFoundingMember: true,
    },
  };
  assert.equal(resolveEffectivePlanFromUser(foundingFromPro), 'elite');

  const foundingMemberOnly = {
    role: 'dentist',
    subscription: {
      plan: 'starter',
      status: 'expired',
      isFoundingMember: true,
    },
  };
  assert.equal(resolveEffectivePlanFromUser(foundingMemberOnly), 'elite');
  assert.equal(PLAN_LIMITS.elite.allowPptxExport, true);
  assert.equal(PLAN_LIMITS.elite.allowFlipbook, true);
  assert.equal(PLAN_LIMITS.elite.allowJpegExport, true);
  assert.equal(PLAN_LIMITS.elite.allowLookbookPdf, true);
  assert.equal(PLAN_LIMITS.elite.allowPortfolioVideo, true);
  assert.equal(PLAN_LIMITS.elite.maxCaseImages, 8);

  // Even if planSummary carries a stale effectivePlan from before expiry,
  // client-side resolution flips immediately to starter once currentPeriodEnd passes.
  const staleTabUser = {
    role: 'dentist',
    subscription: {
      plan: 'pro',
      status: 'active',
      currentPeriodEnd: '2026-07-01T00:00:00.000Z',
    },
    planSummary: {
      effectivePlan: 'pro',
      currentPeriodEnd: '2026-07-01T00:00:00.000Z',
      isLifetime: false,
    },
  };
  assert.equal(
    resolveEffectivePlanFromUser(staleTabUser, new Date('2026-06-30T23:59:59.000Z')),
    'pro'
  );
  assert.equal(
    resolveEffectivePlanFromUser(staleTabUser, new Date('2026-07-01T00:00:01.000Z')),
    'starter'
  );

  assert.equal(PLAN_LIMITS.starter.maxPatients, 10);
  assert.equal(PLAN_CATALOG.pro.prices.EGP.annual, 1000);
});

test('formatPlanPrice and 4 billing cycles format EGP, SAR, and USD across EN/AR', () => {
  assert.deepEqual(BILLING_CYCLES, ['monthly', 'quarterly', 'semiannual', 'annual']);
  assert.deepEqual(CYCLE_DAYS, { monthly: 30, quarterly: 90, semiannual: 180, annual: 365 });
  assert.equal(normalizeBillingCycle('semiannual'), 'semiannual');
  assert.equal(normalizeBillingCycle('weekly', 'annual'), 'annual');

  assert.equal(formatPlanPrice('pro', 'EGP', 'monthly', false), '100 EGP');
  assert.equal(formatPlanPrice('pro', 'EGP', 'quarterly', false), '270 EGP');
  assert.equal(formatPlanPrice('pro', 'EGP', 'semiannual', false), '500 EGP');
  assert.equal(formatPlanPrice('pro', 'EGP', 'annual', true), '1,000 ج.م');
  assert.equal(formatPlanPrice('elite', 'EGP', 'quarterly', false), '400 EGP');
  assert.equal(formatPlanPrice('elite', 'EGP', 'semiannual', true), '750 ج.م');
  assert.equal(formatPlanPrice('elite', 'USD', 'quarterly', false), '$27');
  assert.equal(formatPlanPrice('elite', 'USD', 'semiannual', false), '$50');
  assert.equal(formatPlanPrice('elite', 'USD', 'annual', false), '$100');
  assert.equal(formatEquivalentMonthlyPrice('pro', 'EGP', 'semiannual', false), '83 EGP');
  assert.equal(formatEquivalentMonthlyPrice('elite', 'EGP', 'annual', false), '125 EGP');
});

test('EN and AR subscription & admin locale files parse cleanly and have matching keys', () => {
  for (const ns of ['subscription.json', 'admin.json']) {
    const enPath = path.resolve(process.cwd(), `src/locales/en/${ns}`);
    const arPath = path.resolve(process.cwd(), `src/locales/ar/${ns}`);
    const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
    const ar = JSON.parse(fs.readFileSync(arPath, 'utf8'));
    assert.deepEqual(collectKeys(en), collectKeys(ar), `Key mismatch in ${ns}`);
  }
});
