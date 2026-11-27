/**
 * exportCasePoster.js — Zero-dependency HTML5 <canvas> exporter for clinical case studies.
 * Generates 1080x1350 px (4:5 portrait ratio) editorial poster artboards with zero watermarks:
 * 1. 'surgical-filmstrip' ("The Surgical Journey" 4-frame 35mm cinema strip)
 * 2. 'clinical-signature' (Split-tone monochrome + blue editorial with stacked typography & cursive signature)
 * 3. 'radiograph-split' (Full-bleed monochrome radiograph + hollow vertical initials & rotated stage captions)
 * 4. 'classic' (Clinical Classic showcase poster)
 */

import {
  formatDoctorDisplayName,
  resolveArtboardFrames,
  resolveFilmstripArtboard,
  resolveSignatureArtboard,
  resolveArtboardStepLabels,
  getCasePosterCategoryDisplay,
  getPhotoCaption,
  toEditorialTitleCase,
} from './portfolioFormatters.js';

/**
 * Safely loads an image for HTML5 canvas rendering.
 * Uses crossOrigin='anonymous' for remote URLs while cleanly supporting local blob:/data: preview URLs.
 */
function loadImageSafe(src, transformUrl = null) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const resolvedSrc = typeof transformUrl === 'function' ? transformUrl(src) : src;
    if (!resolvedSrc) return resolve(null);
    const img = new Image();
    if (!resolvedSrc.startsWith('blob:') && !resolvedSrc.startsWith('data:')) {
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
    img.src = resolvedSrc;
  });
}

function roundRect(ctx, x, y, width, height, radius) {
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

function drawImageCover(ctx, img, x, y, width, height, radius = 0, options = {}) {
  const { filter = 'none', placeholderText = '', bgColor = '#14171D' } = options;
  ctx.save();
  if (radius > 0) {
    roundRect(ctx, x, y, width, height, radius);
    ctx.clip();
  }

  if (!img) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(x, y, width, height);
    if (placeholderText) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(placeholderText, x + width / 2, y + height / 2);
    }
    ctx.restore();
    return;
  }

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const destRatio = width / height;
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

  if (filter !== 'none' && 'filter' in ctx) {
    ctx.filter = filter;
  }
  ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, width, height);
  ctx.restore();
}

function drawWrappedCenteredText(ctx, text, centerX, startY, maxWidth, lineHeight, maxLines = 2) {
  const words = (text || '').split(/\s+/).filter(Boolean);
  let line = '';
  const lines = [];

  for (let n = 0; n < words.length; n++) {
    const testLine = line ? `${line} ${words[n]}` : words[n];
    if (ctx.measureText(testLine).width > maxWidth && n > 0) {
      lines.push(line);
      line = words[n];
      if (lines.length === maxLines - 1) {
        // Fill last line gracefully with remaining text truncated if needed
        const rest = [line, ...words.slice(n + 1)].join(' ');
        line = rest;
        break;
      }
    } else {
      line = testLine;
    }
  }
  if (line) lines.push(line);

  lines.slice(0, maxLines).forEach((l, idx) => {
    let output = l;
    while (ctx.measureText(output).width > maxWidth && output.length > 3) {
      output = `${output.slice(0, -4)}...`;
    }
    ctx.fillText(output, centerX, startY + idx * lineHeight);
  });

  return lines.length * lineHeight;
}

function drawWrappedAlignedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = (text || '').split(/\s+/).filter(Boolean);
  let line = '';
  const lines = [];

  for (let n = 0; n < words.length; n++) {
    const testLine = line ? `${line} ${words[n]}` : words[n];
    if (ctx.measureText(testLine).width > maxWidth && n > 0) {
      lines.push(line);
      line = words[n];
      if (lines.length === maxLines - 1) break;
    } else {
      line = testLine;
    }
  }
  if (line) lines.push(line);

  lines.slice(0, maxLines).forEach((l, idx) => {
    ctx.fillText(l, x, y + idx * lineHeight);
  });

  return lines.length * lineHeight;
}

/**
 * Renders a 4:5 (1080x1350) editorial case artboard onto an HTML5 <canvas> element
 * so both social PNG downloads and client-side PDF lookbook rendering reuse identical templates.
 */
