/**
 * Helper to convert a Latin string to Title Case.
 * Handles hyphens (e.g. "al-samir" -> "Al-Samir").
 */
function toLatinTitleCase(str = '') {
  return str
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      if (word.includes('-')) {
        return word
          .split('-')
          .map((part) => (part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : ''))
          .join('-');
      }
      return word[0].toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

/**
 * Format doctor display name without duplicating "Dr." / "د." prefixes,
 * and ensuring Latin names are formatted in Title Case ("Dr. omar selema" -> "Dr. Omar Selema")
 * while preserving Arabic names as-is.
 */
export function formatDoctorDisplayName(name = '', isArabic = false) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return '';

  const hasArabic = /[\u0600-\u06FF]/.test(trimmed);

  if (hasArabic) {
    if (/^(د\.?\s*|دكتور\s+|دكتورة\s+|dr\.?\s+)/i.test(trimmed)) {
      return trimmed;
    }
    return `${isArabic ? 'د.' : 'Dr.'} ${trimmed}`;
  }

  // Latin name processing: check for existing Dr. prefix (case-insensitive)
  const prefixMatch = trimmed.match(/^(dr\.?\s+)/i);
  if (prefixMatch) {
    const rest = trimmed.slice(prefixMatch[0].length).trim();
    return `Dr. ${toLatinTitleCase(rest)}`;
  }

  return `Dr. ${toLatinTitleCase(trimmed)}`;
}

/**
 * Format a phone string for wa.me links:
 * - Preserves explicit international prefixes (`+...` or `00...`)
 * - Normalizes local Egyptian 11-digit mobile numbers (`01xxxxxxxxx`) to `201xxxxxxxxx`
 * - Leaves other numbers untouched (digits only) rather than blindly prepending `20`
 */
export function formatWhatsAppNumber(rawPhone) {
  const trimmed = String(rawPhone || '').trim();
  if (!trimmed) return '';
  const hasPlusPrefix = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (hasPlusPrefix) return digits;
  if (digits.startsWith('00')) return digits.slice(2);
  if (/^01[0125]\d{8}$/.test(digits)) {
    return `20${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Compute visibility-filtered contact & clinic location metadata
 * shared across hero quick actions and contact cards.
 */
export function buildPortfolioContactLinks({
  contactEmail,
  contactPhone,
  whatsappPhone,
  clinicName,
  clinicAddress,
  dentistName,
  visibility,
  isArabic = false,
}) {
  const doctorLabel = formatDoctorDisplayName(dentistName, isArabic);
  const waRaw = visibility?.whatsapp !== false ? (whatsappPhone || contactPhone) : '';
  const waNumber = formatWhatsAppNumber(waRaw);
  const waGreeting = isArabic
    ? `مرحباً ${doctorLabel}، أرغب في الاستفسار وحجز استشارة.`
    : `Hello ${doctorLabel}, I am interested in booking a consultation regarding your portfolio.`;

  const hasWa = Boolean(waNumber) && visibility?.whatsapp !== false;
  const hasPhone = Boolean(contactPhone) && visibility?.phone !== false;
  const hasEmail = Boolean(contactEmail) && visibility?.email !== false;
  const showClinicInfo = visibility?.clinicInfo !== false;
  const showLocationCard = visibility?.locationCard !== false;
  const hasLocation = Boolean((clinicName && showClinicInfo) || (clinicAddress && showLocationCard));

  return {
    doctorLabel,
    hasWa,
    waHref: hasWa ? `https://wa.me/${waNumber}?text=${encodeURIComponent(waGreeting)}` : null,
    hasPhone,
    phoneHref: hasPhone ? `tel:${String(contactPhone).trim()}` : null,
    hasEmail,
    emailHref: hasEmail ? `mailto:${String(contactEmail).trim()}` : null,
    showClinicInfo,
    showLocationCard,
    hasLocation,
    hasContactCard: hasWa || hasPhone || hasEmail || hasLocation,
  };
}

/**
 * Collect unique case images in clinical progression order (Before -> intermediates -> After).
 */
