import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Contrast,
  Crop,
  FlipHorizontal2,
  FlipVertical2,
  Loader2,
  RotateCcw,
  RotateCw,
  SkipForward,
  Sun,
  Upload,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../Modal';
import {
  IMAGE_EDITOR_ASPECTS,
  computeInitialCropRect,
  exportEditedImageFile,
  getTransformedDimensions,
  moveCropRect,
  resizeCropRect,
} from '../../utils/imageEditorHelpers';

const ASPECT_OPTIONS = [
  { id: 'free', labelKey: 'imageEditor.aspectFree', fallback: 'Free' },
  { id: '4:3', labelKey: 'imageEditor.aspect43', fallback: '4:3' },
  { id: '1:1', labelKey: 'imageEditor.aspect11', fallback: '1:1' },
  { id: '16:9', labelKey: 'imageEditor.aspect169', fallback: '16:9' },
];

const CROP_HANDLES = [
  { id: 'nw', className: '-top-1.5 -left-1.5 cursor-nwse-resize' },
  { id: 'n', className: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
  { id: 'ne', className: '-top-1.5 -right-1.5 cursor-nesw-resize' },
  { id: 'e', className: 'top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize' },
  { id: 'se', className: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
  { id: 's', className: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
  { id: 'sw', className: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
  { id: 'w', className: 'top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize' },
];

function drawOrientedPreviewCanvas(canvas, img, rotation, flipH, flipV) {
  if (!canvas || !img || !img.naturalWidth) return;
  const { width: tW, height: tH } = getTransformedDimensions(
    img.naturalWidth,
    img.naturalHeight,
    rotation
  );
  const scale = Math.min(1, 1080 / Math.max(tW, tH));
  const cW = Math.max(1, Math.round(tW * scale));
  const cH = Math.max(1, Math.round(tH * scale));

  canvas.width = cW;
  canvas.height = cH;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, cW, cH);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(tW / 2, tH / 2);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();
}

function ImageEditorContent({
  files,
  defaultAspect = 'free',
  isProcessing = false,
  onConfirm,
  onClose,
}) {
  const { t, i18n } = useTranslation(['common']);
  const isArabic = i18n.language?.startsWith('ar');

  const [activeIdx, setActiveIdx] = useState(0);
  const [results, setResults] = useState(() => files.map((f) => f));
  const [editedFlags, setEditedFlags] = useState(() => files.map(() => false));

  const [aspectKey, setAspectKey] = useState(defaultAspect || 'free');
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [imgDims, setImgDims] = useState({ width: 0, height: 0 });
  const [cropRect, setCropRect] = useState(null);
  const [exporting, setExporting] = useState(false);

  const sourceLoaderImgRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const stageBoxRef = useRef(null);
  const dragSessionRef = useRef(null);

  const activeFile = files[activeIdx] || files[0];
  const totalFiles = files.length;
  const isMulti = totalFiles > 1;
  const { width: transformedW, height: transformedH } = getTransformedDimensions(
    imgDims.width,
    imgDims.height,
    rotation
  );

  const resetTransformState = useCallback(
    (naturalW, naturalH) => {
      setRotation(0);
      setFlipH(false);
      setFlipV(false);
      setBrightness(100);
      setContrast(100);
      setAspectKey(defaultAspect || 'free');
      setImgDims({ width: naturalW, height: naturalH });
      setCropRect(computeInitialCropRect(naturalW, naturalH, defaultAspect || 'free'));
    },
    [defaultAspect]
  );

  // Load current activeFile strictly via ref + URL.revokeObjectURL cleanup
  useEffect(() => {
    const imgEl = sourceLoaderImgRef.current;
    if (!activeFile || !imgEl) return undefined;
    const url = URL.createObjectURL(activeFile);
    imgEl.src = url;
    return () => {
      imgEl.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [activeFile]);

  // Redraw preview canvas whenever image orientation changes
  useEffect(() => {
    const imgEl = sourceLoaderImgRef.current;
    const canvas = previewCanvasRef.current;
    if (!imgEl || !canvas || !imgDims.width) return;
    drawOrientedPreviewCanvas(canvas, imgEl, rotation, flipH, flipV);
  }, [imgDims.width, imgDims.height, rotation, flipH, flipV]);

  const handleLoaderImageLoad = () => {
    const imgEl = sourceLoaderImgRef.current;
    if (!imgEl || !imgEl.naturalWidth) return;
    resetTransformState(imgEl.naturalWidth, imgEl.naturalHeight);
    drawOrientedPreviewCanvas(
      previewCanvasRef.current,
      imgEl,
      0,
      false,
      false
    );
  };

  const handleAspectChange = (nextAspect) => {
    setAspectKey(nextAspect);
    if (transformedW > 0 && transformedH > 0) {
      setCropRect(computeInitialCropRect(transformedW, transformedH, nextAspect));
    }
  };

  const handleRotate = (deltaDeg) => {
    if (!imgDims.width) return;
    const nextRot = ((rotation + deltaDeg) % 360 + 360) % 360;
    const { width: nextW, height: nextH } = getTransformedDimensions(
      imgDims.width,
      imgDims.height,
      nextRot
    );
    setRotation(nextRot);
    setCropRect(computeInitialCropRect(nextW, nextH, aspectKey));
  };

  const handleResetAll = () => {
    if (!imgDims.width) return;
    resetTransformState(imgDims.width, imgDims.height);
  };

  // Pointer drag / resize on crop box (LTR coordinates matching preview canvas)
  const beginDrag = (e, mode, handle = '') => {
    if (!cropRect || !stageBoxRef.current || exporting || isProcessing) return;
    e.preventDefault();
    e.stopPropagation();
    const boxRect = stageBoxRef.current.getBoundingClientRect();
    if (!boxRect.width || !boxRect.height) return;

    dragSessionRef.current = {
      mode,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCrop: cropRect,
      scaleX: transformedW / boxRect.width,
      scaleY: transformedH / boxRect.height,
      pointerId: e.pointerId,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
  };

  const handlePointerMove = (e) => {
    const session = dragSessionRef.current;
    if (!session) return;
    const dx = (e.clientX - session.startClientX) * session.scaleX;
    const dy = (e.clientY - session.startClientY) * session.scaleY;

    if (session.mode === 'move') {
      setCropRect(moveCropRect(session.startCrop, dx, dy, transformedW, transformedH));
    } else if (session.mode === 'resize') {
      const ratio = IMAGE_EDITOR_ASPECTS[aspectKey] || null;
      setCropRect(
        resizeCropRect(
          session.startCrop,
          session.handle,
          dx,
          dy,
          transformedW,
          transformedH,
          ratio
        )
      );
    }
  };

  const endDrag = () => {
    dragSessionRef.current = null;
  };

  const isDirty = (() => {
    if (!cropRect || !imgDims.width) return false;
    const defaultCrop = computeInitialCropRect(imgDims.width, imgDims.height, 'free');
    const cropped =
      cropRect.x !== 0 ||
      cropRect.y !== 0 ||
      cropRect.w !== defaultCrop.w ||
      cropRect.h !== defaultCrop.h;
    return (
      cropped ||
      rotation !== 0 ||
      flipH ||
      flipV ||
      brightness !== 100 ||
      contrast !== 100
    );
  })();

  const advanceOrFinish = (nextResults, nextFlags) => {
    if (activeIdx < totalFiles - 1) {
      setResults(nextResults);
      setEditedFlags(nextFlags);
      setActiveIdx((prev) => prev + 1);
    } else {
      onConfirm(nextResults);
    }
  };

  const handleSkipCurrent = () => {
    if (exporting || isProcessing) return;
    const nextResults = [...results];
    nextResults[activeIdx] = activeFile;
    const nextFlags = [...editedFlags];
    nextFlags[activeIdx] = false;
    advanceOrFinish(nextResults, nextFlags);
  };

  const handleSaveCurrent = async () => {
    if (exporting || isProcessing || !sourceLoaderImgRef.current?.naturalWidth) return;
    setExporting(true);
    try {
      const outputFile = isDirty
        ? await exportEditedImageFile({
            image: sourceLoaderImgRef.current,
            originalFile: activeFile,
            cropRect,
            rotation,
            flipH,
            flipV,
            brightness,
            contrast,
          })
        : activeFile;

      const nextResults = [...results];
      nextResults[activeIdx] = outputFile;
      const nextFlags = [...editedFlags];
      nextFlags[activeIdx] = isDirty;
      advanceOrFinish(nextResults, nextFlags);
    } finally {
      setExporting(false);
    }
  };

  const cropLeftPct = transformedW > 0 && cropRect ? (cropRect.x / transformedW) * 100 : 0;
  const cropTopPct = transformedH > 0 && cropRect ? (cropRect.y / transformedH) * 100 : 0;
  const cropWidthPct = transformedW > 0 && cropRect ? (cropRect.w / transformedW) * 100 : 100;
  const cropHeightPct = transformedH > 0 && cropRect ? (cropRect.h / transformedH) * 100 : 100;

  return (
    <div className="space-y-4">
      {/* Hidden native image element used strictly as decode source */}
      <img
        ref={sourceLoaderImgRef}
        alt=""
        onLoad={handleLoaderImageLoad}
        className="hidden"
      />

      {/* Multi-Image Step Queue Strip */}
      {isMulti && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-base-100 border border-neutral-light">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold tabular-nums bg-primary/15 text-primary">
              {activeIdx + 1} / {totalFiles}
            </span>
            <span className="text-xs font-semibold text-base-content truncate max-w-[240px]">
              {activeFile?.name}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {files.map((f, idx) => (
              <span
                key={`${f.name}-${idx}`}
                className={`h-2 rounded-full transition-all ${
                  idx === activeIdx
                    ? 'w-5 bg-primary'
                    : editedFlags[idx]
                      ? 'w-2 bg-success'
                      : 'w-2 bg-base-content/25'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {/* High-Contrast Dark Canvas Crop Workspace (LTR coordinates) */}
      <div
        dir="ltr"
        className="relative w-full min-h-[260px] max-h-[380px] rounded-2xl bg-black/90 border border-neutral-light flex items-center justify-center p-4 overflow-hidden select-none touch-none"
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          ref={stageBoxRef}
          className="relative inline-block max-w-full max-h-[340px]"
          style={
            transformedW > 0 && transformedH > 0
              ? { aspectRatio: `${transformedW} / ${transformedH}` }
              : undefined
          }
        >
          <canvas
            ref={previewCanvasRef}
            style={{
              filter: `brightness(${brightness}%) contrast(${contrast}%)`,
            }}
            className="block max-w-full max-h-[340px] w-full h-full object-contain rounded-lg"
          />

          {/* Active Crop Frame & Rule-of-Thirds Overlay */}
          {cropRect && transformedW > 0 && (
            <>
              {/* Darkened outside vignette */}
              <div
                onPointerDown={(e) => beginDrag(e, 'move')}
                style={{
                  left: `${cropLeftPct}%`,
                  top: `${cropTopPct}%`,
                  width: `${cropWidthPct}%`,
                  height: `${cropHeightPct}%`,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.58)',
                }}
                className="absolute border-2 border-white/95 cursor-move z-10"
              >
                {/* Rule-of-thirds interior lines */}
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {[...Array(9)].map((_, idx) => (
                    <div key={idx} className="border border-white/25" />
                  ))}
                </div>

                {/* 8 Corner & Edge Drag Handles */}
                {CROP_HANDLES.map((h) => (
                  <div
                    key={h.id}
                    onPointerDown={(e) => beginDrag(e, 'resize', h.id)}
                    className={`absolute w-3.5 h-3.5 rounded-full bg-primary border-2 border-white shadow-md z-20 ${h.className}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Toolbar: Aspect Ratio Pills + Orientation Buttons + Brightness/Contrast */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-base-100 border border-neutral-light space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Aspect Ratio Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-base-content/70 me-1">
              <Crop size={13} className="text-primary" />
              <span>{t('imageEditor.aspectLabel', 'Crop')}:</span>
            </span>
            {ASPECT_OPTIONS.map((opt) => {
              const active = aspectKey === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={exporting || isProcessing}
                  onClick={() => handleAspectChange(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer tabular-nums ${
                    active
                      ? 'bg-primary text-primary-content border-primary shadow-sm'
                      : 'bg-base-200 text-base-content/75 border-neutral-light hover:border-primary/40'
                  }`}
                >
                  {t(opt.labelKey, opt.fallback)}
                </button>
              );
            })}
          </div>

          {/* Orientation Controls & Reset */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={exporting || isProcessing}
              onClick={() => handleRotate(-90)}
              className="p-2 rounded-lg bg-base-200 border border-neutral-light text-base-content hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
              title={t('imageEditor.rotateLeft', 'Rotate Left 90°')}
              aria-label={t('imageEditor.rotateLeft', 'Rotate Left 90°')}
            >
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              disabled={exporting || isProcessing}
              onClick={() => handleRotate(90)}
              className="p-2 rounded-lg bg-base-200 border border-neutral-light text-base-content hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
              title={t('imageEditor.rotateRight', 'Rotate Right 90°')}
              aria-label={t('imageEditor.rotateRight', 'Rotate Right 90°')}
            >
              <RotateCw size={15} />
            </button>
            <button
              type="button"
              disabled={exporting || isProcessing}
              onClick={() => setFlipH((prev) => !prev)}
              aria-pressed={flipH}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                flipH
                  ? 'bg-primary/15 border-primary text-primary'
                  : 'bg-base-200 border-neutral-light text-base-content hover:border-primary/40'
              }`}
              title={t('imageEditor.flipHorizontal', 'Mirror Flip Horizontal')}
              aria-label={t('imageEditor.flipHorizontal', 'Mirror Flip Horizontal')}
            >
              <FlipHorizontal2 size={15} />
            </button>
            <button
              type="button"
              disabled={exporting || isProcessing}
              onClick={() => setFlipV((prev) => !prev)}
              aria-pressed={flipV}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                flipV
                  ? 'bg-primary/15 border-primary text-primary'
                  : 'bg-base-200 border-neutral-light text-base-content hover:border-primary/40'
              }`}
              title={t('imageEditor.flipVertical', 'Flip Vertical')}
              aria-label={t('imageEditor.flipVertical', 'Flip Vertical')}
            >
              <FlipVertical2 size={15} />
            </button>

            <button
              type="button"
              disabled={exporting || isProcessing}
              onClick={handleResetAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-base-200 border border-neutral-light text-[11px] font-bold text-base-content/75 hover:text-base-content hover:border-primary/40 transition-colors cursor-pointer"
            >
              <span>{t('imageEditor.resetAll', 'Reset All')}</span>
            </button>
          </div>
        </div>

        {/* Brightness & Contrast Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-base-content/80">
              <span className="inline-flex items-center gap-1.5">
                <Sun size={13} className="text-amber-500" />
                <span>{t('imageEditor.brightness', 'Brightness')}</span>
              </span>
              <span dir="ltr" className="font-mono tabular-nums text-base-content/70">
                {brightness}%
              </span>
            </div>
            <input
              type="range"
              min={70}
              max={130}
              step={1}
              value={brightness}
              disabled={exporting || isProcessing}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="range range-xs range-primary w-full"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-base-content/80">
              <span className="inline-flex items-center gap-1.5">
                <Contrast size={13} className="text-primary" />
                <span>{t('imageEditor.contrast', 'Contrast')}</span>
              </span>
              <span dir="ltr" className="font-mono tabular-nums text-base-content/70">
                {contrast}%
              </span>
            </div>
            <input
              type="range"
              min={70}
              max={130}
              step={1}
              value={contrast}
              disabled={exporting || isProcessing}
              onChange={(e) => setContrast(Number(e.target.value))}
              className="range range-xs range-primary w-full"
            />
          </div>
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-[11px] font-mono tabular-nums text-base-content/55">
          {cropRect && transformedW > 0
            ? `${cropRect.w} × ${cropRect.h} px`
            : isArabic
              ? 'جاري التحميل...'
              : 'Loading...'}
        </span>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={exporting || isProcessing}
            onClick={onClose}
            className="btn btn-sm btn-ghost rounded-xl"
          >
            {t('actions.cancel', 'Cancel')}
          </button>

          <button
            type="button"
            disabled={exporting || isProcessing}
            onClick={handleSkipCurrent}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 transition-colors cursor-pointer disabled:opacity-50"
          >
            <SkipForward size={14} className="rtl:rotate-180" />
            <span>
              {isMulti
                ? t('imageEditor.skipKeepOriginal', 'Skip & Keep Original')
                : t('imageEditor.uploadOriginal', 'Upload Original (Skip Edit)')}
            </span>
          </button>

          <button
            type="button"
            disabled={exporting || isProcessing || !cropRect}
            onClick={handleSaveCurrent}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-primary text-primary-content hover:bg-primary/90 shadow-md shadow-primary/20 transition-all cursor-pointer disabled:opacity-50"
          >
            {exporting || isProcessing ? (
              <Loader2 size={15} className="animate-spin" />
            ) : activeIdx < totalFiles - 1 ? (
              <Check size={15} />
            ) : (
              <Upload size={15} />
            )}
            <span>
              {activeIdx < totalFiles - 1
                ? t('imageEditor.saveAndNext', 'Save & Next')
                : isMulti
                  ? t('imageEditor.saveAndUploadAll', {
                      count: totalFiles,
                      defaultValue: `Save & Upload All (${totalFiles})`,
                    })
                  : t('imageEditor.applyAndUpload', 'Apply & Upload')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ImageEditorModal({
  isOpen,
  files = [],
  defaultAspect = 'free',
  isProcessing = false,
  onConfirm,
  onClose,
}) {
  const { t } = useTranslation('common');
  const safeFiles = Array.isArray(files) ? files.filter(Boolean) : [];
  const queueKey = safeFiles.map((f) => `${f.name}-${f.size}-${f.lastModified}`).join('|');

  return (
    <Modal
      open={Boolean(isOpen && safeFiles.length > 0)}
      onClose={() => {
        if (!isProcessing) onClose?.();
      }}
      title={t('imageEditor.modalTitle', 'Edit Clinical Photo')}
      size="lg"
      zIndexClass="z-[110]"
    >
      {isOpen && safeFiles.length > 0 && (
        <ImageEditorContent
          key={queueKey}
          files={safeFiles}
          defaultAspect={defaultAspect}
          isProcessing={isProcessing}
          onConfirm={onConfirm}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
