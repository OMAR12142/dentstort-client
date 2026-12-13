import { ArrowRight, Film, Play, Star, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SafeImage from './SafeImage';
import { getPortfolioTheme } from '../../utils/portfolioTheme';
import { formatDoctorDisplayName } from '../../utils/portfolioFormatters';
import { useThemeStore } from '../../store/themeStore';

function formatVideoDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * FeaturedVideoCard — Renders the portfolio's single Featured Video as card #1
 * inside PublicCaseShowcase using a static poster thumbnail (no inline <video>).
 */
export default function FeaturedVideoCard({
  video,
  onOpen,
  showcaseStyle = 'classic',
  dentistName = '',
  theme: passedTheme = null,
}) {
  const { t, i18n } = useTranslation('portfolio');
  const isArabic = i18n.language?.startsWith('ar');
  const isDark = useThemeStore((s) => s.isDark);
  const theme = passedTheme || getPortfolioTheme(showcaseStyle, isDark);

  if (!video?.url || video.isVisible === false) {
    return null;
  }

  const isPortrait =
    Number(video.height) > Number(video.width) && Number(video.width) > 0;
  const durationLabel = video.duration > 0 ? formatVideoDuration(video.duration) : '';
  const displayTitle =
    (typeof video.title === 'string' && video.title.trim()) ||
    t('featuredVideo.defaultCardTitle', 'Featured Clinical Video');
  const formattedDoctor = dentistName ? formatDoctorDisplayName(dentistName, isArabic) : '';

  return (
    <div className="h-full">
      <button
        type="button"
        onClick={() => onOpen?.(video)}
        aria-label={t('featuredVideo.playAriaLabel', {
          title: displayTitle,
        })}
        className={`flex flex-col h-full w-full text-start ${theme.cardBg} rounded-xl sm:rounded-2xl overflow-hidden ${theme.cardHover} shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
      >
        {/* 4:3 Static Cover Frame matching PublicCaseCard */}
        <div className={`aspect-[4/3] relative overflow-hidden ${theme.mediaBg} w-full shrink-0`}>
          {video.posterUrl ? (
            isPortrait ? (
              <>
                <SafeImage
                  src={video.posterUrl}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-45"
                  fallback={<div className="w-full h-full bg-slate-900" />}
                />
                <div className="relative z-10 w-full h-full flex items-center justify-center bg-black/25">
                  <SafeImage
                    src={video.posterUrl}
                    alt={displayTitle}
                    className="h-full max-w-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    fallback={<Film size={34} className="text-white/40" />}
                    fallbackClassName="w-full h-full flex items-center justify-center bg-slate-900"
                  />
                </div>
              </>
            ) : (
              <SafeImage
                src={video.posterUrl}
                alt={displayTitle}
                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                fallback={<Film size={34} className="text-white/40" />}
                fallbackClassName="w-full h-full flex items-center justify-center bg-slate-900"
              />
            )
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 flex items-center justify-center">
              <Film size={36} className="text-white/25" />
            </div>
          )}

          {/* Subtle Dark Vignette */}
          <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-black/55 via-black/15 to-black/25" />

          {/* Top Badges Row: Featured + Video + Duration */}
          <div className="pointer-events-none absolute top-1.5 sm:top-2.5 inset-x-1.5 sm:inset-x-2.5 z-20 flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 min-w-0">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-[#2589F5] text-white shadow-sm shrink-0">
                <Star size={10} className="fill-current shrink-0 sm:w-3 sm:h-3" />
                <span className="hidden sm:inline">{t('cases.featured', 'Featured')}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold ${
                  !isArabic ? 'uppercase tracking-wide' : ''
                } bg-black/65 text-white border border-white/15 backdrop-blur-md shadow-sm truncate`}
              >
                <Film size={10} className="shrink-0 sm:w-3 sm:h-3" />
                <span className="truncate">{t('featuredVideo.badge', 'Video')}</span>
              </span>
            </div>

            {durationLabel && (
              <span
                dir="ltr"
                className="px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-full text-[10px] sm:text-xs font-mono font-bold tabular-nums bg-black/70 text-white border border-white/15 backdrop-blur-md shadow-sm shrink-0"
              >
                {durationLabel}
              </span>
            )}
          </div>

          {/* Centered Glassmorphic Play Button */}
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-full bg-white/95 text-[#2589F5] shadow-lg group-hover:scale-105 transition-transform duration-200 flex items-center justify-center">
              <Play className="w-4 h-4 sm:w-6 sm:h-6 ms-0.5" fill="currentColor" />
            </div>
          </div>
        </div>

        {/* Footer matching PublicCaseCard body & bottom action bar */}
        <div className="p-2.5 sm:p-4 flex flex-col flex-1 w-full">
          <div className="mb-2 sm:mb-3">
            <h3
              className={`font-semibold sm:font-bold text-xs sm:text-base ${theme.textPrimary} ${theme.cardLinkHover} transition-colors line-clamp-2 break-words leading-snug`}
            >
              {displayTitle}
            </h3>
            {formattedDoctor && (
              <p className={`hidden sm:block mt-1.5 text-sm ${theme.textMuted} line-clamp-1`}>
                {formattedDoctor}
              </p>
            )}
          </div>

          <div
            className={`mt-auto pt-2 sm:pt-3 border-t ${theme.hairlineBorder} flex items-center justify-between gap-1.5 sm:gap-2`}
          >
            <span className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-bold ${theme.accentBadge} truncate`}>
              <Video size={11} className="shrink-0" />
              <span className="truncate">{t('featuredVideo.publicBadge', 'Clinical Video')}</span>
            </span>

            <span
              className={`inline-flex items-center gap-0.5 sm:gap-1 text-[10px] sm:text-xs font-bold ${theme.textSecondary} ${theme.cardLinkHover} transition-colors shrink-0`}
            >
              <span className="hidden sm:inline">{t('featuredVideo.watchCta', 'Watch Video')}</span>
              <span className="sm:hidden">{t('featuredVideo.badge', 'Video')}</span>
              <ArrowRight
                size={12}
                className="group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 rtl:rotate-180 transition-transform shrink-0"
              />
            </span>
          </div>
        </div>
      </button>
    </div>
  );
}
