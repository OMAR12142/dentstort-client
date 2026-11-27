/**
 * exportPortfolioPdf.js — Zero-dependency, zero-server-load client-side PDF 1.4 Lookbook exporter.
 *
 * Designed to stay lightweight and mobile-RAM-safe even on 500+ case accounts:
 * 1. Filters unpublished cases, prioritizes featured cases, and caps lookbook export at 40 cases (up to 20 lookbook pages + Page 1 cover = 21 pages max).
 * 2. Downscales Cloudinary image URLs on the fly via CDN transforms (`w_600,c_limit,q_auto:eco,f_jpg`).
 * 3. Renders one A4 portrait canvas (840x1188, JPEG 0.80) sequentially at a time, and zeros out canvas buffers immediately.
 * 4. Assembles a standards-compliant PDF 1.4 binary Blob with exact xref byte offsets.
 */

import {
  formatDoctorDisplayName,
  formatWhatsAppNumber,
  resolveFilmstripArtboard,
  resolveArtboardStepLabels,
  getCasePosterCategoryDisplay,
  getPhotoCaption,
  toEditorialTitleCase,
} from './portfolioFormatters.js';
import { renderCaseArtboardToCanvas } from './exportCasePoster.js';

const DESIGN_PAGE_W = 992;
const DESIGN_PAGE_H = 1403;
const PDF_PAGE_W = 840;
const PDF_PAGE_H = 1188;
const PDF_JPEG_QUALITY = 0.80;
const PDF_PT_W = 595.28;
const PDF_PT_H = 841.89;
export const MAX_PDF_CASES = 40;
const FOOTER_SAFE_HEIGHT = 56;
const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;

/**
 * Converts a top-left logical design box (992x1403) into a bottom-left PDF point [x1, y1, x2, y2] rect.
 */
export function designRectToPdfRect(
  x,
  y,
  w,
  h,
  pageWidthPt = PDF_PT_W,
  pageHeightPt = PDF_PT_H,
) {
  const safeX = Number.isFinite(x) ? x : 0;
  const safeY = Number.isFinite(y) ? y : 0;
  const safeW = Math.max(1, Number.isFinite(w) ? w : 1);
  const safeH = Math.max(1, Number.isFinite(h) ? h : 1);
  const x1 = (safeX / DESIGN_PAGE_W) * pageWidthPt;
  const y1 = pageHeightPt - ((safeY + safeH) / DESIGN_PAGE_H) * pageHeightPt;
  const x2 = ((safeX + safeW) / DESIGN_PAGE_W) * pageWidthPt;
  const y2 = pageHeightPt - (safeY / DESIGN_PAGE_H) * pageHeightPt;
  return [x1, y1, x2, y2];
}

function sanitizePdfUri(uri = '') {
  return String(uri || '')
    .replace(/[\r\n\0]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function normalizeTelUri(rawPhone = '') {
  const cleaned = String(rawPhone || '').replace(/[^\d+]/g, '');
  return cleaned.length >= 5 ? `tel:${cleaned}` : '';
}

function drawDentStoryToothEmblem(ctx, x, y, size, strokeColor, fillColor) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 24;
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(7, 4.5);
  ctx.bezierCurveTo(4.2, 4.5, 3, 7, 3, 9.8);
  ctx.bezierCurveTo(3, 13.5, 5.2, 16, 6.2, 20);
  ctx.bezierCurveTo(6.8, 22, 8.8, 22, 9.6, 19.6);
  ctx.lineTo(10.9, 15.8);
  ctx.bezierCurveTo(11.3, 14.8, 12.7, 14.8, 13.1, 15.8);
  ctx.lineTo(14.4, 19.6);
  ctx.bezierCurveTo(15.2, 22, 17.2, 22, 17.8, 20);
  ctx.bezierCurveTo(18.8, 16, 21, 13.5, 21, 9.8);
  ctx.bezierCurveTo(21, 7, 19.8, 4.5, 17, 4.5);
  ctx.bezierCurveTo(14.8, 4.5, 13.6, 6, 12, 6);
  ctx.bezierCurveTo(10.4, 6, 9.2, 4.5, 7, 4.5);
  ctx.closePath();
  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

/**
 * Injects Cloudinary on-the-fly CDN downscaling (`w_600,c_limit,q_auto:eco,f_jpg`)
 * so up to 4 clinical thumbnails per case download fast (~25-35 KB each) with zero server load.
 */
export function optimizeCloudinaryPdfImageUrl(url) {
  if (!url || typeof url !== 'string') return url;
  if (url.startsWith('blob:') || url.startsWith('data:')) return url;
  if (!/res\.cloudinary\.com/i.test(url) || !/\/image\/upload\//i.test(url)) {
    return url;
  }
  if (/w_600,c_limit,q_auto:eco,f_jpg/i.test(url)) {
    return url;
  }
  return url.replace(
    /(\/image\/upload\/)/i,
    '$1w_600,c_limit,q_auto:eco,f_jpg/',
  );
}

/**
 * Filters out unpublished cases (`isPublished === false`), prioritizes `isFeatured: true`
 * first while preserving relative order, and caps exported lookbook cases to 40 (20 lookbook pages).
 */
export function preparePdfCases(cases = []) {
  if (!Array.isArray(cases)) return [];
  const featured = [];
  const regular = [];
  for (const item of cases) {
    if (!item || typeof item !== 'object') continue;
    if (item.isPublished === false) continue;
    if (item.isFeatured) {
      featured.push(item);
    } else {
      regular.push(item);
    }
  }
  return [...featured, ...regular].slice(0, MAX_PDF_CASES);
}

/**
 * Collects up to 4 unique clinical photo URLs for a case in logical clinical progression order:
 * `beforeImage` first (if present), followed by intermediate gallery images, and `afterImage` last.
 */
export function collectCasePdfPhotos(caseData = {}) {
  const before =
    typeof caseData.beforeImage === 'string' && caseData.beforeImage.trim()
      ? caseData.beforeImage.trim()
      : null;
  const after =
    typeof caseData.afterImage === 'string' && caseData.afterImage.trim()
      ? caseData.afterImage.trim()
      : null;
  const cover =
    typeof caseData.coverImage === 'string' && caseData.coverImage.trim()
      ? caseData.coverImage.trim()
      : null;

  const imagesArr = Array.isArray(caseData.images) ? caseData.images : [];
  const selectedArr = Array.isArray(caseData.selectedImages) ? caseData.selectedImages : [];
  const gallery = [...imagesArr, ...selectedArr]
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter(Boolean);

  const unique = [];
  const pushUnique = (u) => {
    if (u && !unique.includes(u)) {
      unique.push(u);
    }
  };

  if (before) pushUnique(before);

  for (const imgUrl of gallery) {
    if (imgUrl !== before && imgUrl !== after) {
      pushUnique(imgUrl);
    }
  }

  if (!before && cover && cover !== after) {
    pushUnique(cover);
  }

  if (after) pushUnique(after);

  if (unique.length === 0 && cover) {
    pushUnique(cover);
  }

  return unique.slice(0, 4);
}

/**
 * Aggregates distinct treatment categories and highlight metrics from the loaded cases
 * for the Page 1 Clinical Scope & Case Highlights card.
 */
export function aggregateClinicalScope(cases = [], fallbackServices = []) {
  const counts = new Map();
  let featuredCount = 0;

  for (const c of Array.isArray(cases) ? cases : []) {
    if (!c || typeof c !== 'object') continue;
    if (c.isFeatured) featuredCount += 1;

    const rawTypes = Array.isArray(c.treatmentType)
      ? c.treatmentType
      : c.treatmentType
        ? [c.treatmentType]
        : [];
    const candidates = [...rawTypes, c.category]
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);

    const seenInCase = new Set();
    for (const raw of candidates) {
      const normalized = ARABIC_CHAR_REGEX.test(raw)
        ? raw
        : toEditorialTitleCase(raw);
      const key = normalized.toLowerCase();
      if (!normalized || key === 'general' || seenInCase.has(key)) continue;
      seenInCase.add(key);
      const existing = counts.get(key);
      counts.set(key, {
        label: existing?.label || normalized,
        count: (existing?.count || 0) + 1,
      });
    }
  }

  const categories = Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 8);

  if (categories.length === 0 && Array.isArray(fallbackServices)) {
    for (const svc of fallbackServices.slice(0, 8)) {
      const label = typeof svc === 'string' ? svc.trim() : '';
      if (label) categories.push({ label, count: 0 });
    }
  }

  return { categories, featuredCount };
}

/**
 * Builds a safe PDF filename (`Dr-<SanitizedName>-Portfolio.pdf`).
 */
