import PptxGenJS from 'pptxgenjs';
import {
  formatDoctorDisplayName,
  toEditorialTitleCase,
} from './portfolioFormatters.js';
import { optimizeCloudinaryPdfImageUrl, preparePdfCases, collectCasePdfPhotos } from './exportPortfolioPdf.js';
import { imageUrlToDataUrl, deliverBlobDownload } from './portfolioExportHelpers.js';

const THEME_PALETTES = {
  'clinical-blue': {
    bg: 'F8FAFC',
    headerBg: '0A66C2',
    headerText: 'FFFFFF',
    accent: '0A66C2',
    title: '0F172A',
    body: '334155',
    muted: '64748B',
    cardBg: 'FFFFFF',
    border: 'CBD5E1',
  },
  'emerald-care': {
    bg: 'F4FBF8',
    headerBg: '057642',
    headerText: 'FFFFFF',
    accent: '057642',
    title: '0F172A',
    body: '334155',
    muted: '64748B',
    cardBg: 'FFFFFF',
    border: 'A7F3D0',
  },
  'midnight-slate': {
    bg: '0F172A',
    headerBg: '020617',
    headerText: 'F8FAFC',
    accent: '38BDF8',
    title: 'F8FAFC',
    body: 'CBD5E1',
    muted: '94A3B8',
    cardBg: '1E293B',
    border: '334155',
  },
  'pearl-minimal': {
    bg: 'FFFFFF',
    headerBg: '1E293B',
    headerText: 'FFFFFF',
    accent: '2563EB',
    title: '1E293B',
    body: '475569',
    muted: '64748B',
    cardBg: 'F8FAFC',
    border: 'E2E8F0',
  },
};