export async function renderCaseArtboardToCanvas({
  caseData = {},
  dentistName = '',
  clinicName = '',
  style = 'classic',
  isArabic = false,
  transformImageUrl = null,
}) {
  const WIDTH = 1080;
  const HEIGHT = 1350;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Canvas 2D context not available');
  }

  const docName = dentistName
    ? formatDoctorDisplayName(dentistName, isArabic)
    : isArabic
      ? 'د. طبيب الأسنان'
      : 'Dr. Dentist';

  const posterCategory = getCasePosterCategoryDisplay(caseData);
  const treatment = posterCategory.categorySubtitle;

  if (style === 'surgical-filmstrip') {
    const { frames: frameUrls, labels: stepLabels, count } = resolveFilmstripArtboard(caseData);
    const loadedFrames = await Promise.all(
      frameUrls.map((url) => loadImageSafe(url, transformImageUrl)),
    );
    renderSurgicalFilmstrip({
      ctx,
      WIDTH,
      HEIGHT,
      caseData,
      docName,
      treatment,
      loadedFrames,
      stepLabels,
      count,
    });
  } else if (style === 'clinical-signature') {
    const sigMeta = resolveSignatureArtboard(caseData);
    const [topImg, bottomImg] = await Promise.all([
      loadImageSafe(sigMeta.topImg, transformImageUrl),
      loadImageSafe(sigMeta.bottomImg, transformImageUrl),
    ]);
    renderClinicalSignature({
      ctx,
      WIDTH,
      HEIGHT,
      caseData,
      docName,
      treatment,
      topImg,
      bottomImg,
      sigMeta,
    });
  } else if (style === 'radiograph-split') {
    const frameUrls = resolveArtboardFrames(caseData, 'radiograph-split');
    const stepLabels = resolveArtboardStepLabels(caseData, 'radiograph-split');
    const loadedFrames = await Promise.all(
      frameUrls.map((url) => loadImageSafe(url, transformImageUrl)),
    );
    renderRadiographSplit({
      ctx,
      WIDTH,
      HEIGHT,
      caseData,
      docName,
      loadedFrames,
      stepLabels,
    });
  } else {
    const [beforeImg, afterImg, coverImg] = await Promise.all([
      loadImageSafe(caseData.beforeImage, transformImageUrl),
      loadImageSafe(caseData.afterImage, transformImageUrl),
      loadImageSafe(caseData.coverImage || caseData.selectedImages?.[0], transformImageUrl),
    ]);
    const hasBeforeAfter =
      Boolean(caseData.beforeImage) &&
      Boolean(caseData.afterImage) &&
      caseData.beforeImage !== caseData.afterImage;

    renderClassic({
      ctx,
      WIDTH,
      HEIGHT,
      caseData,
      docName,
      clinicName,
      treatment,
      beforeImg,
      afterImg,
      coverImg,
      hasBeforeAfter,
      isArabic,
    });
  }

  return canvas;
}

/**
 * Renders a clinical case poster onto an offscreen 1080x1350 (4:5) HTML5 <canvas>
 * and returns { dataUrl, blob, fileName } for both live modal previews and PNG downloads.
 */
export async function renderCasePosterDataUrl(options = {}) {
  const { caseData = {}, style = 'classic' } = options;
  const canvas = await renderCaseArtboardToCanvas(options);

  const cleanTitle = (caseData.title || 'clinical-case')
    .replace(/[^a-zA-Z0-9_\u0600-\u06FF-]/g, '_')
    .toLowerCase()
    .slice(0, 30);
  const fileName = `dentstory-${cleanTitle || 'case'}-${style || 'classic'}.png`;
  const dataUrl = canvas.toDataURL('image/png');

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => {
      if (!b) {
        return reject(new Error('Failed to create poster PNG blob'));
      }
      resolve(b);
    }, 'image/png');
  });

  canvas.width = 0;
  canvas.height = 0;

  return { dataUrl, blob, fileName };
}

/**
 * Exports a clinical case poster in 1080x1350 PNG format and triggers browser download.
 */