export function buildPortfolioPdfFileName(dentistName = '', slug = '') {
  const stripped = String(dentistName || '')
    .replace(/^(dr\.?\s+|د\.?\s*|دكتور\s+|دكتورة\s+)/i, '')
    .trim();
  const asciiName = stripped
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  const asciiSlug = String(slug || '')
    .replace(/^dr[-_]?/i, '')
    .replace(/[^a-zA-Z0-9-]/g, '');
  const stem = asciiName || asciiSlug || 'Clinical';
  return `Dr-${stem}-Portfolio.pdf`;
}

/**
 * Resolves PDF palette matching the active `showcaseStyle`.
 */
function getPdfThemePalette(showcaseStyle = 'classic') {
  switch (showcaseStyle) {
    case 'radiograph-split':
      return {
        id: 'radiograph-split',
        isDark: true,
        pageBg: '#09090B',
        surfaceBg: '#121215',
        elevatedBg: '#18181B',
        heroBgTop: '#09090B',
        heroBgBottom: '#141418',
        heroText: '#FAFAFA',
        heroSubText: '#D4D4D8',
        heroEyebrow: '#FB923C',
        heroPillBg: 'rgba(234, 88, 12, 0.22)',
        heroPillBorder: 'rgba(234, 88, 12, 0.45)',
        heroPillText: '#FED7AA',
        heroRing: '#EA580C',
        border: '#27272A',
        accent: '#EA580C',
        accentSoft: 'rgba(234, 88, 12, 0.16)',
        accentText: '#FB923C',
        textPrimary: '#FAFAFA',
        textSecondary: '#E4E4E7',
        textMuted: '#A1A1AA',
        pillText: '#FFFFFF',
      };
    case 'surgical-filmstrip':
      return {
        id: 'surgical-filmstrip',
        isDark: true,
        pageBg: '#0B0D10',
        surfaceBg: '#13161C',
        elevatedBg: '#1A1E26',
        heroBgTop: '#07080B',
        heroBgBottom: '#11141B',
        heroText: '#F8FAFC',
        heroSubText: '#CBD5E1',
        heroEyebrow: '#E2E8F0',
        heroPillBg: 'rgba(248, 250, 252, 0.12)',
        heroPillBorder: 'rgba(248, 250, 252, 0.28)',
        heroPillText: '#F8FAFC',
        heroRing: '#F8FAFC',
        border: 'rgba(255, 255, 255, 0.14)',
        accent: '#F8FAFC',
        accentSoft: 'rgba(248, 250, 252, 0.12)',
        accentText: '#F8FAFC',
        textPrimary: '#F8FAFC',
        textSecondary: '#CBD5E1',
        textMuted: '#94A3B8',
        pillText: '#0B0D10',
      };
    case 'clinical-signature':
      return {
        id: 'clinical-signature',
        isDark: false,
        pageBg: '#F8FAFC',
        surfaceBg: '#FFFFFF',
        elevatedBg: '#EFF6FF',
        heroBgTop: '#2563EB',
        heroBgBottom: '#1D4ED8',
        heroText: '#FFFFFF',
        heroSubText: '#DBEAFE',
        heroEyebrow: '#BFDBFE',
        heroPillBg: 'rgba(255, 255, 255, 0.18)',
        heroPillBorder: 'rgba(255, 255, 255, 0.34)',
        heroPillText: '#FFFFFF',
        heroRing: '#FFFFFF',
        border: '#E2E8F0',
        accent: '#2563EB',
        accentSoft: 'rgba(37, 99, 235, 0.10)',
        accentText: '#1D4ED8',
        textPrimary: '#0F172A',
        textSecondary: '#334155',
        textMuted: '#64748B',
        pillText: '#FFFFFF',
      };
    default:
      return {
        id: 'classic',
        isDark: false,
        pageBg: '#F8FAFC',
        surfaceBg: '#FFFFFF',
        elevatedBg: '#EFF6FF',
        heroBgTop: '#1E3A8A',
        heroBgBottom: '#1E293B',
        heroText: '#FFFFFF',
        heroSubText: '#CBD5E1',
        heroEyebrow: '#93C5FD',
        heroPillBg: 'rgba(37, 99, 235, 0.35)',
        heroPillBorder: 'rgba(147, 197, 253, 0.42)',
        heroPillText: '#FFFFFF',
        heroRing: '#60A5FA',
        border: '#CBD5E1',
        accent: '#2563EB',
        accentSoft: 'rgba(37, 99, 235, 0.10)',
        accentText: '#1E40AF',
        textPrimary: '#0F172A',
        textSecondary: '#334155',
        textMuted: '#475569',
        pillText: '#FFFFFF',
      };
  }
}

function loadPdfImageSafe(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const optimized = optimizeCloudinaryPdfImageUrl(url);
    if (!optimized) return resolve(null);
    const img = new Image();
    if (!optimized.startsWith('blob:') && !optimized.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const timer = setTimeout(() => finish(null), 12000);
    img.onload = () => {
      clearTimeout(timer);
      finish(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
    img.src = optimized;
  });
}

function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCoverImageInCircle(ctx, img, cx, cy, radius, bgColor) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.clip();

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const size = radius * 2;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    let sWidth = img.naturalWidth;
    let sHeight = img.naturalHeight;
    let sx = 0;
    let sy = 0;
    if (imgRatio > 1) {
      sWidth = img.naturalHeight;
      sx = (img.naturalWidth - sWidth) / 2;
    } else {
      sHeight = img.naturalWidth;
      sy = (img.naturalHeight - sHeight) / 2;
    }
    ctx.drawImage(img, sx, sy, sWidth, sHeight, cx - radius, cy - radius, size, size);
  }
  ctx.restore();
}

function drawCoverImageRect(ctx, img, x, y, w, h, radius, bgColor, placeholderText = '') {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.clip();

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const destRatio = w / h;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    let sWidth = img.naturalWidth;
    let sHeight = img.naturalHeight;
    let sx = 0;
    let sy = 0;
    if (imgRatio > destRatio) {
      sWidth = img.naturalHeight * destRatio;
      sx = (img.naturalWidth - sWidth) / 2;
    } else {
      sHeight = img.naturalWidth / destRatio;
      sy = (img.naturalHeight - sHeight) / 2;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, w, h);
  } else if (placeholderText) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(placeholderText, x + w / 2, y + h / 2);
  }
  ctx.restore();
}

function wrapTextLines(ctx, text, maxWidth, maxLines = 4) {
  const raw = String(text || '').trim();
  if (!raw) return { lines: [], truncated: false };
  const paragraphs = raw.split(/\r?\n/);
  const lines = [];
  let overflowed = false;

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const words = paragraphs[pIdx].trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let line = '';

    for (let i = 0; i < words.length; i++) {
      const candidate = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(candidate).width > maxWidth && line) {
        lines.push(line);
        line = words[i];
        if (lines.length === maxLines - 1) {
          const remaining = [line, ...words.slice(i + 1)].join(' ');
          line = remaining;
          if (pIdx < paragraphs.length - 1) overflowed = true;
          break;
        }
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    if (lines.length >= maxLines) {
      if (pIdx < paragraphs.length - 1) overflowed = true;
      break;
    }
  }

  const trimmed = lines.slice(0, maxLines).map((l, idx) => {
    if (idx < maxLines - 1) return l;
    let out = l;
    const needsEllipsis = overflowed || ctx.measureText(out).width > maxWidth;
    if (!needsEllipsis) return out;
    while (out.length > 1 && ctx.measureText(`${out}...`).width > maxWidth) {
      out = out.slice(0, -1).trimEnd();
    }
    return `${out}...`;
  });

  return { lines: trimmed, truncated: overflowed };
}

function drawAlignedWrappedBlock(ctx, text, x, y, maxWidth, lineHeight, maxLines, align = 'left') {
  const isAr = ARABIC_CHAR_REGEX.test(text || '');
  const resolvedAlign = align === 'center' ? 'center' : isAr ? 'right' : align;
  const drawX = resolvedAlign === 'right' && align === 'left' ? x + maxWidth : x;

  ctx.save();
  if (isAr && 'direction' in ctx) {
    ctx.direction = 'rtl';
  }
  ctx.textAlign = resolvedAlign;
  ctx.textBaseline = 'top';
  const { lines } = wrapTextLines(ctx, text, maxWidth, maxLines);
  lines.forEach((line, idx) => {
    ctx.fillText(line, drawX, y + idx * lineHeight, maxWidth);
  });
  ctx.restore();
  return lines.length * lineHeight;
}

