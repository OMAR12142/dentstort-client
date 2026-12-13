import { useState, useEffect } from 'react';
import { X, Download, Loader2, Sparkles, Check, Image as ImageIcon, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { usePlan } from '../../hooks/usePlan';
import { renderCasePosterDataUrl, exportCasePoster } from '../../utils/exportCasePoster';

const POSTER_STYLES = [
  { id: 'classic', fallbackLabel: 'Clinical Classic', key: 'editor.styleClassic' },
  { id: 'surgical-filmstrip', fallbackLabel: 'Surgical Filmstrip', key: 'editor.styleFilmstrip' },
  { id: 'radiograph-split', fallbackLabel: 'Radiograph Split', key: 'editor.styleRadiograph' },
  { id: 'clinical-signature', fallbackLabel: 'Clinical Signature', key: 'editor.styleSignature' },
];

/**
 * CasePosterPreviewModal — Interactive live preview of the 1080x1350 (4:5) social media PNG poster.
 * Supports switching styles on the fly, applying a style back to a draft case form, and 1-click download.
 */
export default function CasePosterPreviewModal({
  isOpen,
  onClose,
  caseData,
  initialStyle = 'classic',
  dentistName = '',
  clinicName = '',
  onApplyStyle = null,
}) {
  const { t, i18n } = useTranslation(['portfolio', 'subscription']);
  const isArabic = i18n.language?.startsWith('ar');
  const { can, openUpgradeModal } = usePlan();
  const canDownloadPoster = can('allowPosterDownload');

  const resolvedInitial =
    initialStyle && initialStyle !== 'inherit' ? initialStyle : 'classic';

  const [previewStyle, setPreviewStyle] = useState(resolvedInitial);
  const [posterResult, setPosterResult] = useState(null);
  const [isRendering, setIsRendering] = useState(false);
  const [renderError, setRenderError] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  // Sync style when modal opens
  useEffect(() => {
    if (isOpen) {
      setPreviewStyle(
        initialStyle && initialStyle !== 'inherit' ? initialStyle : 'classic'
      );
    }
  }, [isOpen, initialStyle]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Render live 1080x1350 canvas preview whenever inputs or style change
  useEffect(() => {
    if (!isOpen || !caseData) return;
    let cancelled = false;
    setIsRendering(true);
    setRenderError(false);

    renderCasePosterDataUrl({
      caseData,
      dentistName,
      clinicName,
      style: previewStyle,
      isArabic,
    })
      .then((res) => {
        if (!cancelled) {
          setPosterResult(res);
          setIsRendering(false);
        }
      })
      .catch((err) => {
        console.error('Poster preview render failed:', err);
        if (!cancelled) {
          setRenderError(true);
          setIsRendering(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, caseData, dentistName, clinicName, previewStyle, isArabic]);

  if (!isOpen || !caseData) return null;

  const handleDownload = async () => {
    if (isDownloading || isRendering) return;
    setIsDownloading(true);
    try {
      if (posterResult?.blob) {
        const url = URL.createObjectURL(posterResult.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = posterResult.fileName || `dentstory-poster-${previewStyle}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      } else {
        await exportCasePoster({
          caseData,
          dentistName,
          clinicName,
          style: previewStyle,
          isArabic,
        });
      }
      toast.success(t('public.posterGenerated', 'Social poster exported successfully!'));
    } catch {
      toast.error(t('public.posterFailed', 'Failed to generate social poster.'));
    } finally {
      setIsDownloading(false);
    }
  };

  const handleApplyAndClose = () => {
    if (typeof onApplyStyle === 'function') {
      onApplyStyle(previewStyle);
      toast.success(t('editor.posterStyleApplied', 'Poster style applied to case'));
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="poster-preview-modal-title"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm cursor-pointer"
      />

      {/* Modal Container */}
      <div className="relative z-10 w-full max-w-3xl max-h-[92dvh] bg-base-200 text-base-content border border-neutral-light rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-neutral-light bg-base-100/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <Sparkles size={16} />
            </div>
            <div className="min-w-0">
              <h3
                id="poster-preview-modal-title"
                className="font-bold text-sm sm:text-base text-base-content truncate"
              >
                {t('editor.posterPreviewTitle', 'Live Social Poster Preview')}
              </h3>
              <p className="text-[11px] text-base-content/60 truncate">
                {t('editor.posterPreviewSubtitle', '1080×1350 px (4:5 Instagram & Facebook ratio)')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-neutral-light hover:bg-base-100 transition-colors text-base-content/70 hover:text-base-content cursor-pointer shrink-0"
            aria-label={t('public.close', 'Close')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Interactive Template Switcher Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-neutral-light bg-base-100/40 shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-max">
            {POSTER_STYLES.map((st) => {
              const isSelected = previewStyle === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setPreviewStyle(st.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-primary text-primary-content border-primary shadow-sm shadow-primary/20'
                      : 'bg-base-100 text-base-content/75 border-neutral-light hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {isSelected && <Check size={12} strokeWidth={3} />}
                  <span>{t(st.key, st.fallbackLabel)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live 4:5 Poster Preview Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-base-300/30 flex flex-col items-center justify-center min-h-[260px] gap-3">
          {!canDownloadPoster && (
            <div className="w-full max-w-md rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:text-amber-300 text-center">
              {t('subscription:gates.previewAllowedNote')}
            </div>
          )}
          {isRendering ? (
            <div className="aspect-[4/5] w-full max-w-[340px] sm:max-w-[380px] rounded-xl bg-base-100 border border-neutral-light shadow-inner flex flex-col items-center justify-center gap-3 p-6 text-center">
              <Loader2 size={28} className="animate-spin text-primary" />
              <p className="text-xs font-bold text-base-content/70">
                {t('editor.generatingPoster', 'Rendering 4:5 poster...')}
              </p>
            </div>
          ) : renderError || !posterResult?.dataUrl ? (
            <div className="aspect-[4/5] w-full max-w-[340px] sm:max-w-[380px] rounded-xl bg-base-100 border border-neutral-light flex flex-col items-center justify-center gap-2 p-6 text-center">
              <ImageIcon size={28} className="text-base-content/30" />
              <p className="text-xs font-semibold text-base-content/60">
                {t('public.posterFailed', 'Failed to generate social poster.')}
              </p>
            </div>
          ) : (
            <div className="relative flex items-center justify-center w-full">
              <img
                src={posterResult.dataUrl}
                alt={caseData.title || 'Social Poster Preview'}
                className="max-h-[54vh] sm:max-h-[58vh] w-auto max-w-full aspect-[4/5] object-contain rounded-xl shadow-2xl border border-neutral-light/80 bg-[#0D0F12]"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-neutral-light bg-base-100/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-base-content/70 hover:text-base-content hover:bg-base-200 transition-colors cursor-pointer"
          >
            {t('public.close', 'Close')}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {typeof onApplyStyle === 'function' && previewStyle !== resolvedInitial && (
              <button
                type="button"
                onClick={handleApplyAndClose}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-base-100 border border-primary/40 text-primary hover:bg-primary/10 transition-colors cursor-pointer"
              >
                <Check size={14} />
                <span>{t('editor.applyPosterStyle', 'Use This Style')}</span>
              </button>
            )}

            {!canDownloadPoster ? (
              <button
                type="button"
                onClick={() =>
                  openUpgradeModal({
                    defaultPlan: 'pro',
                    triggerFeature: 'allowPosterDownload',
                  })
                }
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold bg-primary text-primary-content hover:bg-primary/90 shadow-lg shadow-primary/20 transition-all cursor-pointer"
              >
                <Lock size={14} />
                <span>{t('subscription:gates.unlockPosterDownload')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDownload}
                disabled={isRendering || isDownloading}
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold bg-primary text-primary-content hover:bg-primary/90 shadow-lg shadow-primary/20 transition-all cursor-pointer disabled:opacity-50"
              >
                {isDownloading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                <span>{t('editor.downloadPosterDimensions', 'Download PNG (1080×1350)')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