export function collectOrderedCaseImages(caseData = {}) {
  const selected = Array.isArray(caseData.selectedImages)
    ? caseData.selectedImages.filter(Boolean)
    : [];
  const extraImages = Array.isArray(caseData.images)
    ? caseData.images.filter(Boolean)
    : [];
  const raw = [...selected, ...extraImages];
  const before = caseData.beforeImage || null;
  const after = caseData.afterImage || null;
  const cover = caseData.coverImage || null;

  const list = [];
  const pushUnique = (url) => {
    if (url && !list.includes(url)) list.push(url);
  };

  if (before && after && before !== after) {
    pushUnique(before);
    raw.forEach((u) => {
      if (u !== before && u !== after) pushUnique(u);
    });
    pushUnique(after);
  } else {
    pushUnique(cover);
    raw.forEach(pushUnique);
    pushUnique(before);
    pushUnique(after);
  }

  return list;
}

/**
 * Resolve optional custom per-photo caption (aligned 1-to-1 with `selectedImages`, max 50 chars).
 * Returns empty string `''` when no custom caption was entered for that photo.
 */
export function getPhotoCaption(caseData = {}, imgUrl = null, fallbackIndex = -1) {
  const labels = Array.isArray(caseData?.stepLabels) ? caseData.stepLabels : [];
  if (labels.length === 0) return '';

  const selected = Array.isArray(caseData?.selectedImages) ? caseData.selectedImages : [];
  if (imgUrl && selected.length > 0) {
    const idx = selected.indexOf(imgUrl);
    if (idx !== -1) {
      return typeof labels[idx] === 'string' ? labels[idx].trim().slice(0, 50) : '';
    }
  }

  if (fallbackIndex >= 0 && fallbackIndex < labels.length) {
    return typeof labels[fallbackIndex] === 'string'
      ? labels[fallbackIndex].trim().slice(0, 50)
      : '';
  }

  return '';
}

/**
 * Resolve dynamic cinema frames (1..4, zero blank slots) and specialty-aware stage labels
 * for the 'surgical-filmstrip' 4:5 editorial template.
 */
export function resolveFilmstripArtboard(caseData = {}) {
  const photos = collectOrderedCaseImages(caseData).slice(0, 4);
  const count = Math.min(4, Math.max(1, photos.length));
  const frames = photos.length > 0 ? photos : [null];

  const treatments = Array.isArray(caseData.treatmentType)
    ? caseData.treatmentType.filter(Boolean)
    : caseData.treatmentType
      ? [caseData.treatmentType]
      : [];
  const nonGeneral = [...treatments, caseData.category || '']
    .filter((s) => s && s.trim().toLowerCase() !== 'general')
    .join(' ')
    .toLowerCase();
  const specialtyText = nonGeneral || (caseData.title || '').toLowerCase();
  const isSurgeryOrImplant = /\bsurg|surgical|implant|extract|flap/.test(specialtyText);
  const isEndo = /\bendo|root\s*canal|rct\b/.test(specialtyText);

  let defaults;
  if (count === 1) {
    defaults = ['CLINICAL VIEW'];
  } else if (count === 2) {
    defaults = ['BEFORE', 'AFTER'];
  } else if (count === 3) {
    if (isSurgeryOrImplant) {
      defaults = ['PRE-OP', 'SURGICAL', 'POST-OP'];
    } else if (isEndo) {
      defaults = ['PRE-OP', 'WORKING', 'POST-OP'];
    } else {
      defaults = ['PRE-OP', 'PROCEDURE', 'POST-OP'];
    }
  } else if (isSurgeryOrImplant) {
    defaults = ['PRE-OP', 'FLAP', 'SECTIONING', 'POST-OP'];
  } else if (isEndo) {
    defaults = ['PRE-OP', 'ACCESS', 'OBTURATION', 'POST-OP'];
  } else {
    defaults = ['PRE-OP', 'STAGE 02', 'STAGE 03', 'POST-OP'];
  }

  const labels = defaults.map((fallback, i) => {
    const custom = getPhotoCaption(caseData, frames[i], i);
    return custom || fallback;
  });

  return { frames, labels, count };
}

/**
 * Resolve frame image slots for each editorial poster template:
 * - 'surgical-filmstrip': 1..4 dynamic side-by-side frames matching available photos
 * - 'radiograph-split': 3 stacked frames (preserving Before -> middle -> After when 2 exist)
 * - 'clinical-signature': 1 or 2 stacked frames (Before/first -> After/second)
 */
export function resolveArtboardFrames(caseData = {}, style = 'classic') {
  const ordered = collectOrderedCaseImages(caseData);

  if (style === 'surgical-filmstrip') {
    return resolveFilmstripArtboard(caseData).frames;
  }

  if (style === 'radiograph-split') {
    if (ordered.length === 2 && caseData.beforeImage && caseData.afterImage) {
      return [ordered[0], null, ordered[1]];
    }
    return [ordered[0] || null, ordered[1] || null, ordered[2] || null];
  }

  if (style === 'clinical-signature') {
    const { topImg, bottomImg } = resolveSignatureArtboard(caseData);
    return [topImg, bottomImg];
  }

  return ordered;
}