function getInitials(name = '') {
  const cleaned = String(name || '')
    .replace(/^(dr\.?\s+|د\.?\s*|دكتور\s+|دكتورة\s+)/i, '')
    .trim();
  if (!cleaned) return 'DR';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

function drawSprocketRow(ctx, y, color, borderColor) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  for (let x = 44; x < DESIGN_PAGE_W - 44; x += 42) {
    roundRectPath(ctx, x, y, 20, 12, 3);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawPillGroup(
  ctx,
  items,
  startX,
  startY,
  maxWidth,
  {
    fillColor,
    borderColor = null,
    textColor,
    font = '700 14px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif',
    pillH = 32,
    gapX = 8,
    gapY = 8,
    maxRows = 3,
  },
) {
  let cursorX = startX;
  let cursorY = startY;
  let rowCount = 1;

  ctx.save();
  ctx.font = font;
  ctx.textBaseline = 'middle';

  for (const rawLabel of items) {
    const label = String(rawLabel || '').trim();
    if (!label) continue;
    const isAr = ARABIC_CHAR_REGEX.test(label);
    const textW = Math.min(maxWidth - 34, ctx.measureText(label).width);
    const pillW = Math.min(maxWidth, textW + 26);

    if (cursorX + pillW > startX + maxWidth) {
      if (rowCount >= maxRows) break;
      rowCount += 1;
      cursorX = startX;
      cursorY += pillH + gapY;
    }

    roundRectPath(ctx, cursorX, cursorY, pillW, pillH, pillH / 2);
    ctx.fillStyle = fillColor;
    ctx.fill();
    if (borderColor) {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    if (isAr && 'direction' in ctx) ctx.direction = 'rtl';
    ctx.fillText(label, cursorX + pillW / 2, cursorY + pillH / 2 + 1, pillW - 18);
    if ('direction' in ctx) ctx.direction = 'ltr';

    cursorX += pillW + gapX;
  }
  ctx.restore();

  return cursorY + pillH - startY;
}

function drawContactBadgeIcon(ctx, type, cx, cy, palette) {
  const badgeColors = {
    whatsapp: { bg: 'rgba(22, 163, 74, 0.14)', stroke: 'rgba(22, 163, 74, 0.40)', fg: '#16A34A' },
    phone: { bg: 'rgba(37, 99, 235, 0.14)', stroke: 'rgba(37, 99, 235, 0.40)', fg: palette.isDark ? '#60A5FA' : '#2563EB' },
    email: { bg: 'rgba(217, 119, 6, 0.14)', stroke: 'rgba(217, 119, 6, 0.40)', fg: palette.isDark ? '#FBBF24' : '#D97706' },
    location: { bg: palette.accentSoft, stroke: palette.border, fg: palette.accentText },
  };
  const colors = badgeColors[type] || badgeColors.location;

  ctx.save();
  ctx.fillStyle = colors.bg;
  ctx.strokeStyle = colors.stroke;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = colors.fg;
  ctx.fillStyle = colors.fg;
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (type === 'whatsapp' || type === 'phone') {
    ctx.font = '800 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(type === 'whatsapp' ? 'WA' : 'TEL', cx, cy + 1);
  } else if (type === 'email') {
    roundRectPath(ctx, cx - 8, cy - 6, 16, 12, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 4);
    ctx.lineTo(cx, cy + 1);
    ctx.lineTo(cx + 7, cy - 4);
    ctx.stroke();
  } else {
    ctx.font = '800 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LOC', cx, cy + 1);
  }
  ctx.restore();
}

/**
 * Renders Page 1 — Studio Executive Brochure Cover, Overlapping KPI Strip, 2-Column Editorial Dossier,
 * Visual Highlights Preview Strip, and Clickable PDF Link Annotations.
 */
async function renderCoverPage({
  portfolio,
  sourceCases,
  exportedCases = [],
  totalCasesCount,
  totalPages,
  slug,
  isArabic,
}) {
  const showcaseStyle = portfolio?.showcaseStyle || 'classic';
  const palette = getPdfThemePalette(showcaseStyle);
  const vis = portfolio?.visibility || {};
  const dentist = portfolio?.dentist || portfolio?.user || {};
  const doctorName = formatDoctorDisplayName(dentist?.name || 'Dentist', isArabic);
  const portfolioUrl = slug ? `https://dentstory.site/portfolio/${slug}` : 'https://dentstory.site';
  const displayUrlText = slug ? `dentstory.site/portfolio/${slug}` : 'dentstory.site';

  const pageAnnotations = [];
  const addDesignLink = (x, y, w, h, uri) => {
    if (!uri || typeof uri !== 'string') return;
    pageAnnotations.push({
      rect: designRectToPdfRect(x, y, w, h),
      uri,
    });
  };

  const highlightPool = Array.isArray(exportedCases) && exportedCases.length > 0
    ? exportedCases
    : Array.isArray(sourceCases)
      ? sourceCases
      : [];
  const highlightCases = highlightPool.slice(0, 4);
  const highlightUrls = highlightCases.map(
    (c) => collectCasePdfPhotos(c)[0] || c?.coverImage || c?.afterImage || c?.beforeImage || '',
  );

  const portraitUrl = dentist?.profilePhoto?.url || dentist?.profilePhoto || '';
  const [portraitImg, ...highlightImgs] = await Promise.all([
    loadPdfImageSafe(portraitUrl),
    ...highlightUrls.map((url) => loadPdfImageSafe(url)),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = PDF_PAGE_W;
  canvas.height = PDF_PAGE_H;
  const ctx = canvas.getContext('2d');
  ctx.scale(PDF_PAGE_W / DESIGN_PAGE_W, PDF_PAGE_H / DESIGN_PAGE_H);

  // 1. Page Background
  ctx.fillStyle = palette.pageBg;
  ctx.fillRect(0, 0, DESIGN_PAGE_W, DESIGN_PAGE_H);

  // 2. Full-Bleed Asymmetric Header Band (~32% of A4 height -> 446px logical)
  const heroBannerH = 446;
  const heroGrad = ctx.createLinearGradient(0, 0, DESIGN_PAGE_W, heroBannerH);
  heroGrad.addColorStop(0, palette.heroBgTop);
  heroGrad.addColorStop(1, palette.heroBgBottom);
  ctx.fillStyle = heroGrad;
  ctx.fillRect(0, 0, DESIGN_PAGE_W, heroBannerH);

  // Subtle architectural grid & theme signatures
  ctx.save();
  ctx.strokeStyle = palette.isDark ? 'rgba(255, 255, 255, 0.035)' : 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let gx = 48; gx < DESIGN_PAGE_W; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, heroBannerH);
    ctx.stroke();
  }
  for (let gy = 48; gy < heroBannerH; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(DESIGN_PAGE_W, gy);
    ctx.stroke();
  }
  ctx.restore();

  if (showcaseStyle === 'surgical-filmstrip') {
    drawSprocketRow(ctx, 14, '#1A1D24', 'rgba(255,255,255,0.18)');
    drawSprocketRow(ctx, heroBannerH - 26, '#1A1D24', 'rgba(255,255,255,0.18)');
  } else if (showcaseStyle === 'radiograph-split') {
    ctx.save();
    const glow = ctx.createRadialGradient(DESIGN_PAGE_W - 110, 120, 10, DESIGN_PAGE_W - 110, 120, 290);
    glow.addColorStop(0, 'rgba(234, 88, 12, 0.22)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(DESIGN_PAGE_W - 420, 0, 420, heroBannerH);
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(0, heroBannerH - 4, DESIGN_PAGE_W, 4);
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.arc(DESIGN_PAGE_W - 76, 86, 220, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(DESIGN_PAGE_W - 180, heroBannerH - 20, 130, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fill();
    ctx.restore();
  }

  // Top Header Brand & Interactive Portfolio Link Pill
  const topRowY = showcaseStyle === 'surgical-filmstrip' ? 48 : 38;
  drawDentStoryToothEmblem(ctx, 56, topRowY - 12, 24, palette.heroEyebrow, palette.heroPillBg);
  ctx.save();
  ctx.fillStyle = palette.heroEyebrow;
  ctx.font = '800 13px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('DENTSTORY · CLINICAL PORTFOLIO', 88, topRowY + 1);

  if (slug) {
    const pillLabel = `${displayUrlText} ↗`;
    ctx.font = '600 12.5px monospace';
    const urlW = Math.min(390, ctx.measureText(pillLabel).width + 28);
    const pillX = DESIGN_PAGE_W - 56 - urlW;
    const pillY = topRowY - 15;
    roundRectPath(ctx, pillX, pillY, urlW, 30, 15);
    ctx.fillStyle = palette.heroPillBg;
    ctx.fill();
    ctx.strokeStyle = palette.heroPillBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = palette.heroPillText;
    ctx.textAlign = 'center';
    ctx.fillText(pillLabel, pillX + urlW / 2, topRowY + 1, urlW - 16);
    addDesignLink(pillX, pillY, urlW, 30, portfolioUrl);
  }
  ctx.restore();

  // Framed Portrait (170x170px logical, double-ring accent + initials fallback)
  const portraitR = 85;
  const portraitCx = 148;
  const portraitCy = 228;

  ctx.save();
  ctx.beginPath();
  ctx.arc(portraitCx, portraitCy, portraitR + 12, 0, Math.PI * 2);
  ctx.strokeStyle = palette.heroPillBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(portraitCx, portraitCy, portraitR + 6, 0, Math.PI * 2);
  ctx.strokeStyle = palette.heroRing;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();

  drawCoverImageInCircle(
    ctx,
    portraitImg,
    portraitCx,
    portraitCy,
    portraitR,
    palette.isDark ? '#18181B' : 'rgba(255,255,255,0.18)',
  );
  if (!portraitImg) {
    ctx.save();
    ctx.fillStyle = palette.heroText;
    ctx.font = '800 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getInitials(dentist?.name), portraitCx, portraitCy + 2);
    ctx.restore();
  }

  // Hero Clinician Headline, Clinic & City Line, and Specialty Tags
  const heroTextX = 266;
  const heroTextW = DESIGN_PAGE_W - heroTextX - 56;
  const isDocAr = ARABIC_CHAR_REGEX.test(doctorName);

  let heroCursorY = 108;
  ctx.save();
  let nameFontSize = 40;
  ctx.font = `800 ${nameFontSize}px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif`;
  while (nameFontSize > 28 && ctx.measureText(doctorName).width > heroTextW) {
    nameFontSize -= 2;
    ctx.font = `800 ${nameFontSize}px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillStyle = palette.heroText;
  if (isDocAr && 'direction' in ctx) ctx.direction = 'rtl';
  ctx.textAlign = isDocAr ? 'right' : 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    doctorName,
    isDocAr ? heroTextX + heroTextW : heroTextX,
    heroCursorY,
    heroTextW,
  );
  ctx.restore();
  heroCursorY += nameFontSize + 14;

  const clinicPartsHero = [];
  if (vis.clinicInfo !== false && portfolio?.clinicName?.trim()) {
    clinicPartsHero.push(portfolio.clinicName.trim());
  }
  const cityHint = portfolio?.clinicCity?.trim()
    || (vis.locationCard !== false && portfolio?.clinicAddress?.trim()
      ? portfolio.clinicAddress.split(',')[0].trim()
      : '');
  if (
    vis.clinicInfo !== false
    && cityHint
    && !clinicPartsHero.some((part) => part.toLowerCase().includes(cityHint.toLowerCase()))
  ) {
    clinicPartsHero.push(cityHint);
  }
  const clinicHeroLine = clinicPartsHero.join(' · ');

  if (clinicHeroLine) {
    ctx.save();
    ctx.fillStyle = palette.heroSubText;
    ctx.font = '600 18px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
    heroCursorY += drawAlignedWrappedBlock(
      ctx,
      clinicHeroLine,
      heroTextX,
      heroCursorY,
      heroTextW,
      25,
      1,
    );
    ctx.restore();
    heroCursorY += 14;
  } else {
    heroCursorY += 8;
  }

  const rawServices = Array.isArray(portfolio?.services)
    ? portfolio.services.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  const { categories: scopeCategories } = aggregateClinicalScope(
    sourceCases,
    vis.specialties !== false ? rawServices : [],
  );

  if (vis.specialties !== false && rawServices.length > 0 && heroCursorY < heroBannerH - 68) {
    drawPillGroup(ctx, rawServices.slice(0, 8), heroTextX, heroCursorY, heroTextW, {
      fillColor: palette.heroPillBg,
      borderColor: palette.heroPillBorder,
      textColor: palette.heroPillText,
      font: '700 13px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif',
      pillH: 30,
      gapX: 8,
      gapY: 8,
      maxRows: 2,
    });
  }

  // 3. Floating 3-Column Executive KPI Metrics Strip (overlapping header bottom edge)
  const kpiX = 56;
  const kpiW = DESIGN_PAGE_W - 112; // 880
  const kpiY = heroBannerH - 38; // 408
  const kpiH = 104;

  ctx.save();
  ctx.shadowColor = palette.isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;
  roundRectPath(ctx, kpiX, kpiY, kpiW, kpiH, 16);
  ctx.fillStyle = palette.surfaceBg;
  ctx.fill();
  ctx.restore();

  roundRectPath(ctx, kpiX, kpiY, kpiW, kpiH, 16);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Top accent bar clipped cleanly inside KPI card radius
  ctx.save();
  roundRectPath(ctx, kpiX, kpiY, kpiW, kpiH, 16);
  ctx.clip();
  ctx.fillStyle = palette.accent;
  ctx.fillRect(kpiX, kpiY, kpiW, 4);
  ctx.restore();

  const kpiCols = [
    {
      value: vis.casesCount !== false
        ? `${totalCasesCount || 0}+`
        : (isArabic ? 'حالات موثقة' : 'CURATED'),
      label: vis.casesCount !== false
        ? (isArabic ? 'حالات سريرية موثقة' : 'Documented Clinical Cases')
        : (isArabic ? 'أرشيف الحالات السريرية' : 'Clinical Case Archive'),
    },
    {
      value: vis.yearsOfExperience !== false && Number(portfolio?.yearsOfExperience) > 0
        ? `${portfolio.yearsOfExperience}+ ${isArabic ? 'سنة' : 'Years'}`
        : (isArabic ? 'ملف معتمد' : 'VERIFIED'),
      label: vis.yearsOfExperience !== false && Number(portfolio?.yearsOfExperience) > 0
        ? (isArabic ? 'خبرة سريرية متخصصة' : 'Clinical Experience')
        : (isArabic ? 'ملف سريري موثق' : 'Clinician Dossier'),
    },
    {
      value: isArabic ? 'موثق 100%' : '100% Verified',
      label: scopeCategories.length > 0
        ? (isArabic
            ? `أرشيف تفاعلي · ${scopeCategories.length} تخصصات`
            : `Interactive Archive · ${scopeCategories.length} Specialties`)
        : (isArabic ? 'أرشيف الحالات التفاعلي' : 'Interactive Case Archive'),
    },
  ];

  const colW = kpiW / 3;
  kpiCols.forEach((col, idx) => {
    const cx = kpiX + idx * colW;
    if (idx > 0) {
      ctx.save();
      ctx.fillStyle = palette.border;
      ctx.fillRect(cx, kpiY + 20, 1, kpiH - 40);
      ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = palette.accentText;
    ctx.font = '800 26px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(col.value, cx + colW / 2, kpiY + 22, colW - 28);

    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 12.5px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(col.label, cx + colW / 2, kpiY + 60, colW - 28);
    ctx.restore();
  });

  // 4. Balanced 2-Column Editorial Middle Section (y: 536..962 -> height 426px)
  const midY = kpiY + kpiH + 24; // 536
  const midH = 426;
  const leftX = 56;
  const leftW = 508; // ~57.7%
  const colGap = 24;
  const rightX = leftX + leftW + colGap; // 588
  const rightW = DESIGN_PAGE_W - 56 - rightX; // 348 (~39.5%)

  // ── Left Column: Professional Profile / Bio + Clinical Scope Chips
  roundRectPath(ctx, leftX, midY, leftW, midH, 18);
  ctx.fillStyle = palette.surfaceBg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const bioText = vis.bio !== false && portfolio?.bio?.trim() ? portfolio.bio.trim() : '';
  const displayBio =
    bioText ||
    (isArabic
      ? 'ملف سريري موثق يعرض الحالات العلاجية وخطط العلاج السريري بالتصوير التوثيقي قبل وبعد.'
      : 'Verified clinical dossier showcasing documented patient care, diagnostic workflows, and visual before-and-after outcomes.');

  ctx.save();
  ctx.fillStyle = palette.accentText;
  ctx.font = '800 12.5px "IBM Plex Sans Arabic", sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = isArabic ? 'right' : 'left';
  if (isArabic && 'direction' in ctx) ctx.direction = 'rtl';
  ctx.fillText(
    isArabic ? 'الملف المهني والنطاق السريري' : 'PROFESSIONAL PROFILE & SCOPE',
    isArabic ? leftX + leftW - 26 : leftX + 26,
    midY + 24,
  );
  if ('direction' in ctx) ctx.direction = 'ltr';

  // Bio block with vertical accent bar
  const bioTopY = midY + 58;
  const bioInnerX = isArabic ? leftX + 26 : leftX + 42;
  const bioInnerW = leftW - 68;
  ctx.fillStyle = bioText ? palette.textSecondary : palette.textMuted;
  ctx.font = '500 16px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
  const renderedBioH = drawAlignedWrappedBlock(ctx, displayBio, bioInnerX, bioTopY, bioInnerW, 26, 6);
  const accentRuleH = Math.max(54, renderedBioH);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(
    isArabic ? leftX + leftW - 30 : leftX + 26,
    bioTopY + 2,
    4,
    accentRuleH - 4,
  );

  // Horizontal divider before Clinical Scope pills
  const scopeHeaderY = Math.max(bioTopY + accentRuleH + 18, midY + 236);
  ctx.fillStyle = palette.border;
  ctx.fillRect(leftX + 26, scopeHeaderY, leftW - 52, 1);

  ctx.fillStyle = palette.textMuted;
  ctx.font = '800 11.5px "IBM Plex Sans Arabic", sans-serif';
  ctx.textAlign = isArabic ? 'right' : 'left';
  if (isArabic && 'direction' in ctx) ctx.direction = 'rtl';
  ctx.fillText(
    isArabic ? 'التخصصات السريرية' : 'CLINICAL DISCIPLINES',
    isArabic ? leftX + leftW - 26 : leftX + 26,
    scopeHeaderY + 14,
  );
  if ('direction' in ctx) ctx.direction = 'ltr';
  ctx.restore();

  const pillsStartY = scopeHeaderY + 38;
  if (scopeCategories.length > 0) {
    const scopePills = scopeCategories.slice(0, 7).map((c) =>
      c.count > 0 && vis.casesCount !== false ? `${c.label} (${c.count})` : c.label,
    );
    drawPillGroup(ctx, scopePills, leftX + 26, pillsStartY, leftW - 52, {
      fillColor: palette.accentSoft,
      borderColor: palette.border,
      textColor: palette.accentText,
      font: '700 12.5px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif',
      pillH: 30,
      gapX: 8,
      gapY: 8,
      maxRows: 3,
    });
  } else {
    ctx.save();
    ctx.fillStyle = palette.textMuted;
    ctx.font = '500 14.5px "IBM Plex Sans Arabic", sans-serif';
    drawAlignedWrappedBlock(
      ctx,
      isArabic
        ? 'جميع الحالات الموثقة مرتبة حسب المراحل السريرية في الصفحات التالية.'
        : 'All documented treatment cases are organized chronologically across the following lookbook pages.',
      leftX + 26,
      pillsStartY,
      leftW - 52,
      22,
      3,
    );
    ctx.restore();
  }

  // ── Right Column: Consultation & Direct Contact Card (with clickable URI links)
  roundRectPath(ctx, rightX, midY, rightW, midH, 18);
  ctx.fillStyle = palette.surfaceBg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = palette.accentText;
  ctx.font = '800 12.5px "IBM Plex Sans Arabic", sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = isArabic ? 'right' : 'left';
  if (isArabic && 'direction' in ctx) ctx.direction = 'rtl';
  ctx.fillText(
    isArabic ? 'التواصل وحجز الاستشارة' : 'CONSULTATION & CONTACT',
    isArabic ? rightX + rightW - 22 : rightX + 22,
    midY + 24,
  );
  if ('direction' in ctx) ctx.direction = 'ltr';
  ctx.restore();

  const contactEntries = [];
  const waNum = portfolio?.whatsappPhone || portfolio?.contactPhone;
  if (vis.whatsapp !== false && waNum) {
    const waDigits = formatWhatsAppNumber(waNum);
    contactEntries.push({
      type: 'whatsapp',
      label: isArabic ? 'واتساب' : 'WhatsApp',
      value: String(waNum).trim(),
      uri: waDigits.length >= 7 ? `https://wa.me/${waDigits}` : '',
    });
  }
  if (vis.phone !== false && portfolio?.contactPhone) {
    const rawPhone = String(portfolio.contactPhone).trim();
    contactEntries.push({
      type: 'phone',
      label: isArabic ? 'هاتف العيادة' : 'Direct Phone',
      value: rawPhone,
      uri: normalizeTelUri(rawPhone),
    });
  }
  if (vis.email !== false && portfolio?.contactEmail) {
    const emailStr = String(portfolio.contactEmail).trim();
    contactEntries.push({
      type: 'email',
      label: isArabic ? 'البريد الإلكتروني' : 'Email',
      value: emailStr,
      uri: emailStr.includes('@') ? `mailto:${emailStr}` : '',
    });
  }
  const clinicLocParts = [];
  if (vis.clinicInfo !== false && portfolio?.clinicName?.trim()) {
    clinicLocParts.push(portfolio.clinicName.trim());
  }
  if (vis.locationCard !== false && portfolio?.clinicAddress?.trim()) {
    clinicLocParts.push(portfolio.clinicAddress.trim());
  }
  if (clinicLocParts.length > 0) {
    contactEntries.push({
      type: 'location',
      label: isArabic ? 'العيادة والعنوان' : 'Clinic Location',
      value: clinicLocParts.join(' · '),
      uri: '',
    });
  }

  const ctaBtnH = 42;
  const ctaBtnY = midY + midH - ctaBtnH - 22;
  const contactListTop = midY + 58;
  const contactListAvailH = ctaBtnY - contactListTop - 12;

  if (contactEntries.length > 0) {
    const rowStep = Math.min(72, Math.floor(contactListAvailH / contactEntries.length));
    contactEntries.forEach((entry, idx) => {
      const ry = contactListTop + idx * rowStep;
      drawContactBadgeIcon(ctx, entry.type, rightX + 39, ry + 22, palette);

      ctx.save();
      ctx.fillStyle = palette.textMuted;
      ctx.font = '700 10.5px "IBM Plex Sans Arabic", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(entry.label.toUpperCase(), rightX + 66, ry + 5, rightW - 104);

      if (entry.uri) {
        ctx.fillStyle = palette.accentText;
        ctx.font = '700 12px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('↗', rightX + rightW - 22, ry + 5);
        addDesignLink(rightX + 14, ry, rightW - 28, Math.max(46, rowStep - 6), entry.uri);
      }

      ctx.fillStyle = palette.textPrimary;
      ctx.font = '600 14px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
      drawAlignedWrappedBlock(ctx, entry.value, rightX + 66, ry + 22, rightW - 88, 18, 2);

      if (idx < contactEntries.length - 1) {
        ctx.fillStyle = palette.border;
        ctx.fillRect(rightX + 22, ry + rowStep - 6, rightW - 44, 1);
      }
      ctx.restore();
    });
  } else {
    ctx.save();
    ctx.fillStyle = palette.textMuted;
    ctx.font = '500 14.5px "IBM Plex Sans Arabic", sans-serif';
    drawAlignedWrappedBlock(
      ctx,
      isArabic
        ? 'تصفح الملف الرقمي التفاعلي عبر الرابط أدناه لاستعراض الحالات وحجز موعد.'
        : 'Open the interactive DentStory portfolio below to inspect full-resolution sliders and book directly.',
      rightX + 22,
      contactListTop + 12,
      rightW - 44,
      23,
      5,
    );
    ctx.restore();
  }

  // Interactive Digital Archive CTA button inside Contact Card
  const ctaX = rightX + 22;
  const ctaW = rightW - 44;
  roundRectPath(ctx, ctaX, ctaBtnY, ctaW, ctaBtnH, 10);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  ctx.save();
  ctx.fillStyle = palette.pillText;
  ctx.font = '700 13px "IBM Plex Sans Arabic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    slug
      ? (isArabic ? 'فتح البورتفوليو التفاعلي ↗' : 'Open Interactive Portfolio ↗')
      : 'dentstory.site ↗',
    ctaX + ctaW / 2,
    ctaBtnY + ctaBtnH / 2 + 1,
    ctaW - 24,
  );
  ctx.restore();
  addDesignLink(ctaX, ctaBtnY, ctaW, ctaBtnH, portfolioUrl);

  // 5. Featured Clinical Cases Visual Preview Strip (~22% height, y: 984..1324)
  const stripHeaderY = midY + midH + 24; // 986
  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.fillRect(56, stripHeaderY + 3, 10, 10);

  ctx.fillStyle = palette.accentText;
  ctx.font = '800 12.5px "IBM Plex Sans Arabic", sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(
    isArabic ? 'مختارات من الحالات السريرية' : 'SELECTED CLINICAL HIGHLIGHTS',
    74,
    stripHeaderY + 1,
  );

  if (slug) {
    const viewAllText = isArabic ? 'عرض الأرشيف الكامل ↗' : 'Explore Full Archive ↗';
    ctx.fillStyle = palette.textMuted;
    ctx.font = '700 12px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(viewAllText, DESIGN_PAGE_W - 56, stripHeaderY + 1);
    const viewW = Math.min(220, ctx.measureText(viewAllText).width + 12);
    addDesignLink(DESIGN_PAGE_W - 56 - viewW, stripHeaderY - 4, viewW, 24, portfolioUrl);
  }
  ctx.restore();

  const stripTopY = stripHeaderY + 28; // 1014
  const stripBottomLimit = DESIGN_PAGE_H - FOOTER_SAFE_HEIGHT - 22; // 1325
  const stripCardH = stripBottomLimit - stripTopY; // 311px

  if (highlightCases.length > 0) {
    const gap = 16;
    const count = highlightCases.length;
    const singleFeaturedWide = count === 1;
    const cardW = singleFeaturedWide
      ? 520
      : (kpiW - (count - 1) * gap) / count;

    highlightCases.forEach((caseItem, idx) => {
      const cardX = 56 + idx * (cardW + gap);
      const img = highlightImgs[idx] || null;
      const catInfo = getCasePosterCategoryDisplay(caseItem, isArabic);
      const caseTitle = String(caseItem?.title || '').trim()
        || (isArabic ? `حالة سريرية #${idx + 1}` : `Clinical Case #${idx + 1}`);

      roundRectPath(ctx, cardX, stripTopY, cardW, stripCardH, 14);
      ctx.fillStyle = palette.surfaceBg;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      drawCoverImageRect(
        ctx,
        img,
        cardX,
        stripTopY,
        cardW,
        stripCardH,
        14,
        palette.isDark ? '#18181B' : '#E2E8F0',
        isArabic ? 'صورة سريرية' : 'Clinical Photo',
      );

      // Gradient caption scrim over lower half of preview card
      ctx.save();
      roundRectPath(ctx, cardX, stripTopY, cardW, stripCardH, 14);
      ctx.clip();
      const scrimGrad = ctx.createLinearGradient(0, stripTopY + stripCardH * 0.42, 0, stripTopY + stripCardH);
      scrimGrad.addColorStop(0, 'rgba(9, 9, 11, 0)');
      scrimGrad.addColorStop(0.55, 'rgba(9, 9, 11, 0.58)');
      scrimGrad.addColorStop(1, 'rgba(9, 9, 11, 0.92)');
      ctx.fillStyle = scrimGrad;
      ctx.fillRect(cardX, stripTopY, cardW, stripCardH);

      // Category pill top-left
      const catTag = catInfo.shortLabel || 'CLINICAL';
      ctx.font = '800 10.5px "IBM Plex Sans Arabic", sans-serif';
      const tagW = Math.min(cardW - 24, ctx.measureText(catTag).width + 18);
      roundRectPath(ctx, cardX + 12, stripTopY + 12, tagW, 22, 11);
      ctx.fillStyle = palette.accent;
      ctx.fill();
      ctx.fillStyle = palette.pillText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(catTag, cardX + 12 + tagW / 2, stripTopY + 23.5, tagW - 10);

      // Case index label + Title overlay at bottom
      ctx.fillStyle = 'rgba(226, 232, 240, 0.86)';
      ctx.font = '700 10.5px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`CASE 0${idx + 1}`, cardX + 14, stripTopY + stripCardH - 64);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 14.5px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
      drawAlignedWrappedBlock(
        ctx,
        caseTitle,
        cardX + 14,
        stripTopY + stripCardH - 46,
        cardW - 28,
        18,
        2,
      );
      ctx.restore();
    });

    if (singleFeaturedWide) {
      const infoX = 56 + 520 + gap;
      const infoW = kpiW - 520 - gap;
      roundRectPath(ctx, infoX, stripTopY, infoW, stripCardH, 14);
      ctx.fillStyle = palette.elevatedBg;
      ctx.fill();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.save();
      ctx.fillStyle = palette.accentText;
      ctx.font = '800 12px sans-serif';
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(
        isArabic ? 'التوثيق البصري' : 'CLINICAL LOOKBOOK PREVIEW',
        infoX + 24,
        stripTopY + 32,
      );
      ctx.fillStyle = palette.textPrimary;
      ctx.font = '700 20px "IBM Plex Sans Arabic", sans-serif';
      drawAlignedWrappedBlock(
        ctx,
        isArabic
          ? 'استعرض خطوات العلاج الكاملة والصور قبل وبعد في الصفحات التالية.'
          : 'Turn the page to inspect step-by-step clinical workflows and documented outcomes.',
        infoX + 24,
        stripTopY + 68,
        infoW - 48,
        28,
        4,
      );
      ctx.restore();
    }
  } else {
    roundRectPath(ctx, 56, stripTopY, kpiW, stripCardH, 16);
    ctx.fillStyle = palette.elevatedBg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.save();
    ctx.fillStyle = palette.accentText;
    ctx.font = '800 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isArabic
        ? 'استعرض الحالات السريرية الموثقة في الصفحة التفاعلية عبر الرابط أعلاه'
        : 'INTERACTIVE CLINICAL ARCHIVE · VISIT THE LIVE PORTFOLIO LINK ABOVE FOR CASE UPDATES',
      DESIGN_PAGE_W / 2,
      stripTopY + stripCardH / 2,
      kpiW - 64,
    );
    ctx.restore();
  }

  // 6. Clean 56px Bottom Padded Footer
  const footerLineY = DESIGN_PAGE_H - FOOTER_SAFE_HEIGHT;
  ctx.save();
  ctx.fillStyle = palette.border;
  ctx.fillRect(56, footerLineY, DESIGN_PAGE_W - 112, 1.5);

  ctx.fillStyle = palette.textMuted;
  ctx.font = '600 13px "IBM Plex Sans Arabic", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(
    `${doctorName} · ${isArabic ? 'البورتفوليو السريري الرسمي' : 'Official Clinical Portfolio'}`,
    56,
    DESIGN_PAGE_H - FOOTER_SAFE_HEIGHT / 2,
  );
  ctx.textAlign = 'right';
  ctx.fillText(`Page 1 of ${totalPages}`, DESIGN_PAGE_W - 56, DESIGN_PAGE_H - FOOTER_SAFE_HEIGHT / 2);
  ctx.restore();

  const dataUrl = canvas.toDataURL('image/jpeg', PDF_JPEG_QUALITY);
  canvas.width = 0;
  canvas.height = 0;
  return {
    jpegBytes: dataUrlToUint8Array(dataUrl),
    annotations: pageAnnotations,
  };
}

