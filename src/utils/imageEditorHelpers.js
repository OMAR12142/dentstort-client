export const IMAGE_EDITOR_ASPECTS = {
  free: null,
  '4:3': 4 / 3,
  '1:1': 1,
  '16:9': 16 / 9,
};

export function getTransformedDimensions(naturalWidth, naturalHeight, rotation = 0) {
  const normRot = ((rotation % 360) + 360) % 360;
  const swapped = normRot === 90 || normRot === 270;
  return {
    width: Math.max(1, swapped ? naturalHeight : naturalWidth),
    height: Math.max(1, swapped ? naturalWidth : naturalHeight),
  };
}

export function computeInitialCropRect(imgW, imgH, aspectKey = 'free') {
  const width = Math.max(1, Math.round(imgW));
  const height = Math.max(1, Math.round(imgH));
  const ratio = IMAGE_EDITOR_ASPECTS[aspectKey] || null;
  if (!ratio) {
    return { x: 0, y: 0, w: width, h: height };
  }

  let cropW = width;
  let cropH = Math.round(width / ratio);
  if (cropH > height) {
    cropH = height;
    cropW = Math.round(height * ratio);
  }
  cropW = Math.max(1, Math.min(width, cropW));
  cropH = Math.max(1, Math.min(height, cropH));

  return {
    x: Math.round((width - cropW) / 2),
    y: Math.round((height - cropH) / 2),
    w: cropW,
    h: cropH,
  };
}

export function clampCropRect(rect, imgW, imgH, minSize = 32) {
  const maxW = Math.max(1, Math.round(imgW));
  const maxH = Math.max(1, Math.round(imgH));
  const effectiveMinW = Math.min(minSize, maxW);
  const effectiveMinH = Math.min(minSize, maxH);

  let w = Math.max(effectiveMinW, Math.min(maxW, Math.round(rect.w)));
  let h = Math.max(effectiveMinH, Math.min(maxH, Math.round(rect.h)));
  let x = Math.max(0, Math.min(maxW - w, Math.round(rect.x)));
  let y = Math.max(0, Math.min(maxH - h, Math.round(rect.y)));

  return { x, y, w, h };
}

export function moveCropRect(startRect, dx, dy, imgW, imgH) {
  const maxX = Math.max(0, imgW - startRect.w);
  const maxY = Math.max(0, imgH - startRect.h);
  return {
    ...startRect,
    x: Math.round(Math.max(0, Math.min(maxX, startRect.x + dx))),
    y: Math.round(Math.max(0, Math.min(maxY, startRect.y + dy))),
  };
}

export function resizeCropRect(
  startRect,
  handle,
  dx,
  dy,
  imgW,
  imgH,
  aspectRatio = null,
  minSize = 40
) {
  const effMin = Math.min(minSize, imgW, imgH);
  let left = startRect.x;
  let top = startRect.y;
  let right = startRect.x + startRect.w;
  let bottom = startRect.y + startRect.h;

  const hasW = handle.includes('w');
  const hasE = handle.includes('e');
  const hasN = handle.includes('n');
  const hasS = handle.includes('s');

  if (hasW) left = Math.max(0, Math.min(right - effMin, left + dx));
  if (hasE) right = Math.min(imgW, Math.max(left + effMin, right + dx));
  if (hasN) top = Math.max(0, Math.min(bottom - effMin, top + dy));
  if (hasS) bottom = Math.min(imgH, Math.max(top + effMin, bottom + dy));

  let w = right - left;
  let h = bottom - top;

  if (aspectRatio && aspectRatio > 0) {
    const useWidthDriver =
      hasE || hasW
        ? !hasN && !hasS
          ? true
          : Math.abs(dx) >= Math.abs(dy)
        : false;

    if (useWidthDriver) {
      h = Math.round(w / aspectRatio);
      if (h < effMin) {
        h = effMin;
        w = Math.round(h * aspectRatio);
      }
      if (hasN && !hasS) {
        top = bottom - h;
        if (top < 0) {
          top = 0;
          h = bottom;
          w = Math.round(h * aspectRatio);
        }
      } else {
        if (top + h > imgH) {
          h = imgH - top;
          w = Math.round(h * aspectRatio);
        }
      }
      if (hasW && !hasE) {
        left = right - w;
      } else {
        right = left + w;
      }
    } else {
      w = Math.round(h * aspectRatio);
      if (w < effMin) {
        w = effMin;
        h = Math.round(w / aspectRatio);
      }
      if (hasW && !hasE) {
        left = right - w;
        if (left < 0) {
          left = 0;
          w = right;
          h = Math.round(w / aspectRatio);
        }
      } else {
        if (left + w > imgW) {
          w = imgW - left;
          h = Math.round(w / aspectRatio);
        }
      }
      if (hasN && !hasS) {
        top = bottom - h;
      } else {
        bottom = top + h;
      }
    }
  }

  return clampCropRect(
    { x: left, y: top, w, h },
    imgW,
    imgH,
    effMin
  );
}

/**
 * Exports the edited HTMLImageElement to a File via offscreen HTML5 <canvas>,
 * capping the longest output edge at `maxEdge` (default 2048px).
 */
export async function exportEditedImageFile({
  image,
  originalFile,
  cropRect,
  rotation = 0,
  flipH = false,
  flipV = false,
  brightness = 100,
  contrast = 100,
  maxEdge = 2048,
}) {
  const { width: transformedW, height: transformedH } = getTransformedDimensions(
    image.naturalWidth,
    image.naturalHeight,
    rotation
  );

  const safeCrop = clampCropRect(
    cropRect || { x: 0, y: 0, w: transformedW, h: transformedH },
    transformedW,
    transformedH,
    1
  );

  const longestSide = Math.max(safeCrop.w, safeCrop.h, 1);
  const scaleFactor = Math.min(1, maxEdge / longestSide);
  const outW = Math.max(1, Math.round(safeCrop.w * scaleFactor));
  const outH = Math.max(1, Math.round(safeCrop.h * scaleFactor));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');

  ctx.save();
  if ('filter' in ctx && (brightness !== 100 || contrast !== 100)) {
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
  }
  ctx.scale(scaleFactor, scaleFactor);
  ctx.translate(-safeCrop.x, -safeCrop.y);
  ctx.translate(transformedW / 2, transformedH / 2);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  ctx.restore();

  const outMime =
    originalFile?.type === 'image/png' || originalFile?.type === 'image/webp'
      ? originalFile.type
      : 'image/jpeg';

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, outMime, outMime === 'image/png' ? undefined : 0.92)
  );

  canvas.width = 0;
  canvas.height = 0;

  if (!blob) {
    throw new Error('Failed to export edited image');
  }

  return new File([blob], originalFile?.name || 'edited-image.jpg', {
    type: outMime,
    lastModified: Date.now(),
  });
}