/**
 * Resolve frame slots, single-photo state, Before/After ordering, and micro stage pills
 * for the 'clinical-signature' 4:5 editorial template.
 */
export function resolveSignatureArtboard(caseData = {}) {
  const before =
    typeof caseData.beforeImage === 'string' && caseData.beforeImage.trim()
      ? caseData.beforeImage.trim()
      : null;
  const after =
    typeof caseData.afterImage === 'string' && caseData.afterImage.trim()
      ? caseData.afterImage.trim()
      : null;
  const ordered = collectOrderedCaseImages(caseData);
  const hasBeforeAfter = Boolean(before && after && before !== after);

  const topImg = hasBeforeAfter ? before : ordered[0] || null;
  const bottomImg = hasBeforeAfter
    ? after
    : ordered[1] && ordered[1] !== topImg
      ? ordered[1]
      : null;

  const topCaption = getPhotoCaption(caseData, topImg, 0);
  const bottomCaption = bottomImg ? getPhotoCaption(caseData, bottomImg, 1) : '';
  const topPill = topCaption || 'BEFORE';
  const bottomPill = bottomCaption || 'AFTER';

  return {
    topImg,
    bottomImg,
    isSinglePhoto: !hasBeforeAfter && !bottomImg,
    hasBeforeAfter,
    stepPills: [topPill, bottomPill],
    frameCaptions: [topCaption, bottomCaption],
  };
}

/**
 * Resolve stage captions with custom `caseData.stepLabels` overriding smart defaults.
 */
export function resolveArtboardStepLabels(caseData = {}, style = 'classic') {
  if (style === 'surgical-filmstrip') {
    return resolveFilmstripArtboard(caseData).labels;
  }

  const frames = resolveArtboardFrames(caseData, 'radiograph-split');
  const defaults = ['Pre-op', 'Master cone', 'After'];
  return defaults.map((fallback, i) => {
    const custom = getPhotoCaption(caseData, frames[i], i);
    return custom || fallback;
  });
}

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;

const TITLE_MINOR_WORDS = new Set([
  'and',
  'of',
  'in',
  'for',
  'with',
  'the',
  'a',
  'an',
  'to',
  'on',
  'at',
  'or',
  'vs',
]);

const TITLE_ACRONYMS = new Set(['RCT', 'CBCT', 'PFM', 'GBR', 'MTA', 'CAD', 'CAM', '3D', '2D']);

/**
 * Format Latin subtitle text in clean Title Case while leaving Arabic text untouched.
 */
export function toEditorialTitleCase(text = '') {
  const clean = typeof text === 'string' ? text.trim() : '';
  if (!clean) return '';
  if (ARABIC_CHAR_REGEX.test(clean)) return clean;

  const tokens = clean.split(/\s+/);
  return tokens
    .map((token, idx) => {
      if (token === '&' || token === '-' || token === '/') return token;
      const upper = token.toUpperCase();
      if (TITLE_ACRONYMS.has(upper)) return upper;
      const lower = token.toLowerCase();
      if (idx > 0 && idx < tokens.length - 1 && TITLE_MINOR_WORDS.has(lower)) {
        return lower;
      }
      return lower.replace(/[a-zA-Z\u00C0-\u024F]/, (ch) => ch.toUpperCase());
    })
    .join(' ');
}

/**
 * Extract the clinical case's assigned category/treatment and format it dynamically
 * for every editorial showcase style ('clinical-signature', 'radiograph-split', 'surgical-filmstrip').
 */