function getCaseThumbLabelsForPdf(caseData, effectiveStyle, casePhotos = []) {
  const photoCount = Math.max(1, casePhotos.length);
  let defaults;
  if (effectiveStyle === 'surgical-filmstrip') {
    defaults = resolveFilmstripArtboard(caseData).labels;
  } else if (effectiveStyle === 'radiograph-split') {
    defaults = resolveArtboardStepLabels(caseData, 'radiograph-split');
  } else if (photoCount === 2) {
    defaults = ['Before', 'After'];
  } else if (photoCount === 3) {
    defaults = ['Before', 'Progress', 'After'];
  } else {
    defaults = ['Before', 'Stage 02', 'Stage 03', 'After'];
  }

  return Array.from({ length: photoCount }, (_, idx) => {
    const custom = getPhotoCaption(caseData, casePhotos[idx], idx);
    return custom || defaults[idx] || `Stage 0${idx + 1}`;
  });
}

/**
 * Renders Pages 2..N — Clinical Cases Lookbook (2 cases per A4 page, up to 4 photos each).
 */
async function renderCasesPage({
  pageCases,
  pageNumber,
  totalPages,
  startCaseIndex,
  exportedCount,
  totalCasesCount,
  isLastPage,
  portfolio,
  slug,
  isArabic,
}) {
  const showcaseStyle = portfolio?.showcaseStyle || 'classic';
  const palette = getPdfThemePalette(showcaseStyle);
  const vis = portfolio?.visibility || {};
  const dentist = portfolio?.dentist || portfolio?.user || {};
  const dentistRawName = dentist?.name || 'Dentist';
  const doctorName = formatDoctorDisplayName(dentistRawName, isArabic);
  const clinicLabel = vis.clinicInfo !== false ? portfolio?.clinicName || '' : '';

  const canvas = document.createElement('canvas');
  canvas.width = PDF_PAGE_W;
  canvas.height = PDF_PAGE_H;
  const ctx = canvas.getContext('2d');
  ctx.scale(PDF_PAGE_W / DESIGN_PAGE_W, PDF_PAGE_H / DESIGN_PAGE_H);

  ctx.fillStyle = palette.pageBg;
  ctx.fillRect(0, 0, DESIGN_PAGE_W, DESIGN_PAGE_H);

  // Page Header (single clean header — no duplicate page counter)
  ctx.save();
  ctx.fillStyle = palette.accentText;
  ctx.font = '800 13px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`CLINICAL CASES LOOKBOOK · ${doctorName.toUpperCase()}`, 56, 42);

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.textMuted;
  ctx.font = '700 12px sans-serif';
  ctx.fillText(
    isArabic ? 'أرشيف الحالات السريرية' : 'VERIFIED CASE ARCHIVE',
    DESIGN_PAGE_W - 56,
    42,
  );

  ctx.fillStyle = palette.border;
  ctx.fillRect(56, 68, DESIGN_PAGE_W - 112, 1.5);
  ctx.restore();

  // Up to 2 Case Cards per A4 Page
  const cardX = 56;
  const cardW = DESIGN_PAGE_W - 112; // 880 logical
  const cardH = 582;
  const rowGap = 28;

  for (let i = 0; i < pageCases.length; i++) {
    const caseData = pageCases[i];
    const rowY = 92 + i * (cardH + rowGap);
    const effectiveStyle =
      caseData.cardStyle && caseData.cardStyle !== 'inherit'
        ? caseData.cardStyle
        : showcaseStyle;

    // Card background
    roundRectPath(ctx, cardX, rowY, cardW, cardH, 20);
    ctx.fillStyle = palette.surfaceBg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Collect up to 4 deduplicated clinical photos & load thumbnails via CDN optimizer
    const casePhotos = collectCasePdfPhotos(caseData);
    const thumbImages = casePhotos.length >= 2
      ? await Promise.all(casePhotos.map(loadPdfImageSafe))
      : [];

    // Left Side: 4:5 Editorial Case Artboard (396 x 495)
    const artX = cardX + 26;
    const artY = rowY + 43;
    const artW = 396;
    const artH = 495;

    let artCanvas = null;
    try {
      artCanvas = await renderCaseArtboardToCanvas({
        caseData,
        dentistName: dentistRawName,
        clinicName: clinicLabel,
        style: effectiveStyle,
        isArabic,
        transformImageUrl: optimizeCloudinaryPdfImageUrl,
      });

      ctx.save();
      roundRectPath(ctx, artX, artY, artW, artH, 12);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(artCanvas, artX, artY, artW, artH);
      ctx.restore();

      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      roundRectPath(ctx, artX, artY, artW, artH, 12);
      ctx.stroke();
    } finally {
      if (artCanvas) {
        artCanvas.width = 0;
        artCanvas.height = 0;
        artCanvas = null;
      }
    }

    // Right Side: Metadata + Clinical Media Strip (eliminating empty white space)
    const metaX = artX + artW + 30;
    const metaW = cardX + cardW - metaX - 26; // 402
    const cardInnerBottom = rowY + cardH - 44;
    let metaY = rowY + 43;

    // Case Number + Dynamic Category Specialty Badge + Optional Featured Tag
    const specialtyLabel = getCasePosterCategoryDisplay(caseData).categorySubtitle;
    const badges = [`CASE ${String(startCaseIndex + i + 1).padStart(2, '0')}`, specialtyLabel];
    if (caseData.isFeatured) badges.push('Featured');

    metaY += drawPillGroup(ctx, badges, metaX, metaY, metaW, {
      fillColor: palette.accentSoft,
      borderColor: palette.border,
      textColor: palette.accentText,
      pillH: 30,
      maxRows: 1,
    });
    metaY += 16;

    // Case Title (up to 3 lines, clean "..." only if overflowed)
    const titleStr = caseData.title || 'Clinical Case Study';
    ctx.save();
    ctx.fillStyle = palette.textPrimary;
    ctx.font = '800 26px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
    metaY += drawAlignedWrappedBlock(ctx, titleStr, metaX, metaY, metaW, 33, 3);
    ctx.restore();
    metaY += 12;

    // Reserve bottom slot for up to 4 clinical photo thumbnails when >= 2 photos exist
    const hasMediaStrip = casePhotos.length >= 2;
    const mediaStripBlockH = hasMediaStrip ? 186 : 0;
    const summaryMaxY = cardInnerBottom - mediaStripBlockH - (hasMediaStrip ? 16 : 0);

    // Clinical Description
    const summary = caseData.description?.trim();
    if (summary && summaryMaxY - metaY >= 48) {
      const availSummaryH = summaryMaxY - metaY;
      const lineH = 24;
      const maxLines = Math.max(2, Math.min(hasMediaStrip ? 4 : 7, Math.floor(availSummaryH / lineH)));
      ctx.save();
      ctx.fillStyle = palette.textSecondary;
      ctx.font = '500 15px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
      metaY += drawAlignedWrappedBlock(ctx, summary, metaX, metaY, metaW, lineH, maxLines);
      ctx.restore();
      metaY += 14;
    } else if (!hasMediaStrip) {
      // Single-photo / no-photo case: show stage pill summary cleanly only if custom caption exists or clinical default
      const singleLabels = getCaseThumbLabelsForPdf(
        caseData,
        effectiveStyle,
        casePhotos.length > 0 ? casePhotos : [null],
      );
      if (singleLabels.length > 0 && summaryMaxY - metaY >= 48) {
        ctx.save();
        ctx.fillStyle = palette.textMuted;
        ctx.font = '700 11px sans-serif';
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillText('CLINICAL DOCUMENTATION', metaX, metaY);
        ctx.restore();
        metaY += 20;
        drawPillGroup(ctx, singleLabels, metaX, metaY, metaW, {
          fillColor: palette.accentSoft,
          borderColor: palette.border,
          textColor: palette.accentText,
          pillH: 30,
          maxRows: 2,
        });
      }
    }

    // Clinical Media Strip (2, 3, or 4 side-by-side framed stage thumbnails)
    if (hasMediaStrip) {
      const stripTopY = cardInnerBottom - mediaStripBlockH;
      const count = casePhotos.length;
      const stageLabels = getCaseThumbLabelsForPdf(caseData, effectiveStyle, casePhotos);

      ctx.save();
      ctx.fillStyle = palette.border;
      ctx.fillRect(metaX, stripTopY, metaW, 1);

      ctx.fillStyle = palette.accentText;
      ctx.font = '800 11px sans-serif';
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(
        `CLINICAL DOCUMENTATION (${count} PHOTOS)`,
        metaX,
        stripTopY + 12,
      );
      ctx.restore();

      const thumbGap = 10;
      const thumbY = stripTopY + 34;
      const thumbW = (metaW - thumbGap * (count - 1)) / count;
      const thumbH = count === 2 ? 118 : 114;

      for (let tIdx = 0; tIdx < count; tIdx++) {
        const tx = metaX + tIdx * (thumbW + thumbGap);
        drawCoverImageRect(
          ctx,
          thumbImages[tIdx],
          tx,
          thumbY,
          thumbW,
          thumbH,
          8,
          palette.isDark ? '#18181B' : '#F1F5F9',
          `0${tIdx + 1}`,
        );

        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 1.25;
        roundRectPath(ctx, tx, thumbY, thumbW, thumbH, 8);
        ctx.stroke();

        // Compact numbered index pill (01..04) inside top-left corner of thumbnail
        ctx.save();
        roundRectPath(ctx, tx + 6, thumbY + 6, 26, 18, 4);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`0${tIdx + 1}`, tx + 19, thumbY + 15);

        // Stage caption right beneath thumbnail
        const cap = stageLabels[tIdx] || `0${tIdx + 1}`;
        ctx.fillStyle = palette.textMuted;
        ctx.font = '700 11px "IBM Plex Sans Arabic", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        if (ARABIC_CHAR_REGEX.test(cap) && 'direction' in ctx) ctx.direction = 'rtl';
        ctx.fillText(cap, tx + thumbW / 2, thumbY + thumbH + 7, thumbW - 4);
        ctx.restore();
      }
    }

    // Card Footer: Doctor Verification Line (replaces technical template label)
    ctx.save();
    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 12px "IBM Plex Sans Arabic", sans-serif';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    if (isDocArOrFallback(doctorName) && 'direction' in ctx) ctx.direction = 'rtl';
    ctx.fillText(
      isArabic
        ? `${doctorName} · حالة سريرية موثقة`
        : `${doctorName} · Verified Clinical Case`,
      metaX,
      rowY + cardH - 18,
      metaW,
    );
    ctx.restore();
  }

  const pageAnnotations = [];
  const portfolioUrl = slug ? `https://dentstory.site/portfolio/${slug}` : '';

  // Archive truncation callout above footer on final page when totalCasesCount > exportedCount
  if (isLastPage && totalCasesCount > exportedCount) {
    ctx.save();
    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const calloutText = `Showing ${exportedCount} highlighted cases of ${totalCasesCount} documented cases · Full archive at dentstory.site/portfolio/${slug || ''}`;
    ctx.fillText(
      calloutText,
      DESIGN_PAGE_W / 2,
      DESIGN_PAGE_H - FOOTER_SAFE_HEIGHT - 16,
      DESIGN_PAGE_W - 112,
    );
    if (portfolioUrl) {
      pageAnnotations.push({
        rect: designRectToPdfRect(110, DESIGN_PAGE_H - FOOTER_SAFE_HEIGHT - 28, DESIGN_PAGE_W - 220, 24),
        uri: portfolioUrl,
      });
    }
    ctx.restore();
  }

  // Clean Unified Page Footer (56px safe area, clickable live URL + counter bottom-right)
  const footerLineY = DESIGN_PAGE_H - FOOTER_SAFE_HEIGHT;
  ctx.save();
  ctx.fillStyle = palette.border;
  ctx.fillRect(56, footerLineY, DESIGN_PAGE_W - 112, 1.5);

  ctx.fillStyle = palette.textMuted;
  ctx.font = '600 13px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const footerLabel = slug ? `dentstory.site/portfolio/${slug}` : doctorName;
  ctx.fillText(
    footerLabel,
    56,
    DESIGN_PAGE_H - FOOTER_SAFE_HEIGHT / 2,
  );
  if (portfolioUrl) {
    const urlWidth = Math.min(420, Math.max(180, ctx.measureText(footerLabel).width + 12));
    pageAnnotations.push({
      rect: designRectToPdfRect(52, footerLineY + 6, urlWidth, FOOTER_SAFE_HEIGHT - 12),
      uri: portfolioUrl,
    });
  }
  ctx.textAlign = 'right';
  ctx.fillText(
    `Page ${pageNumber} of ${totalPages}`,
    DESIGN_PAGE_W - 56,
    DESIGN_PAGE_H - FOOTER_SAFE_HEIGHT / 2,
  );
  ctx.restore();

  const dataUrl = canvas.toDataURL('image/jpeg', PDF_JPEG_QUALITY);
  canvas.width = 0;
  canvas.height = 0;
  return {
    jpegBytes: dataUrlToUint8Array(dataUrl),
    annotations: pageAnnotations,
  };
}