export async function exportPortfolioPptx({
  portfolio = {},
  cases = [],
  slug,
  isArabic = false,
  onProgress,
}) {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  const resolvedSlug = slug || portfolio?.slug || '';
  const coverTheme = portfolio?.coverTheme || 'clinical-blue';
  const palette = THEME_PALETTES[coverTheme] || THEME_PALETTES['clinical-blue'];
  const vis = portfolio?.visibility || {};
  const dentist = portfolio?.dentist || portfolio?.user || {};
  const doctorName = formatDoctorDisplayName(dentist?.name || 'Dentist', isArabic);

  const sourceCases = Array.isArray(cases) && cases.length > 0
    ? cases
    : portfolio?.publishedCases || portfolio?.cases || [];
  const exportedCases = preparePdfCases(sourceCases);
  const totalSlides = 1 + exportedCases.length;

  // ── Slide 1: Cover Slide ─────────────────────
  onProgress?.({ current: 1, total: totalSlides });
  const coverSlide = pptx.addSlide();
  coverSlide.background = { color: palette.bg };

  // Top Band
  coverSlide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 2.3,
    fill: { color: palette.headerBg },
    line: { color: palette.headerBg, pt: 0 },
  });

  coverSlide.addText('DENTSTORY · CLINICAL PORTFOLIO', {
    x: 0.7,
    y: 0.35,
    w: 7,
    h: 0.35,
    fontSize: 11,
    bold: true,
    color: palette.headerText,
    charSpacing: 2,
  });

  if (resolvedSlug) {
    coverSlide.addText(`dentstory.site/portfolio/${resolvedSlug}`, {
      x: 7.8,
      y: 0.35,
      w: 4.8,
      h: 0.35,
      fontSize: 11,
      bold: true,
      align: 'right',
      color: palette.headerText,
    });
  }

  const portraitUrl = dentist?.profilePhoto?.url || dentist?.profilePhoto || '';
  const portraitDataUrl = portraitUrl
    ? await imageUrlToDataUrl(optimizeCloudinaryPdfImageUrl(portraitUrl))
    : null;

  coverSlide.addText(doctorName, {
    x: portraitDataUrl ? 2.65 : 0.7,
    y: 0.9,
    w: 9.8,
    h: 0.75,
    fontSize: 30,
    bold: true,
    color: palette.headerText,
  });

  if (vis.clinicInfo !== false && portfolio?.clinicName) {
    coverSlide.addText(portfolio.clinicName, {
      x: portraitDataUrl ? 2.65 : 0.7,
      y: 1.65,
      w: 9.8,
      h: 0.4,
      fontSize: 14,
      color: palette.headerText,
    });
  }

  if (portraitDataUrl) {
    coverSlide.addImage({
      data: portraitDataUrl,
      x: 0.7,
      y: 0.85,
      w: 1.65,
      h: 1.65,
      rounding: true,
    });
  }

  // Specialties & Bio Card
  const services = vis.specialties !== false && Array.isArray(portfolio?.services)
    ? portfolio.services.slice(0, 6).join(' · ')
    : '';
  const bioText = vis.bio !== false ? portfolio?.bio || '' : '';

  coverSlide.addShape(pptx.ShapeType.roundRect, {
    x: 0.7,
    y: 2.75,
    w: 7.7,
    h: 4.1,
    fill: { color: palette.cardBg },
    line: { color: palette.border, pt: 1 },
  });

  if (services) {
    coverSlide.addText(services, {
      x: 1.0,
      y: 3.0,
      w: 7.1,
      h: 0.55,
      fontSize: 13,
      bold: true,
      color: palette.accent,
    });
  }

  coverSlide.addText(
    bioText || (isArabic ? 'ملف الحالات السريرية الموثق' : 'Documented Clinical Cases & Case Studies'),
    {
      x: 1.0,
      y: services ? 3.65 : 3.0,
      w: 7.1,
      h: 2.9,
      fontSize: 13,
      color: palette.body,
      valign: 'top',
    },
  );

  // Contact & Metrics Card
  coverSlide.addShape(pptx.ShapeType.roundRect, {
    x: 8.65,
    y: 2.75,
    w: 3.98,
    h: 4.1,
    fill: { color: palette.cardBg },
    line: { color: palette.border, pt: 1 },
  });

  const contactLines = [];
  contactLines.push({
    text: `${exportedCases.length}+ ${isArabic ? 'حالة موثقة' : 'Documented Cases'}`,
    options: { bold: true, fontSize: 16, color: palette.accent, breakLine: true },
  });
  if (vis.yearsOfExperience !== false && Number(portfolio?.yearsOfExperience) > 0) {
    contactLines.push({
      text: `${portfolio.yearsOfExperience}+ ${isArabic ? 'سنوات خبرة' : 'Years Experience'}`,
      options: { bold: true, fontSize: 13, color: palette.title, breakLine: true },
    });
  }
  if (vis.clinicInfo !== false && vis.locationCard !== false && portfolio?.clinicAddress) {
    contactLines.push({
      text: `\n${portfolio.clinicAddress}`,
      options: { fontSize: 11, color: palette.body, breakLine: true },
    });
  }
  if (vis.phone !== false && portfolio?.contactPhone) {
    contactLines.push({
      text: `\n${portfolio.contactPhone}`,
      options: { fontSize: 11, color: palette.body, breakLine: true },
    });
  }
  if (vis.email !== false && portfolio?.contactEmail) {
    contactLines.push({
      text: `\n${portfolio.contactEmail}`,
      options: { fontSize: 11, color: palette.body, breakLine: true },
    });
  }

  coverSlide.addText(contactLines, {
    x: 8.95,
    y: 3.0,
    w: 3.4,
    h: 3.6,
    valign: 'top',
  });

  // ── Slides 2..N: Individual Case Slides ──────
  for (let i = 0; i < exportedCases.length; i++) {
    const c = exportedCases[i];
    onProgress?.({ current: i + 2, total: totalSlides });

    const slide = pptx.addSlide();
    slide.background = { color: palette.bg };

    const rawCat = Array.isArray(c.treatmentType)
      ? c.treatmentType[0]
      : c.category || 'Clinical Case';
    const categoryLabel = toEditorialTitleCase(rawCat);
    const hasBeforeAfter = Boolean(c.beforeImage && c.afterImage);

    // Header
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.333,
      h: 0.14,
      fill: { color: palette.accent },
      line: { color: palette.accent, pt: 0 },
    });

    slide.addText(categoryLabel.toUpperCase(), {
      x: 0.7,
      y: 0.35,
      w: 6,
      h: 0.3,
      fontSize: 10,
      bold: true,
      color: palette.accent,
      charSpacing: 1.5,
    });

    slide.addText(`${String(i + 1).padStart(2, '0')} / ${String(exportedCases.length).padStart(2, '0')}`, {
      x: 10.5,
      y: 0.35,
      w: 2.1,
      h: 0.3,
      fontSize: 10,
      bold: true,
      align: 'right',
      color: palette.muted,
    });

    slide.addText(c.title || `Case #${i + 1}`, {
      x: 0.7,
      y: 0.7,
      w: 11.9,
      h: 0.55,
      fontSize: 22,
      bold: true,
      color: palette.title,
    });

    const descY = 1.3;
    const hasDesc = Boolean(c.description && c.description.trim());
    if (hasDesc) {
      slide.addText(c.description.trim().slice(0, 320), {
        x: 0.7,
        y: descY,
        w: 11.9,
        h: 0.85,
        fontSize: 12,
        color: palette.body,
        valign: 'top',
      });
    }

    const mediaTopY = hasDesc ? 2.25 : 1.45;
    const mediaHeight = hasDesc ? 4.65 : 5.4;

    if (hasBeforeAfter) {
      const [beforeData, afterData] = await Promise.all([
        imageUrlToDataUrl(optimizeCloudinaryPdfImageUrl(c.beforeImage)),
        imageUrlToDataUrl(optimizeCloudinaryPdfImageUrl(c.afterImage)),
      ]);
      const cardW = 5.75;
      const cards = [
        { label: isArabic ? 'قبل' : 'BEFORE', data: beforeData, x: 0.7 },
        { label: isArabic ? 'بعد' : 'AFTER', data: afterData, x: 6.88 },
      ];
      cards.forEach((slot) => {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: slot.x,
          y: mediaTopY,
          w: cardW,
          h: mediaHeight,
          fill: { color: palette.cardBg },
          line: { color: palette.border, pt: 1 },
        });
        if (slot.data) {
          slide.addImage({
            data: slot.data,
            x: slot.x + 0.12,
            y: mediaTopY + 0.42,
            w: cardW - 0.24,
            h: mediaHeight - 0.54,
            sizing: { type: 'contain', w: cardW - 0.24, h: mediaHeight - 0.54 },
          });
        }
        slide.addText(slot.label, {
          x: slot.x + 0.15,
          y: mediaTopY + 0.08,
          w: cardW - 0.3,
          h: 0.3,
          fontSize: 10,
          bold: true,
          color: palette.accent,
        });
      });
    } else {
      const urls = collectCasePdfPhotos(c).slice(0, 4);
      const dataUrls = (
        await Promise.all(urls.map((u) => imageUrlToDataUrl(optimizeCloudinaryPdfImageUrl(u))))
      ).filter(Boolean);

      if (dataUrls.length > 0) {
        const cols = dataUrls.length <= 2 ? dataUrls.length : 2;
        const rows = Math.ceil(dataUrls.length / cols);
        const gap = 0.25;
        const cellW = (11.93 - gap * (cols - 1)) / cols;
        const cellH = (mediaHeight - gap * (rows - 1)) / rows;

        dataUrls.forEach((dUrl, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const x = 0.7 + col * (cellW + gap);
          const y = mediaTopY + row * (cellH + gap);

          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w: cellW,
            h: cellH,
            fill: { color: palette.cardBg },
            line: { color: palette.border, pt: 1 },
          });
          slide.addImage({
            data: dUrl,
            x: x + 0.08,
            y: y + 0.08,
            w: cellW - 0.16,
            h: cellH - 0.16,
            sizing: { type: 'contain', w: cellW - 0.16, h: cellH - 0.16 },
          });
        });
      }
    }

    // Footer
    slide.addText(`${doctorName}${resolvedSlug ? ` · dentstory.site/portfolio/${resolvedSlug}` : ''}`, {
      x: 0.7,
      y: 7.05,
      w: 11.9,
      h: 0.3,
      fontSize: 9,
      color: palette.muted,
    });
  }

  const pptxBlob = await pptx.write({ outputType: 'blob' });
  const fileName = 'DentStory-Portfolio.pptx';
  deliverBlobDownload(pptxBlob, fileName);

  return { fileName, slideCount: totalSlides, exportedCasesCount: exportedCases.length };
}
