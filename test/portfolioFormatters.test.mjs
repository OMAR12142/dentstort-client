import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getCasePosterCategoryDisplay,
  getStackedSignatureLines,
  getRadiographInitials,
  getPhotoCaption,
  toEditorialTitleCase,
  resolveSignatureArtboard,
  resolveFilmstripArtboard,
  resolveArtboardStepLabels,
} from '../src/utils/portfolioFormatters.js';

describe('portfolioFormatters Task 29 dynamic category poster display', () => {
  it('renders short single-word Latin categories intact without expansion on clinical-signature', () => {
    assert.deepEqual(
      getStackedSignatureLines({ treatmentType: 'pedo' }),
      ['PEDO'],
    );
    assert.deepEqual(
      getStackedSignatureLines({ treatmentType: ['Endo'] }),
      ['ENDO'],
    );
    assert.deepEqual(
      getStackedSignatureLines({ category: 'Perio' }),
      ['PERIO'],
    );
    assert.deepEqual(
      getStackedSignatureLines({ treatmentType: 'Implant' }),
      ['IMPLANT'],
    );
    assert.deepEqual(
      getStackedSignatureLines({ treatmentType: 'Surgery' }),
      ['SURGERY'],
    );
    assert.deepEqual(
      getStackedSignatureLines({ category: 'Fixed' }),
      ['FIXED'],
    );
  });

  it('splits longer Latin categories (>= 8 chars) and multi-word categories cleanly while keeping Arabic words intact', () => {
    assert.deepEqual(
      getStackedSignatureLines({ category: 'Endodontics' }),
      ['ENDO', 'DONT', 'ICS'],
    );
    assert.deepEqual(
      getStackedSignatureLines({ category: 'Cosmetic Dentistry' }),
      ['COSMETIC', 'DENTISTRY'],
    );
    assert.deepEqual(
      getStackedSignatureLines({ category: 'علاج الجذور والأعصاب' }),
      ['علاج', 'الجذور', 'والأعصاب'],
    );
    assert.deepEqual(
      getStackedSignatureLines({}),
      ['DENTAL'],
    );
  });

  it('derives radiograph-split monogram letters directly from case category and preserves intact Arabic', () => {
    assert.deepEqual(
      getRadiographInitials({ treatmentType: 'pedo' }),
      ['P', 'E', 'D', 'O'],
    );
    assert.deepEqual(
      getRadiographInitials({ treatmentType: ['Endo'] }),
      ['E', 'N', 'D', 'O'],
    );
    assert.deepEqual(
      getRadiographInitials({ category: 'Perio' }),
      ['P', 'E', 'R', 'I', 'O'],
    );
    assert.deepEqual(
      getRadiographInitials({ treatmentType: 'Implant' }),
      ['I', 'M', 'P'],
    );
    assert.deepEqual(
      getRadiographInitials({ treatmentType: 'Surgery' }),
      ['S', 'U', 'R', 'G'],
    );
    const arDisplay = getCasePosterCategoryDisplay({ category: 'حشو تجميلي' });
    assert.equal(arDisplay.isArabicVertical, true);
    assert.deepEqual(arDisplay.verticalLetters, ['حشو تجميلي']);
    assert.equal(arDisplay.categorySubtitle, 'حشو تجميلي');
  });

  it('formats Latin strings in editorial Title Case and leaves Arabic untouched', () => {
    assert.equal(
      getCasePosterCategoryDisplay({ treatmentType: 'pedo' }).categorySubtitle,
      'Pedo',
    );
    assert.equal(
      toEditorialTitleCase('pedo crowns & esthetic rehab'),
      'Pedo Crowns & Esthetic Rehab',
    );
    assert.equal(
      toEditorialTitleCase('PEDO CROWNS & ESTHETIC REHAB'),
      'Pedo Crowns & Esthetic Rehab',
    );
    assert.equal(
      toEditorialTitleCase('تجميل الأسنان الأمامية'),
      'تجميل الأسنان الأمامية',
    );
  });

  it('detects single-photo vs guaranteed Before -> After frame ordering', () => {
    const single = resolveSignatureArtboard({
      coverImage: 'https://example.com/only.jpg',
      selectedImages: ['https://example.com/only.jpg'],
    });
    assert.equal(single.isSinglePhoto, true);
    assert.equal(single.hasBeforeAfter, false);
    assert.equal(single.topImg, 'https://example.com/only.jpg');
    assert.equal(single.bottomImg, null);

    const paired = resolveSignatureArtboard({
      beforeImage: 'https://example.com/before.jpg',
      afterImage: 'https://example.com/after.jpg',
      coverImage: 'https://example.com/after.jpg',
      stepLabels: ['Pre', 'Post'],
    });
    assert.equal(paired.isSinglePhoto, false);
    assert.equal(paired.hasBeforeAfter, true);
    assert.equal(paired.topImg, 'https://example.com/before.jpg');
    assert.equal(paired.bottomImg, 'https://example.com/after.jpg');
    assert.deepEqual(paired.stepPills, ['Pre', 'Post']);
  });

  it('builds dynamic surgical-filmstrip frames (1..4) and smart specialty captions without blank slots', () => {
    const onePhoto = resolveFilmstripArtboard({
      beforeImage: 'https://example.com/1.jpg',
      treatmentType: ['Perio'],
    });
    assert.equal(onePhoto.count, 1);
    assert.deepEqual(onePhoto.frames, ['https://example.com/1.jpg']);
    assert.deepEqual(onePhoto.labels, ['CLINICAL VIEW']);

    const twoPhotos = resolveFilmstripArtboard({
      beforeImage: 'https://example.com/b.jpg',
      afterImage: 'https://example.com/a.jpg',
      treatmentType: ['Perio'],
    });
    assert.equal(twoPhotos.count, 2);
    assert.deepEqual(twoPhotos.frames, ['https://example.com/b.jpg', 'https://example.com/a.jpg']);
    assert.deepEqual(twoPhotos.labels, ['BEFORE', 'AFTER']);

    const threeEndo = resolveFilmstripArtboard({
      images: [
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
      ],
      treatmentType: ['Endodontics'],
    });
    assert.equal(threeEndo.count, 3);
    assert.deepEqual(threeEndo.labels, ['PRE-OP', 'WORKING', 'POST-OP']);

    const threeSurg = resolveFilmstripArtboard({
      selectedImages: [
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
      ],
      treatmentType: ['Implant'],
    });
    assert.equal(threeSurg.count, 3);
    assert.deepEqual(threeSurg.labels, ['PRE-OP', 'SURGICAL', 'POST-OP']);

    const threeDefault = resolveFilmstripArtboard({
      selectedImages: [
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
      ],
      treatmentType: ['Pedo'],
    });
    assert.equal(threeDefault.count, 3);
    assert.deepEqual(threeDefault.labels, ['PRE-OP', 'PROCEDURE', 'POST-OP']);

    const fourEndo = resolveFilmstripArtboard({
      selectedImages: [
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
        'https://example.com/4.jpg',
        'https://example.com/5.jpg',
      ],
      treatmentType: ['Endo'],
    });
    assert.equal(fourEndo.count, 4);
    assert.equal(fourEndo.frames.length, 4);
    assert.deepEqual(fourEndo.labels, ['PRE-OP', 'ACCESS', 'OBTURATION', 'POST-OP']);

    const fourSurg = resolveFilmstripArtboard({
      selectedImages: [
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
        'https://example.com/4.jpg',
      ],
      treatmentType: ['Surgery'],
    });
    assert.deepEqual(fourSurg.labels, ['PRE-OP', 'FLAP', 'SECTIONING', 'POST-OP']);

    const fourCustomOverride = resolveFilmstripArtboard({
      selectedImages: [
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
        'https://example.com/4.jpg',
      ],
      treatmentType: ['Pedo'],
      stepLabels: ['Diagnosis', '', 'Restoration', 'Follow-up'],
    });
    assert.deepEqual(fourCustomOverride.labels, ['Diagnosis', 'STAGE 02', 'Restoration', 'Follow-up']);
  });

  it('aligns optional 50-char per-photo captions 1-to-1 with selectedImages across reordered views and preserves blanks', () => {
    const sample = {
      selectedImages: ['https://cdn/1.jpg', 'https://cdn/2.jpg', 'https://cdn/3.jpg'],
      coverImage: 'https://cdn/3.jpg',
      beforeImage: 'https://cdn/1.jpg',
      afterImage: 'https://cdn/3.jpg',
      stepLabels: ['Pre-op periapical radiograph (upper left molar)', '', 'Final Zirconia crown cementation at 6-month recall'],
    };

    // Index 2 in selectedImages has a 50-char truncated caption even when hoisted to coverImage (slot 0)
    assert.equal(getPhotoCaption(sample, 'https://cdn/1.jpg', 0), 'Pre-op periapical radiograph (upper left molar)');
    assert.equal(getPhotoCaption(sample, 'https://cdn/2.jpg', 1), '');
    assert.equal(
      getPhotoCaption(sample, 'https://cdn/3.jpg', 0),
      'Final Zirconia crown cementation at 6-month recall',
    );
    assert.equal(getPhotoCaption(sample, 'https://cdn/3.jpg', 0).length, 50);

    // Radiograph-split uses custom captions for populated slots and smart defaults for blanks
    assert.deepEqual(resolveArtboardStepLabels(sample, 'radiograph-split'), [
      'Pre-op periapical radiograph (upper left molar)',
      'Master cone',
      'Final Zirconia crown cementation at 6-month recall',
    ]);

    // Clinical-signature only exposes non-empty frameCaptions while keeping BEFORE/AFTER stepPills
    const sig = resolveSignatureArtboard({
      ...sample,
      selectedImages: ['https://cdn/1.jpg', 'https://cdn/2.jpg'],
      stepLabels: ['Baseline', ''],
    });
    assert.deepEqual(sig.frameCaptions, ['Baseline', '']);
  });
});
