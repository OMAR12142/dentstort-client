import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  optimizeCloudinaryPdfImageUrl,
  preparePdfCases,
  collectCasePdfPhotos,
  aggregateClinicalScope,
  buildPortfolioPdfFileName,
  buildPdfBlobFromJpegs,
  designRectToPdfRect,
} from '../src/utils/exportPortfolioPdf.js';

describe('exportPortfolioPdf zero-server-load helpers & PDF 1.4 binary assembler', () => {
  it('injects Cloudinary on-the-fly w_600 CDN transforms cleanly without touching local blobs or external URLs', () => {
    const rawCdn =
      'https://res.cloudinary.com/demo/image/upload/v1700000000/cases/molar.png';
    assert.equal(
      optimizeCloudinaryPdfImageUrl(rawCdn),
      'https://res.cloudinary.com/demo/image/upload/w_600,c_limit,q_auto:eco,f_jpg/v1700000000/cases/molar.png',
    );
    assert.equal(
      optimizeCloudinaryPdfImageUrl(
        'https://res.cloudinary.com/demo/image/upload/w_600,c_limit,q_auto:eco,f_jpg/v1/x.jpg',
      ),
      'https://res.cloudinary.com/demo/image/upload/w_600,c_limit,q_auto:eco,f_jpg/v1/x.jpg',
    );
    assert.equal(optimizeCloudinaryPdfImageUrl('blob:http://localhost/123'), 'blob:http://localhost/123');
    assert.equal(optimizeCloudinaryPdfImageUrl('https://example.com/photo.jpg'), 'https://example.com/photo.jpg');
  });

  it('filters unpublished cases, prioritizes featured cases first, and caps exported lookbook at 40 cases', () => {
    const many = Array.from({ length: 52 }, (_, i) => ({
      _id: `c${i + 1}`,
      isPublished: i !== 0, // c1 is unpublished and must be excluded
      isFeatured: i === 42 || i === 44,
    }));
    const prepared = preparePdfCases(many);
    assert.equal(prepared.length, 40);
    assert.equal(prepared[0]._id, 'c43');
    assert.equal(prepared[1]._id, 'c45');
    assert.equal(prepared[2]._id, 'c2');
    assert.ok(prepared.every((c) => c._id !== 'c1'));
  });

  it('collects up to 4 unique clinical photos in logical Before -> stages -> After order', () => {
    assert.deepEqual(
      collectCasePdfPhotos({
        beforeImage: 'https://cdn.test/before.jpg',
        images: [
          'https://cdn.test/before.jpg',
          'https://cdn.test/mid1.jpg',
          'https://cdn.test/mid2.jpg',
          'https://cdn.test/mid3.jpg',
        ],
        afterImage: 'https://cdn.test/after.jpg',
      }),
      [
        'https://cdn.test/before.jpg',
        'https://cdn.test/mid1.jpg',
        'https://cdn.test/mid2.jpg',
        'https://cdn.test/mid3.jpg',
      ],
    );

    assert.deepEqual(
      collectCasePdfPhotos({
        beforeImage: 'https://cdn.test/before.jpg',
        images: ['https://cdn.test/mid1.jpg', 'https://cdn.test/after.jpg'],
        afterImage: 'https://cdn.test/after.jpg',
      }),
      [
        'https://cdn.test/before.jpg',
        'https://cdn.test/mid1.jpg',
        'https://cdn.test/after.jpg',
      ],
    );

    assert.deepEqual(
      collectCasePdfPhotos({
        coverImage: 'https://cdn.test/only.jpg',
        selectedImages: ['https://cdn.test/only.jpg'],
      }),
      ['https://cdn.test/only.jpg'],
    );
  });

  it('aggregates clinical scope categories and featured counts cleanly for Page 1', () => {
    const scope = aggregateClinicalScope([
      { treatmentType: ['Endo'], isFeatured: true },
      { treatmentType: ['Endo', 'Fixed'], isFeatured: false },
      { treatmentType: ['pedo'], category: 'General', isFeatured: true },
    ]);
    assert.equal(scope.featuredCount, 2);
    assert.deepEqual(scope.categories, [
      { label: 'Endo', count: 2 },
      { label: 'Fixed', count: 1 },
      { label: 'Pedo', count: 1 },
    ]);
  });

  it('builds safe PDF filenames without duplicate Dr. prefixes', () => {
    assert.equal(
      buildPortfolioPdfFileName('Dr. Omar Selema', 'omar-selema'),
      'Dr-Omar-Selema-Portfolio.pdf',
    );
    assert.equal(
      buildPortfolioPdfFileName('د. سارة أحمد', 'dr-sara-ahmed'),
      'Dr-sara-ahmed-Portfolio.pdf',
    );
    assert.equal(buildPortfolioPdfFileName('', ''), 'Dr-Clinical-Portfolio.pdf');
  });

  it('assembles a standards-compliant PDF 1.4 Blob with accurate xref byte offsets', async () => {
    const fakeJpeg1 = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
    const fakeJpeg2 = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02, 0xff, 0xd9]);
    const blob = buildPdfBlobFromJpegs([
      { jpegBytes: fakeJpeg1, widthPx: 840, heightPx: 1188 },
      { jpegBytes: fakeJpeg2, widthPx: 840, heightPx: 1188 },
    ]);

    assert.equal(blob.type, 'application/pdf');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const ascii = new TextDecoder('latin1').decode(bytes);

    assert.ok(ascii.startsWith('%PDF-1.4\n'));
    assert.ok(ascii.includes('/Count 2'));
    assert.ok(ascii.includes('/Kids [5 0 R 8 0 R]'));
    assert.ok(ascii.includes('/MediaBox [0 0 595.28 841.89]'));
    assert.ok(ascii.includes('xref\n0 9\n'));
    assert.ok(ascii.trimEnd().endsWith('%%EOF'));

    const match = ascii.match(/startxref\n(\d+)\n%%EOF/);
    assert.ok(match);
    const startXref = Number(match[1]);
    assert.equal(ascii.slice(startXref, startXref + 4), 'xref');
  });

  it('converts top-left design rectangles to bottom-left PDF point coordinates and emits clickable /Annots URI links', async () => {
    const rect = designRectToPdfRect(0, 0, 992, 1403);
    assert.equal(rect[0], 0);
    assert.equal(rect[1], 0);
    assert.ok(Math.abs(rect[2] - 595.28) < 0.01);
    assert.ok(Math.abs(rect[3] - 841.89) < 0.01);

    const topRightBtn = designRectToPdfRect(500, 100, 200, 50);
    assert.ok(topRightBtn[2] > topRightBtn[0]);
    assert.ok(topRightBtn[3] > topRightBtn[1]);
    assert.ok(topRightBtn[1] > 700); // top of page in bottom-left PDF points

    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
    const blob = buildPdfBlobFromJpegs([
      {
        jpegBytes: fakeJpeg,
        widthPx: 840,
        heightPx: 1188,
        annotations: [
          { rect: [36, 780, 240, 810], uri: 'https://dentstory.site/portfolio/omar-selema' },
          { rect: [36, 300, 240, 340], uri: 'https://wa.me/201001234567' },
          { rect: [36, 250, 240, 280], uri: 'mailto:dr(clinic)@dentstory.site' },
        ],
      },
      {
        jpegBytes: fakeJpeg,
        widthPx: 840,
        heightPx: 1188,
        annotations: [
          { rect: [30, 10, 220, 30], uri: 'tel:+201001234567' },
        ],
      },
    ]);

    const ascii = new TextDecoder('latin1').decode(new Uint8Array(await blob.arrayBuffer()));
    assert.ok(ascii.includes('/Annots [9 0 R 10 0 R 11 0 R]'));
    assert.ok(ascii.includes('/Annots [12 0 R]'));
    assert.ok(ascii.includes('/Subtype /Link'));
    assert.ok(ascii.includes('/URI (https://dentstory.site/portfolio/omar-selema)'));
    assert.ok(ascii.includes('/URI (https://wa.me/201001234567)'));
    assert.ok(ascii.includes('/URI (mailto:dr\\(clinic\\)@dentstory.site)'));
    assert.ok(ascii.includes('/URI (tel:+201001234567)'));
    assert.ok(ascii.includes('xref\n0 13\n'));

    const match = ascii.match(/startxref\n(\d+)\n%%EOF/);
    assert.ok(match);
    assert.equal(ascii.slice(Number(match[1]), Number(match[1]) + 4), 'xref');
  });
});