export function getCasePosterCategoryDisplay(caseItem = {}) {
  const treatments = Array.isArray(caseItem?.treatmentType)
    ? caseItem.treatmentType.map((s) => String(s || '').trim()).filter(Boolean)
    : typeof caseItem?.treatmentType === 'string' && caseItem.treatmentType.trim()
      ? [caseItem.treatmentType.trim()]
      : [];

  const nonGeneralTreatment =
    treatments.find((t) => t.toLowerCase() !== 'general') || treatments[0] || '';
  const categoryField = typeof caseItem?.category === 'string' ? caseItem.category.trim() : '';
  const nonGeneralCategory =
    categoryField && categoryField.toLowerCase() !== 'general' ? categoryField : '';

  const rawCategory =
    (nonGeneralTreatment || nonGeneralCategory || categoryField || '').trim() || 'DENTAL';
  const isArabicCategory = ARABIC_CHAR_REGEX.test(rawCategory);

  // 1. signatureLines (for 'clinical-signature')
  let signatureLines;
  if (isArabicCategory) {
    const arWords = rawCategory
      .replace(/[^\u0600-\u06FFa-zA-Z0-9\s-]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    signatureLines = arWords.length ? arWords.slice(0, 3) : ['طب الأسنان'];
  } else {
    const words = rawCategory
      .replace(/[^a-zA-Z0-9\s-]/g, ' ')
      .trim()
      .toUpperCase()
      .split(/\s+/)
      .filter(Boolean);

    if (words.length === 0) {
      signatureLines = ['DENTAL'];
    } else if (words.length === 1) {
      const w = words[0];
      if (w.length <= 7) {
        // Keep exact category intact in uppercase (e.g. 'PEDO', 'ENDO', 'PERIO', 'IMPLANT', 'SURGERY')
        signatureLines = [w];
      } else {
        // Split longer single Latin category (>= 8 chars) cleanly into 3 balanced chunks
        const c1 = Math.ceil(w.length / 3);
        const c2 = Math.ceil((w.length - c1) / 2);
        signatureLines = [w.slice(0, c1), w.slice(c1, c1 + c2), w.slice(c1 + c2)];
      }
    } else {
      // Multi-word categories split cleanly across up to 3 lines
      signatureLines = words.slice(0, 3);
    }
  }

  // 2. verticalLetters (for 'radiograph-split')
  let verticalLetters;
  let isArabicVertical = false;
  if (isArabicCategory) {
    isArabicVertical = true;
    verticalLetters = [rawCategory];
  } else {
    const firstWordAlpha = rawCategory
      .split(/\s+/)
      .map((w) => w.replace(/[^a-zA-Z]/g, '').toUpperCase())
      .find(Boolean) || 'DENTAL';

    if (firstWordAlpha.length <= 5) {
      verticalLetters = firstWordAlpha.split('');
    } else if (/^IMPLANT/i.test(firstWordAlpha)) {
      verticalLetters = ['I', 'M', 'P'];
    } else {
      verticalLetters = firstWordAlpha.slice(0, 4).split('');
    }
  }

  // 3. categorySubtitle (for 'surgical-filmstrip' & badges)
  const categorySubtitle = isArabicCategory ? rawCategory : toEditorialTitleCase(rawCategory);

  return {
    rawCategory,
    isArabicCategory,
    signatureLines,
    verticalLetters,
    isArabicVertical,
    categorySubtitle,
  };
}

/**
 * Derive stacked editorial lines for 'clinical-signature' directly from case category.
 */
export function getStackedSignatureLines(caseData = {}) {
  return getCasePosterCategoryDisplay(caseData).signatureLines;
}

/**
 * Derive vertical outlined specialty monogram letters directly from case category for 'radiograph-split'.
 */
export function getRadiographInitials(caseData = {}) {
  return getCasePosterCategoryDisplay(caseData).verticalLetters;
}

const SPECIALTY_KEY_MAP = {
  surgery: 'surgery',
  implant: 'implant',
  implants: 'implants',
  endo: 'endo',
  endodontics: 'endodontics',
  perio: 'perio',
  periodontics: 'periodontics',
  fixed: 'fixed',
  removable: 'removable',
  prosthodontics: 'prosthodontics',
  orthodontics: 'orthodontics',
  ortho: 'orthodontics',
  pediatric: 'pediatric',
  pedo: 'pediatric',
  pedodontics: 'pediatric',
  restorative: 'restorative',
  cosmetic: 'cosmetic',
  aesthetic: 'cosmetic',
  general: 'general',
  'x-ray': 'xray',
  xray: 'xray',
};

/**
 * Translate known standard dental specialty labels via `portfolio:specialties.*`
 * while preserving custom user-entered English/Arabic specialty names untouched.
 */
export function translatePortfolioSpecialty(label, t) {
  const trimmed = String(label || '').trim();
  if (!trimmed || typeof t !== 'function') return trimmed;
  const key = SPECIALTY_KEY_MAP[trimmed.toLowerCase()];
  if (!key) return trimmed;
  return t(`specialties.${key}`, trimmed);
}

