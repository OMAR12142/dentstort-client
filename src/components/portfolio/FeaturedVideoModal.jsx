import { useEffect } from 'react';
import { Film, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

function formatVideoDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * FeaturedVideoModal — DentStory dark cinema modal player for the portfolio's Featured Video.
 * Mounts the <video> element strictly while open so playback stops cleanly on close.
 */
export default function FeaturedVideoModal({ isOpen, onClose, video }) {
  const { t, i18n } = useTranslation('portfolio');
  const isRtl = i18n.language?.startsWith('ar');

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !video?.url) {
    return null;
  }

  const displayTitle =
    (typeof video.title === 'string' && video.title.trim()) ||
    t('featuredVideo.defaultCardTitle', 'Featured Clinical Video');
  const durationLabel = video.duration > 0 ? formatVideoDuration(video.duration) : '';

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={() => onClose?.()}
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-4xl w-full rounded-2xl bg-[#0D131D] border border-white/10 shadow-2xl overflow-hidden text-white"
      >
        {/* Cinema Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2589F5]/15 text-[#60A5FA] border border-[#2589F5]/30 text-[11px] font-bold shrink-0">
              <Film size={12} className="shrink-0" />
              <span>{t('featuredVideo.modalBadge', 'Featured Video')}</span>
            </span>

            <h3 className="text-sm sm:text-base font-bold text-white truncate">
              {displayTitle}
            </h3>

            {durationLabel && (
              <span
                dir="ltr"
                className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-white/10 text-slate-200 text-[11px] font-mono font-bold tabular-nums border border-white/10 shrink-0"
              >
                {durationLabel}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onClose?.()}
            aria-label={t('public.close', 'Close')}
            title={t('public.close', 'Close')}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Large Responsive Video Player */}
        <div className="w-full aspect-video max-h-[75vh] bg-black flex items-center justify-center">
          <video
            src={video.url}
            poster={video.posterUrl || undefined}
            controls
            autoPlay
            playsInline
            className="w-full h-full max-h-[75vh] object-contain bg-black"
          />
        </div>
      </div>
    </div>
  );
}