function isDocArOrFallback(name) {
  return ARABIC_CHAR_REGEX.test(name || '');
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = (dataUrl || '').split(',')[1] || '';
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

/**
 * Pure-JS PDF 1.4 binary assembler taking sequential JPEG page buffers
 * (plus optional clickable URI `/Annots` entries per page) and emitting
 * a standards-compliant `application/pdf` Blob with exact xref offsets.
 */
export function buildPdfBlobFromJpegs(
  pages = [],
  pageWidthPt = PDF_PT_W,
  pageHeightPt = PDF_PT_H,
) {
  const encoder = new TextEncoder();
  const chunks = [];
  let byteOffset = 0;
  const offsets = [0];

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    byteOffset += bytes.length;
  };
  const pushAscii = (str) => pushBytes(encoder.encode(str));

  // PDF 1.4 Header + binary marker
  pushBytes(
    new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
      0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
    ]),
  );

  const pageCount = pages.length;
  const kidsRefs = [];
  for (let i = 0; i < pageCount; i++) {
    kidsRefs.push(`${5 + i * 3} 0 R`);
  }

  let nextAnnotObjId = 2 + pageCount * 3 + 1;
  const pageAnnotEntries = [];
  const allAnnots = [];
  for (let i = 0; i < pageCount; i++) {
    const rawAnnots = Array.isArray(pages[i]?.annotations) ? pages[i].annotations : [];
    const entries = [];
    for (const annot of rawAnnots) {
      if (
        !annot
        || !Array.isArray(annot.rect)
        || annot.rect.length !== 4
        || typeof annot.uri !== 'string'
        || !annot.uri.trim()
      ) {
        continue;
      }
      const entry = {
        id: nextAnnotObjId++,
        rect: annot.rect.map((n) => Number(n) || 0),
        uri: annot.uri.trim(),
      };
      entries.push(entry);
      allAnnots.push(entry);
    }
    pageAnnotEntries.push(entries);
  }

  // Object 1: Catalog
  offsets[1] = byteOffset;
  pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Object 2: Pages
  offsets[2] = byteOffset;
  pushAscii(`2 0 obj\n<< /Type /Pages /Kids [${kidsRefs.join(' ')}] /Count ${pageCount} >>\nendobj\n`);

  // Objects per page: Image XObject, Content Stream, Page Dictionary
  for (let i = 0; i < pageCount; i++) {
    const page = pages[i];
    const imgObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const pageObjId = 5 + i * 3;
    const jpegBytes = page.jpegBytes;
    const wPx = page.widthPx || PDF_PAGE_W;
    const hPx = page.heightPx || PDF_PAGE_H;
    const annotsForPage = pageAnnotEntries[i];
    const annotsField = annotsForPage.length > 0
      ? `/Annots [${annotsForPage.map((a) => `${a.id} 0 R`).join(' ')}] `
      : '';

    // Image XObject
    offsets[imgObjId] = byteOffset;
    pushAscii(
      `${imgObjId} 0 obj\n` +
        `<< /Type /XObject /Subtype /Image /Width ${wPx} /Height ${hPx} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
    );
    pushBytes(jpegBytes);
    pushAscii('\nendstream\nendobj\n');

    // Content Stream
    const streamBody = `q\n${pageWidthPt.toFixed(2)} 0 0 ${pageHeightPt.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
    const streamBytes = encoder.encode(streamBody);
    offsets[contentObjId] = byteOffset;
    pushAscii(
      `${contentObjId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`,
    );
    pushBytes(streamBytes);
    pushAscii('endstream\nendobj\n');

    // Page Object
    offsets[pageObjId] = byteOffset;
    pushAscii(
      `${pageObjId} 0 obj\n` +
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt.toFixed(2)} ${pageHeightPt.toFixed(2)}] ` +
        `/Resources << /XObject << /Im0 ${imgObjId} 0 R >> /ProcSet [/PDF /ImageC] >> ` +
        `${annotsField}/Contents ${contentObjId} 0 R >>\nendobj\n`,
    );
  }

  // Clickable URI Link Annotations
  for (const annot of allAnnots) {
    offsets[annot.id] = byteOffset;
    const rectStr = annot.rect.map((n) => n.toFixed(2)).join(' ');
    const safeUri = sanitizePdfUri(annot.uri);
    pushAscii(
      `${annot.id} 0 obj\n` +
        `<< /Type /Annot /Subtype /Link /Rect [${rectStr}] /Border [0 0 0] ` +
        `/A << /Type /Action /S /URI /URI (${safeUri}) >> >>\nendobj\n`,
    );
  }

  const totalObjects = 2 + pageCount * 3 + allAnnots.length;
  const xrefOffset = byteOffset;
  pushAscii(`xref\n0 ${totalObjects + 1}\n`);
  pushAscii('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id++) {
    const padded = String(offsets[id] || 0).padStart(10, '0');
    pushAscii(`${padded} 00000 n \n`);
  }

  pushAscii(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  return new Blob(chunks, { type: 'application/pdf' });
}

function deliverPdfBlob(blob, fileName) {
  const isIos =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  const blobUrl = URL.createObjectURL(blob);
  if (isIos) {
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
  } else {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}

/**
 * Generates and downloads a zero-server-load multi-page A4 Clinical Portfolio Lookbook PDF
 * styled in the active `portfolio.showcaseStyle` using already-loaded React Query data.
 */
export async function exportPortfolioPdf({
  portfolio = {},
  cases = [],
  totalCasesCount,
  slug,
  isArabic = false,
  onProgress,
}) {
  const resolvedSlug = slug || portfolio?.slug || '';
  const sourceCases = Array.isArray(cases) && cases.length > 0
    ? cases
    : portfolio?.publishedCases || portfolio?.cases || [];
  const exportedCases = preparePdfCases(sourceCases);
  const resolvedTotalCount =
    typeof totalCasesCount === 'number' && totalCasesCount >= exportedCases.length
      ? totalCasesCount
      : sourceCases.length;

  const casePageCount = Math.ceil(exportedCases.length / 2);
  const totalPages = 1 + casePageCount;

  const pdfPages = [];

  // Page 1 — Studio Executive Brochure Cover & Highlights Preview
  onProgress?.({ current: 1, total: totalPages });
  const coverResult = await renderCoverPage({
    portfolio,
    sourceCases,
    exportedCases,
    totalCasesCount: resolvedTotalCount,
    totalPages,
    slug: resolvedSlug,
    isArabic,
  });
  pdfPages.push({
    jpegBytes: coverResult.jpegBytes,
    widthPx: PDF_PAGE_W,
    heightPx: PDF_PAGE_H,
    annotations: coverResult.annotations,
  });
  await new Promise((r) => setTimeout(r, 0));

  // Pages 2..N — Clinical Cases Lookbook (2 cases per page, sequential + immediate cleanup)
  for (let p = 0; p < casePageCount; p++) {
    const pageNumber = p + 2;
    onProgress?.({ current: pageNumber, total: totalPages });
    const sliceStart = p * 2;
    const pageCases = exportedCases.slice(sliceStart, sliceStart + 2);
    const pageResult = await renderCasesPage({
      pageCases,
      pageNumber,
      totalPages,
      startCaseIndex: sliceStart,
      exportedCount: exportedCases.length,
      totalCasesCount: resolvedTotalCount,
      isLastPage: p === casePageCount - 1,
      portfolio,
      slug: resolvedSlug,
      isArabic,
    });
    pdfPages.push({
      jpegBytes: pageResult.jpegBytes,
      widthPx: PDF_PAGE_W,
      heightPx: PDF_PAGE_H,
      annotations: pageResult.annotations,
    });
    await new Promise((r) => setTimeout(r, 0));
  }

  const pdfBlob = buildPdfBlobFromJpegs(pdfPages);
  const dentistName = portfolio?.dentist?.name || portfolio?.user?.name || '';
  const fileName = buildPortfolioPdfFileName(dentistName, resolvedSlug);
  deliverPdfBlob(pdfBlob, fileName);

  return { fileName, pageCount: totalPages, exportedCasesCount: exportedCases.length };
}
