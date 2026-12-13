import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PORTFOLIO_FONT_STYLES, getPortfolioFontConfig } from '../src/utils/portfolioFonts.js';
import { PLAN_LIMITS } from '../src/config/planCatalog.js';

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

test('portfolio font presets resolve EN and AR font families cleanly', () => {
  assert.deepEqual(
    PORTFOLIO_FONT_STYLES.map((f) => f.id),
    ['modern', 'editorial', 'classic']
  );

  const editorialEn = getPortfolioFontConfig('editorial', false);
  assert.equal(editorialEn.id, 'editorial');
  assert.match(editorialEn.headingFont, /Playfair Display/);

  const editorialAr = getPortfolioFontConfig('editorial', true);
  assert.equal(editorialAr.id, 'editorial');
  assert.match(editorialAr.headingFont, /Amiri/);

  const classicAr = getPortfolioFontConfig('classic', true);
  assert.match(classicAr.bodyFont, /Tajawal/);

  const fallback = getPortfolioFontConfig('unknown-style', false);
  assert.equal(fallback.id, 'modern');
});

test('planCatalog matches Task 53 export & font capabilities', () => {
  assert.equal(PLAN_LIMITS.starter.allowJpegExport, false);
  assert.equal(PLAN_LIMITS.starter.allowPptxExport, false);
  assert.equal(PLAN_LIMITS.starter.allowFlipbook, false);
  assert.equal(PLAN_LIMITS.starter.allowCustomFont, false);

  assert.equal(PLAN_LIMITS.pro.allowJpegExport, true);
  assert.equal(PLAN_LIMITS.pro.allowPptxExport, false);
  assert.equal(PLAN_LIMITS.pro.allowFlipbook, false);
  assert.equal(PLAN_LIMITS.pro.allowCustomFont, true);

  assert.equal(PLAN_LIMITS.elite.allowJpegExport, true);
  assert.equal(PLAN_LIMITS.elite.allowPptxExport, true);
  assert.equal(PLAN_LIMITS.elite.allowFlipbook, true);
  assert.equal(PLAN_LIMITS.elite.allowCustomFont, true);
});

test('EN and AR portfolio.json locale files parse cleanly and share matching keys', () => {
  const enPath = path.resolve(process.cwd(), 'src/locales/en/portfolio.json');
  const arPath = path.resolve(process.cwd(), 'src/locales/ar/portfolio.json');
  const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
  const ar = JSON.parse(fs.readFileSync(arPath, 'utf8'));
  assert.deepEqual(collectKeys(en), collectKeys(ar));
});
