import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  IMAGE_EDITOR_ASPECTS,
  clampCropRect,
  computeInitialCropRect,
  getTransformedDimensions,
  moveCropRect,
  resizeCropRect,
} from '../src/utils/imageEditorHelpers.js';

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

test('getTransformedDimensions swaps width and height on 90/270 rotations', () => {
  assert.deepEqual(getTransformedDimensions(1600, 900, 0), { width: 1600, height: 900 });
  assert.deepEqual(getTransformedDimensions(1600, 900, 90), { width: 900, height: 1600 });
  assert.deepEqual(getTransformedDimensions(1600, 900, 180), { width: 1600, height: 900 });
  assert.deepEqual(getTransformedDimensions(1600, 900, 270), { width: 900, height: 1600 });
});

test('computeInitialCropRect centers aspect-constrained crops within image bounds', () => {
  const free = computeInitialCropRect(1200, 900, 'free');
  assert.deepEqual(free, { x: 0, y: 0, w: 1200, h: 900 });

  const square = computeInitialCropRect(1600, 800, '1:1');
  assert.deepEqual(square, { x: 400, y: 0, w: 800, h: 800 });

  const cover = computeInitialCropRect(1600, 1200, '16:9');
  assert.equal(cover.w, 1600);
  assert.equal(cover.h, 900);
  assert.equal(cover.y, 150);

  const fourByThree = computeInitialCropRect(1000, 1000, '4:3');
  assert.equal(fourByThree.w, 1000);
  assert.equal(fourByThree.h, 750);
  assert.equal(fourByThree.y, 125);
});

test('moveCropRect and resizeCropRect strictly clamp inside image bounds', () => {
  const moved = moveCropRect({ x: 100, y: 100, w: 400, h: 300 }, 999, -200, 1000, 800);
  assert.deepEqual(moved, { x: 600, y: 0, w: 400, h: 300 });

  const resizedFree = resizeCropRect(
    { x: 100, y: 100, w: 400, h: 300 },
    'se',
    900,
    900,
    1000,
    800,
    null
  );
  assert.deepEqual(resizedFree, { x: 100, y: 100, w: 900, h: 700 });

  const resizedSquare = resizeCropRect(
    { x: 100, y: 100, w: 300, h: 300 },
    'se',
    120,
    40,
    1000,
    800,
    IMAGE_EDITOR_ASPECTS['1:1']
  );
  assert.equal(resizedSquare.w, resizedSquare.h);
  assert.ok(resizedSquare.x + resizedSquare.w <= 1000);
  assert.ok(resizedSquare.y + resizedSquare.h <= 800);

  const clamped = clampCropRect({ x: -50, y: -10, w: 2000, h: 1000 }, 1000, 800);
  assert.deepEqual(clamped, { x: 0, y: 0, w: 1000, h: 800 });
});

test('EN and AR imageEditor locale sections parse cleanly and match keys', () => {
  const en = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'src/locales/en/common.json'), 'utf8'));
  const ar = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'src/locales/ar/common.json'), 'utf8'));
  assert.deepEqual(collectKeys(en.imageEditor), collectKeys(ar.imageEditor));
});