export async function exportCasePoster(options) {
  const { blob, fileName } = await renderCasePosterDataUrl(options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

function drawCornerViewfinderBrackets(
  ctx,
  x,
  y,
  w,
  h,
  { color = 'rgba(255, 255, 255, 0.85)', armLen = 18, lineWidth = 2.5, inset = 14 } = {},
) {
  const x0 = x + inset;
  const y0 = y + inset;
  const x1 = x + w - inset;
  const y1 = y + h - inset;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'square';
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x0, y0 + armLen);
  ctx.lineTo(x0, y0);
  ctx.lineTo(x0 + armLen, y0);
  // Top-right
  ctx.moveTo(x1 - armLen, y0);
  ctx.lineTo(x1, y0);
  ctx.lineTo(x1, y0 + armLen);
  // Bottom-left
  ctx.moveTo(x0, y1 - armLen);
  ctx.lineTo(x0, y1);
  ctx.lineTo(x0 + armLen, y1);
  // Bottom-right
  ctx.moveTo(x1 - armLen, y1);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x1, y1 - armLen);
  ctx.stroke();
  ctx.restore();
}

// ─────────────────────────────────────────────────────────────────
// Template 1: surgical-filmstrip (Connected Clinical Timeline & Viewfinder)
// ─────────────────────────────────────────────────────────────────
function renderSurgicalFilmstrip({
  ctx,
  WIDTH,
  HEIGHT,
  caseData,
  docName,
  treatment,
  loadedFrames,
  stepLabels,
  count: rawCount,
}) {
  const count = Math.min(4, Math.max(1, rawCount || loadedFrames.length || 1));
  const categoryDisplay = getCasePosterCategoryDisplay(caseData);
  const eyebrowCat = categoryDisplay.isArabicCategory
    ? categoryDisplay.rawCategory
    : categoryDisplay.rawCategory.toUpperCase();

  // Deep obsidian black canvas
  ctx.fillStyle = '#0D0F12';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // 1. Top Header Area (~24% height -> 0..324)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(`DENTSTORY ARCHIVE // ${eyebrowCat}`, WIDTH / 2, 62, WIDTH - 140);

  // Thin centered accent rule
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.fillRect(WIDTH / 2 - 42, 86, 84, 2.5);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 52px sans-serif';
  const titleText = caseData.title || 'The Surgical Journey';
  const usedHeight = drawWrappedCenteredText(ctx, titleText, WIDTH / 2, 146, WIDTH - 140, 62, 2);

  const subtitle = categoryDisplay.categorySubtitle || toEditorialTitleCase(treatment);
  ctx.save();
  ctx.font = 'italic 26px serif';
  ctx.fillStyle = '#94A3B8';
  if (/[\u0600-\u06FF]/.test(subtitle) && 'direction' in ctx) {
    ctx.direction = 'rtl';
  }
  drawWrappedCenteredText(ctx, subtitle, WIDTH / 2, 146 + usedHeight + 16, WIDTH - 180, 32, 1);
  ctx.restore();

  // 2. Center Cinema Filmstrip Band (~44% height -> y: 324..918)
  const bandY = 324;
  const bandH = 594;
  ctx.fillStyle = '#08090B';
  ctx.fillRect(0, bandY, WIDTH, bandH);

  // Hairline top & bottom film borders
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, bandY, WIDTH, 2);
  ctx.fillRect(0, bandY + bandH - 2, WIDTH, 2);

  // Perforated 35mm sprocket strips (top & bottom of film band)
  const drawSprocketsRow = (y) => {
    ctx.fillStyle = '#1A1D24';
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1.5;
    for (let x = 28; x < WIDTH - 28; x += 56) {
      roundRect(ctx, x, y, 28, 32, 5);
      ctx.fill();
      ctx.stroke();
    }
  };
  drawSprocketsRow(bandY + 22);
  drawSprocketsRow(bandY + bandH - 54);

  // Dynamic 1..4 Side-by-Side Clinical Photo Frames + Final Frame Viewfinder
  const padX = 36;
  const gap = count <= 2 ? 22 : 18;
  const frameW =
    count === 1
      ? 720
      : (WIDTH - padX * 2 - gap * (count - 1)) / count;
  const startX = count === 1 ? (WIDTH - frameW) / 2 : padX;
  const frameY = bandY + 76;
  const frameH = bandH - 152;

  for (let i = 0; i < count; i++) {
    const fx = startX + i * (frameW + gap);
    const isFinalOutcome = i === count - 1;

    drawImageCover(ctx, loadedFrames[i], fx, frameY, frameW, frameH, 8, {
      placeholderText: `0${i + 1}`,
      bgColor: '#14171D',
    });
    ctx.strokeStyle = isFinalOutcome ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    roundRect(ctx, fx, frameY, frameW, frameH, 8);
    ctx.stroke();

    if (isFinalOutcome) {
      drawCornerViewfinderBrackets(ctx, fx, frameY, frameW, frameH, {
        color: 'rgba(255, 255, 255, 0.86)',
        armLen: 20,
        lineWidth: 2.5,
        inset: 14,
      });
    }
  }

  // 3. Connected Clinical Progress Timeline + Stage Number & Caption Row (y: 918..1198)
  const timelineY = 964;
  ctx.save();
  if (count > 1) {
    const firstCx = startX + frameW / 2;
    const lastCx = startX + (count - 1) * (frameW + gap) + frameW / 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(firstCx, timelineY);
    ctx.lineTo(lastCx, timelineY);
    ctx.stroke();
  } else {
    const onlyCx = WIDTH / 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(onlyCx - 96, timelineY);
    ctx.lineTo(onlyCx + 96, timelineY);
    ctx.stroke();
  }
  ctx.restore();

  const rowCenterY = 1036;
  for (let i = 0; i < count; i++) {
    const cx = startX + i * (frameW + gap) + frameW / 2;
    const isFinalNode = i === count - 1;

    // Milestone Node on Timeline
    ctx.save();
    if (isFinalNode) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, timelineY, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, timelineY, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#0D0F12';
      ctx.beginPath();
      ctx.arc(cx, timelineY, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(cx, timelineY, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = isFinalNode ? '#FFFFFF' : 'rgba(255, 255, 255, 0.85)';
    ctx.font = '900 50px sans-serif';
    ctx.fillText(`0${i + 1}`, cx, rowCenterY);

    ctx.save();
    ctx.fillStyle = isFinalNode ? '#E2E8F0' : '#94A3B8';
    const rawStep = String(stepLabels[i] || '').trim();
    const isArLabel = /[\u0600-\u06FF]/.test(rawStep);
    const captionFontSize = count >= 4 && rawStep.length > 12 ? 14 : 17;
    ctx.font = `bold ${captionFontSize}px sans-serif`;
    if (isArLabel && 'direction' in ctx) {
      ctx.direction = 'rtl';
    }
    const lbl = isArLabel ? rawStep : rawStep.toUpperCase();
    drawWrappedCenteredText(ctx, lbl, cx, rowCenterY + 40, frameW - 10, 20, 2);
    ctx.restore();
  }

  // Subtle divider above DentStory Clinician Seal Footer
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(padX, HEIGHT - 148, WIDTH - padX * 2, 1.5);

  // 4. Bottom DentStory Clinician Seal Footer (~11% height -> y: 1202..1350)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 22px sans-serif';
  const isArDoc = /[\u0600-\u06FF]/.test(docName);
  const sealText = isArDoc
    ? `${docName}  ·  DENTSTORY.SITE`
    : `${docName.toUpperCase()}  ·  DENTSTORY.SITE`;
  if (isArDoc && 'direction' in ctx) {
    ctx.direction = 'rtl';
  }
  ctx.fillText(sealText, WIDTH / 2, HEIGHT - 74, WIDTH - 96);
  ctx.restore();
}

// ─────────────────────────────────────────────────────────────────
// Template 2: clinical-signature (42/58 Architectural Split + Dot-Matrix + Pill)
// ─────────────────────────────────────────────────────────────────
function renderClinicalSignature({
  ctx,
  WIDTH,
  HEIGHT,
  caseData,
  docName,
  treatment,
  topImg,
  bottomImg,
  sigMeta = {},
}) {
  const splitX = Math.round(WIDTH * 0.42);
  const blueW = WIDTH - splitX;
  const isSinglePhoto = Boolean(sigMeta.isSinglePhoto);
  const stepPills = Array.isArray(sigMeta.stepPills) ? sigMeta.stepPills : ['BEFORE', 'AFTER'];
  const frameCaptions = Array.isArray(sigMeta.frameCaptions) ? sigMeta.frameCaptions : ['', ''];

  // Start Column (42%): High-contrast monochrome grayscale clinical backdrop
  const backdrop = topImg || bottomImg;
  drawImageCover(ctx, backdrop, 0, 0, splitX, HEIGHT, 0, {
    filter: 'grayscale(100%) contrast(125%) brightness(50%) blur(3px)',
    bgColor: '#121417',
  });
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(0, 0, splitX, HEIGHT);

  // End Column (58%): Vibrant clinical sky/royal blue backdrop + subtle dot-matrix texture
  const blueGrad = ctx.createLinearGradient(splitX, 0, WIDTH, HEIGHT);
  blueGrad.addColorStop(0, '#4B8FD2');
  blueGrad.addColorStop(0.5, '#3476D8');
  blueGrad.addColorStop(1, '#2563EB');
  ctx.fillStyle = blueGrad;
  ctx.fillRect(splitX, 0, blueW, HEIGHT);

  // Translucent dot-matrix grid texture on royal blue surface
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (let gx = splitX + 18; gx < WIDTH; gx += 26) {
    for (let gy = 18; gy < HEIGHT; gy += 26) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Crisp vertical hairline architectural divider at 42% seam
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(splitX, 0, 1.5, HEIGHT);

  // Vertical Case Index Rail along top-left edge
  ctx.save();
  ctx.translate(28, 170);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DENTSTORY // CASE', 0, 0);
  ctx.restore();

  const frameW = isSinglePhoto ? 460 : 436;
  const frameX = WIDTH - frameW - (isSinglePhoto ? 56 : 62);

  const drawSignatureFrame = (img, y, frameH, pillLabel = null) => {
    drawImageCover(ctx, img, frameX, y, frameW, frameH, 12, {
      bgColor: '#0F172A',
    });

    // Subtle bottom gradient scrim so corner signature reads cleanly without obscuring photo center
    ctx.save();
    roundRect(ctx, frameX, y, frameW, frameH, 12);
    ctx.clip();
    const scrimGrad = ctx.createLinearGradient(0, y + frameH * 0.62, 0, y + frameH);
    scrimGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    scrimGrad.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
    ctx.fillStyle = scrimGrad;
    ctx.fillRect(frameX, y + frameH * 0.62, frameW, frameH * 0.38);
    ctx.restore();

    // Crisp white border
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    roundRect(ctx, frameX, y, frameW, frameH, 12);
    ctx.stroke();

    // Subtle top-left stage micro-pill (Before -> After)
    if (pillLabel) {
      ctx.save();
      const rawPill = String(pillLabel).trim();
      const pillText = /[\u0600-\u06FF]/.test(rawPill) ? rawPill : rawPill.toUpperCase();
      ctx.font = '700 17px sans-serif';
      const pillTextW = ctx.measureText(pillText).width;
      const pillPadX = 12;
      const pillH = 30;
      const pillW = Math.min(frameW - 32, pillTextW + pillPadX * 2);
      const pillX = frameX + 14;
      const pillY = y + 14;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      roundRect(ctx, pillX, pillY, pillW, pillH, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillText, pillX + pillW / 2, pillY + pillH / 2 + 1, pillW - 12);
      ctx.restore();
    }

    // Non-intrusive handwritten italic white doctor signature tucked in bottom-right corner
    ctx.save();
    ctx.font = 'italic 36px "Brush Script MT", "Segoe Script", "Snell Roundhand", cursive';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(docName, frameX + frameW - 20, y + frameH - 16, frameW - 44);
    ctx.restore();
  };

  const stripH = isSinglePhoto ? 88 : 112;
  let stripY;

  if (isSinglePhoto) {
    // 1 unique photo -> larger 4:3 clinical frame above frosted subtitle strip
    const frameH = 345;
    const singleY = 448;
    stripY = singleY + frameH + 24;
    drawSignatureFrame(topImg, singleY, frameH, frameCaptions[0] || null);
  } else {
    const topY = 136;
    stripY = topY + frameW + 20;
    const bottomY = stripY + stripH + 20;
    drawSignatureFrame(topImg, topY, frameW, frameCaptions[0] || null);
    drawSignatureFrame(bottomImg, bottomY, frameW, frameCaptions[1] || null);
  }

  // Translucent Frosted Procedure Subtitle Strip (+ BEFORE -> AFTER Pill when 2 frames)
  const stripX = frameX - 24;
  const stripW = frameW + 48;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  roundRect(ctx, stripX, stripY, stripW, stripH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (!isSinglePhoto) {
    const pillStr = `${String(stepPills[0] || 'BEFORE').toUpperCase()}  \u2192  ${String(
      stepPills[1] || 'AFTER',
    ).toUpperCase()}`;
    ctx.save();
    ctx.font = '800 16px sans-serif';
    const badgeW = Math.min(stripW - 40, ctx.measureText(pillStr).width + 28);
    const badgeH = 26;
    const badgeX = stripX + stripW / 2 - badgeW / 2;
    const badgeY = stripY + 11;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
    roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 13);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillStr, stripX + stripW / 2, badgeY + badgeH / 2 + 0.5, badgeW - 14);
    ctx.restore();
  }

  const subtitleText = toEditorialTitleCase((caseData.title && caseData.title.trim()) || treatment);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (/[\u0600-\u06FF]/.test(subtitleText) && 'direction' in ctx) {
    ctx.direction = 'rtl';
  }

  const textBaseCenterY = isSinglePhoto ? stripY + stripH / 2 : stripY + 68;
  const subWords = (subtitleText || '').split(/\s+/).filter(Boolean);
  let singleFit = true;
  if (ctx.measureText(subtitleText).width > stripW - 40 && subWords.length > 1) {
    singleFit = false;
  }
  if (singleFit) {
    drawWrappedCenteredText(
      ctx,
      subtitleText,
      stripX + stripW / 2,
      textBaseCenterY,
      stripW - 40,
      28,
      1,
    );
  } else {
    drawWrappedCenteredText(
      ctx,
      subtitleText,
      stripX + stripW / 2,
      textBaseCenterY - 12,
      stripW - 40,
      28,
      2,
    );
  }
  ctx.restore();

  // Overlapping Bold Stacked Specialty Typography (Start Side crossing center seam)
  const { signatureLines: stackedLines, isArabicCategory: isArabicHeadline } =
    getCasePosterCategoryDisplay(caseData);
  const maxSigLen = Math.max(...stackedLines.map((l) => l.length));
  const sigFontSize = isArabicHeadline
    ? stackedLines.length === 1
      ? 102
      : stackedLines.length === 2
        ? 88
        : 76
    : stackedLines.length === 1 && maxSigLen <= 5
      ? 148
      : stackedLines.length === 1 && maxSigLen <= 7
        ? 118
        : maxSigLen <= 7
          ? 112
          : maxSigLen <= 9
            ? 94
            : 76;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = isArabicHeadline
    ? `900 ${sigFontSize}px "IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif`
    : `900 ${sigFontSize}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 18;
  const lineStep = Math.round(sigFontSize * (isArabicHeadline ? 1.2 : 0.98));
  const startTextY = HEIGHT / 2 - ((stackedLines.length - 1) * lineStep) / 2;
  stackedLines.forEach((line, idx) => {
    ctx.fillText(line, 56, startTextY + idx * lineStep, 490);
  });
  ctx.restore();
}

// ─────────────────────────────────────────────────────────────────
// Template 3: radiograph-split (Diagnostic Millimeter Ruler + Burnt-Orange HUD)
// ─────────────────────────────────────────────────────────────────
function renderRadiographSplit({
  ctx,
  WIDTH,
  HEIGHT,
  caseData,
  docName,
  loadedFrames,
  stepLabels,
}) {
  // Full-bleed dark monochrome dental radiograph backdrop
  ctx.fillStyle = '#111214';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const backdrop = loadedFrames.find(Boolean);
  if (backdrop) {
    drawImageCover(ctx, backdrop, 0, 0, WIDTH, HEIGHT, 0, {
      filter: 'grayscale(100%) contrast(125%) brightness(35%)',
      bgColor: '#111214',
    });
    const grad = ctx.createLinearGradient(0, 0, WIDTH, 0);
    grad.addColorStop(0, 'rgba(17, 18, 20, 0.92)');
    grad.addColorStop(0.5, 'rgba(17, 18, 20, 0.65)');
    grad.addColorStop(1, 'rgba(17, 18, 20, 0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  // Calibrated Radiographic Millimeter Ruler Spine (at ~38% boundary -> x = 412)
  const rulerX = 412;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rulerX, 64);
  ctx.lineTo(rulerX, HEIGHT - 64);
  ctx.stroke();

  let tickIdx = 0;
  for (let ty = 72; ty <= HEIGHT - 72; ty += 24) {
    const isMajor = tickIdx % 5 === 0;
    const tickHalf = isMajor ? 11 : 5;
    ctx.strokeStyle = isMajor ? 'rgba(234, 88, 12, 0.88)' : 'rgba(255, 255, 255, 0.30)';
    ctx.lineWidth = isMajor ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(rulerX - tickHalf, ty);
    ctx.lineTo(rulerX + tickHalf, ty);
    ctx.stroke();
    tickIdx += 1;
  }
  ctx.restore();

  // Top-Start Status Telemetry Pill (● VERIFIED CASE)
  ctx.save();
  const statusPillX = 48;
  const statusPillY = 46;
  const statusPillW = 202;
  const statusPillH = 34;
  ctx.fillStyle = 'rgba(9, 9, 11, 0.72)';
  roundRect(ctx, statusPillX, statusPillY, statusPillW, statusPillH, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.fillStyle = '#EA580C';
  ctx.beginPath();
  ctx.arc(statusPillX + 18, statusPillY + statusPillH / 2, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('VERIFIED CASE', statusPillX + 32, statusPillY + statusPillH / 2 + 1);
  ctx.restore();

  // Start Column (~38% width -> 0..405): Outlined Vertical Category Letters (or intact Arabic category)
  const { verticalLetters, isArabicVertical } = getCasePosterCategoryDisplay(caseData);
  const colCenterX = 200;
  ctx.save();
  if (isArabicVertical) {
    ctx.font = '900 58px "IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('direction' in ctx) ctx.direction = 'rtl';
    ctx.fillStyle = '#FFFFFF';
    drawWrappedCenteredText(
      ctx,
      verticalLetters[0],
      colCenterX,
      HEIGHT / 2 - 40,
      320,
      74,
      2,
    );
  } else {
    const count = verticalLetters.length;
    const monoFontSize = count >= 5 ? 114 : count === 4 ? 136 : 168;
    const stepY = count >= 5 ? 130 : count === 4 ? 154 : 186;
    ctx.font = `900 ${monoFontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = count >= 5 ? 3 : 4;
    ctx.strokeStyle = '#FFFFFF';
    const startInitY = HEIGHT / 2 - 24 - ((count - 1) * stepY) / 2;
    verticalLetters.forEach((letter, idx) => {
      ctx.strokeText(letter, colCenterX, startInitY + idx * stepY);
    });
  }
  ctx.restore();

  // Bottom-Start DentStory Dossier Signature Plate (carbon-glass + burnt-orange left bar)
  const isArDoc = /[\u0600-\u06FF]/.test(docName);
  const plateDocText = isArDoc ? docName : docName.toUpperCase();
  ctx.save();
  ctx.font = 'bold 21px sans-serif';
  const plateW = Math.min(332, Math.max(210, ctx.measureText(plateDocText).width + 44));
  const plateH = 74;
  const plateX = 48;
  const plateY = HEIGHT - 122;

  ctx.fillStyle = 'rgba(9, 9, 11, 0.84)';
  roundRect(ctx, plateX, plateY, plateW, plateH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Crisp #EA580C burnt-orange left accent bar
  ctx.fillStyle = '#EA580C';
  roundRect(ctx, plateX, plateY, 5, plateH, 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(plateDocText, plateX + 18, plateY + 14, plateW - 30);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.60)';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('DENTSTORY', plateX + 18, plateY + 44);
  ctx.restore();

  // End Column (~62% width): 3 Stacked Square Frames + Rotated Stage Labels + HUD Crosshairs
  const sqSize = 356;
  const frameX = WIDTH - sqSize - 62;
  const startY = 84;
  const gapY = 54;
  const finalHudIdx = loadedFrames.some(Boolean)
    ? loadedFrames.reduce((last, img, i) => (img ? i : last), 0)
    : 2;

  for (let i = 0; i < 3; i++) {
    const fy = startY + i * (sqSize + gapY);
    const isFinalHud = i === finalHudIdx;

    // Rotated vertical white stage label beside inner-left edge of each frame
    ctx.save();
    ctx.translate(frameX - 28, fy + sqSize / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isFinalHud ? '#FFFFFF' : 'rgba(255, 255, 255, 0.88)';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(stepLabels[i] || '', 0, 0);
    ctx.restore();

    // Square Clinical / Radiograph Photo Frame
    drawImageCover(ctx, loadedFrames[i], frameX, fy, sqSize, sqSize, 12, {
      filter: 'grayscale(100%) contrast(125%)',
      placeholderText: 'DX',
      bgColor: '#18181B',
    });
    ctx.strokeStyle = isFinalHud ? 'rgba(234, 88, 12, 0.72)' : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = isFinalHud ? 3 : 2.5;
    roundRect(ctx, frameX, fy, sqSize, sqSize, 12);
    ctx.stroke();

    if (isFinalHud) {
      drawCornerViewfinderBrackets(ctx, frameX, fy, sqSize, sqSize, {
        color: '#EA580C',
        armLen: 22,
        lineWidth: 3,
        inset: 14,
      });
    }
  }
}

// ─────────────────────────────────────────────────────────────────
// Template 4: classic (Standard Clinical Showcase Poster)
// ─────────────────────────────────────────────────────────────────
function renderClassic({
  ctx,
  WIDTH,
  HEIGHT,
  caseData,
  docName,
  clinicName,
  treatment,
  beforeImg,
  afterImg,
  coverImg,
  hasBeforeAfter,
  isArabic,
}) {
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = '#2563EB';
  roundRect(ctx, 50, 50, 200, 38, 19);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(treatment.toUpperCase(), 150, 75);

  ctx.textAlign = isArabic ? 'right' : 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 44px sans-serif';
  const titleX = isArabic ? WIDTH - 50 : 50;
  drawWrappedAlignedText(ctx, caseData.title || 'Clinical Case Study', titleX, 145, WIDTH - 100, 52, 2);

  const mediaY = 235;
  const mediaH = 900;
  const mediaW = WIDTH - 100;

  if (hasBeforeAfter) {
    const halfW = (mediaW - 20) / 2;
    const beforeCap = getPhotoCaption(caseData, caseData.beforeImage, 0) || 'BEFORE';
    const afterCap = getPhotoCaption(caseData, caseData.afterImage, 1) || 'AFTER';

    drawImageCover(ctx, beforeImg, 50, mediaY, halfW, mediaH, 16);
    ctx.save();
    ctx.font = 'bold 16px sans-serif';
    const bPillW = Math.min(halfW - 40, Math.max(110, ctx.measureText(beforeCap).width + 32));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    roundRect(ctx, 70, mediaY + 20, bPillW, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(beforeCap, 70 + bPillW / 2, mediaY + 38, bPillW - 16);
    ctx.restore();

    drawImageCover(ctx, afterImg, 50 + halfW + 20, mediaY, halfW, mediaH, 16);
    ctx.save();
    ctx.font = 'bold 16px sans-serif';
    const aPillW = Math.min(halfW - 40, Math.max(110, ctx.measureText(afterCap).width + 32));
    ctx.fillStyle = '#2563EB';
    roundRect(ctx, 50 + halfW + 40, mediaY + 20, aPillW, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(afterCap, 50 + halfW + 40 + aPillW / 2, mediaY + 38, aPillW - 16);
    ctx.restore();
  } else {
    drawImageCover(ctx, coverImg, 50, mediaY, mediaW, mediaH, 16);
    const coverCap = getPhotoCaption(
      caseData,
      caseData.coverImage || caseData.selectedImages?.[0],
      0,
    );
    if (coverCap) {
      ctx.save();
      ctx.font = 'bold 18px sans-serif';
      const cPillW = Math.min(mediaW - 40, Math.max(140, ctx.measureText(coverCap).width + 36));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
      roundRect(ctx, 74, mediaY + mediaH - 64, cPillW, 42, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(coverCap, 74 + cPillW / 2, mediaY + mediaH - 43, cPillW - 20);
      ctx.restore();
    }
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(docName, 50, HEIGHT - 90);

  if (clinicName) {
    ctx.font = 'normal 18px sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(clinicName, 50, HEIGHT - 60);
  }
}
