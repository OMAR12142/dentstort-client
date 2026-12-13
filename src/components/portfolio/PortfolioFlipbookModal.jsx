import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileDown,
  LayoutGrid,
  Loader2,
  Mail,
  MapPin,
  Maximize2,
  Minimize2,
  Phone,
  Sparkles,
  User,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SafeImage from './SafeImage';
import WhatsAppIcon from '../WhatsAppIcon';
import {
  buildPortfolioContactLinks,
  formatDoctorDisplayName,
  translatePortfolioSpecialty,
} from '../../utils/portfolioFormatters';
import { getPortfolioTheme } from '../../utils/portfolioTheme';
import { getPortfolioFontConfig } from '../../utils/portfolioFonts';
import { useThemeStore } from '../../store/themeStore';

function collectCaseMedia(c, t) {
  if (!c) return { photos: [], hasBeforeAfter: false, beforeCaption: '', afterCaption: '' };
  const rawList =
    Array.isArray(c.selectedImages) && c.selectedImages.length > 0
      ? c.selectedImages
      : Array.isArray(c.images)
        ? c.images
        : [];

  const stepLabels = Array.isArray(c.stepLabels) ? c.stepLabels : [];
  const photos = rawList
    .map((img, idx) => {
      const url = typeof img === 'string' ? img : img?.url || '';
      const stepLabel = typeof stepLabels[idx] === 'string' ? stepLabels[idx].trim() : '';
      return {
        url,
        label:
          stepLabel ||
          (rawList.length === 2
            ? idx === 0
              ? t('public.beforeBadge', 'Before')
              : t('public.afterBadge', 'After')
            : `${t('flipbook.photoLabel', 'Photo')} ${idx + 1}`),
      };
    })
    .filter((item) => Boolean(item.url));

  if (photos.length === 0) {
    if (c.beforeImage) photos.push({ url: c.beforeImage, label: t('public.beforeBadge', 'Before') });
    if (c.afterImage && c.afterImage !== c.beforeImage) {
      photos.push({ url: c.afterImage, label: t('public.afterBadge', 'After') });
    }
    if (c.coverImage && photos.length === 0) {
      photos.push({ url: c.coverImage, label: t('flipbook.clinicalTag', 'Clinical') });
    }
  }

  const hasBeforeAfter =
    Boolean(c.beforeImage) &&
    Boolean(c.afterImage) &&
    c.beforeImage !== c.afterImage;

  const beforeIdx = rawList.indexOf(c.beforeImage);
  const afterIdx = rawList.indexOf(c.afterImage);
  const beforeCaption =
    (beforeIdx >= 0 && typeof stepLabels[beforeIdx] === 'string' && stepLabels[beforeIdx].trim()) ||
    t('public.beforeBadge', 'Before');
  const afterCaption =
    (afterIdx >= 0 && typeof stepLabels[afterIdx] === 'string' && stepLabels[afterIdx].trim()) ||
    t('public.afterBadge', 'After');

  return { photos, hasBeforeAfter, beforeCaption, afterCaption };
}

const spreadVariants = {
  enter: ({ direction, isRtl }) => {
    const dirFactor = isRtl ? -direction : direction;
    return {
      opacity: 0,
      x: dirFactor > 0 ? 52 : -52,
      rotateY: dirFactor > 0 ? -9 : 9,
      scale: 0.985,
    };
  },
  center: {
    opacity: 1,
    x: 0,
    rotateY: 0,
    scale: 1,
    transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
  },
  exit: ({ direction, isRtl }) => {
    const dirFactor = isRtl ? -direction : direction;
    return {
      opacity: 0,
      x: dirFactor > 0 ? -52 : 52,
      rotateY: dirFactor > 0 ? 9 : -9,
      scale: 0.985,
      transition: { duration: 0.22, ease: [0.4, 0, 1, 1] },
    };
  },
};

function FlipbookReaderContent({
  onClose,
  portfolio,
  cases,
  slug,
  isPreview = false,
  allowSavePdf = false,
  onSavePdf = null,
  isExportingPdf = false,
}) {
  const { t, i18n } = useTranslation('portfolio');
  const isArabic = i18n.language?.startsWith('ar');
  const isRtl =
    isArabic || (typeof document !== 'undefined' && document.documentElement.dir === 'rtl');
  const isDark = useThemeStore((s) => s.isDark);

  const showcaseStyle = portfolio?.showcaseStyle || 'classic';
  const theme = getPortfolioTheme(showcaseStyle, isDark);
  const fontConfig = getPortfolioFontConfig(portfolio?.fontStyle, isArabic);

  const dentist = portfolio?.dentist || portfolio?.user || {};
  const vis = portfolio?.visibility || {};
  const displayName = formatDoctorDisplayName(dentist?.name || 'Dentist', isArabic);
  const resolvedSlug = slug || portfolio?.slug || dentist?.slug || '';
  const specialtiesList = (() => {
    if (vis.specialties === false) return [];
    const list =
      Array.isArray(portfolio?.specialties) && portfolio.specialties.length > 0
        ? portfolio.specialties
        : Array.isArray(portfolio?.services)
          ? portfolio.services
          : [];
    return list.filter(Boolean);
  })();

  const contactLinks = buildPortfolioContactLinks({
    contactEmail: portfolio?.contactEmail,
    contactPhone: portfolio?.contactPhone,
    whatsappPhone: portfolio?.whatsappPhone,
    clinicName: portfolio?.clinicName,
    clinicAddress: portfolio?.clinicAddress,
    dentistName: dentist?.name,
    visibility: vis,
    isArabic,
  });

  const publishedList = Array.isArray(cases) ? cases : [];
  const spreads = [
    { id: 'cover', type: 'cover' },
    ...publishedList.map((caseItem, index) => ({
      id: caseItem?._id || `case-${index}`,
      type: 'case',
      caseItem,
      caseNumber: index + 1,
    })),
    { id: 'contact', type: 'contact' },
  ];

  const [[pageIdx, direction], setPageState] = useState([0, 1]);
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(null); // null -> compare mode when Before/After
  const [isZoomed, setIsZoomed] = useState(false);
  const [showIndexDrawer, setShowIndexDrawer] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isNativeFs, setIsNativeFs] = useState(false);

  const readerContainerRef = useRef(null);
  const touchStartX = useRef(null);

  const totalSpreads = spreads.length;
  const activeSpread = spreads[Math.min(pageIdx, totalSpreads - 1)] || spreads[0];
  const caseCount = Math.max(0, totalSpreads - 2);
  const totalBookPages = 2 + caseCount * 2;
  const pageIndicatorText =
    pageIdx === 0
      ? `1 / ${totalBookPages}`
      : pageIdx === totalSpreads - 1
        ? `${totalBookPages} / ${totalBookPages}`
        : `${pageIdx * 2}–${pageIdx * 2 + 1} / ${totalBookPages}`;

  const goToSpread = (nextIdx) => {
    if (nextIdx < 0 || nextIdx >= totalSpreads || nextIdx === pageIdx) return;
    setPageState([nextIdx, nextIdx > pageIdx ? 1 : -1]);
    setSelectedPhotoIdx(null);
    setIsZoomed(false);
  };

  const goNext = () => {
    if (pageIdx < totalSpreads - 1) goToSpread(pageIdx + 1);
  };

  const goPrev = () => {
    if (pageIdx > 0) goToSpread(pageIdx - 1);
  };

  const toggleFullscreen = useCallback(async () => {
    try {
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        await document.exitFullscreen();
        setIsNativeFs(false);
        setIsExpanded(false);
        return;
      }
      if (readerContainerRef.current?.requestFullscreen) {
        await readerContainerRef.current.requestFullscreen();
        setIsNativeFs(true);
        setIsExpanded(true);
        return;
      }
    } catch {
      // Fallback to CSS fullscreen expansion
    }
    setIsExpanded((prev) => !prev);
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      const active = Boolean(typeof document !== 'undefined' && document.fullscreenElement);
      setIsNativeFs(active);
      if (!active) setIsExpanded(false);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (!document.fullscreenElement) onClose();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isRtl) {
          if (pageIdx > 0) goToSpread(pageIdx - 1);
        } else if (pageIdx < totalSpreads - 1) {
          goToSpread(pageIdx + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isRtl) {
          if (pageIdx < totalSpreads - 1) goToSpread(pageIdx + 1);
        } else if (pageIdx > 0) {
          goToSpread(pageIdx - 1);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 45) return;
    if (delta < 0) {
      if (isRtl) goPrev();
      else goNext();
    } else {
      if (isRtl) goNext();
      else goPrev();
    }
  };

  const isFullscreenActive = isExpanded || isNativeFs;
  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;
  const workingHours = portfolio?.workingHours || portfolio?.clinicHours || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-0 sm:p-4 md:p-5"
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('flipbook.bookTitle', {
        name: displayName,
        defaultValue: `${displayName} — Clinical Lookbook`,
      })}
    >
      <div
        ref={readerContainerRef}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{
          fontFamily: fontConfig.bodyFont,
          '--portfolio-heading-font': fontConfig.headingFont,
        }}
        className={`relative flex flex-col w-full ${
          isFullscreenActive
            ? 'h-full max-w-none rounded-none'
            : 'h-full sm:h-[92vh] max-w-6xl sm:rounded-2xl'
        } ${theme.pageBg} border border-white/15 shadow-2xl overflow-hidden transition-all`}
      >
        {/* Top Reader Toolbar */}
        <div
          className={`flex items-center justify-between gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 border-b ${theme.hairlineBorder} ${theme.navbarBg} shrink-0`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${theme.iconBox}`}>
              <BookOpen size={16} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className={`text-xs sm:text-sm font-bold truncate ${theme.textPrimary}`}>
                  {t('flipbook.bookTitle', {
                    name: displayName,
                    defaultValue: `${displayName} — Clinical Lookbook`,
                  })}
                </span>
                {isPreview && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                    {t('flipbook.previewBadge', 'Preview')}
                  </span>
                )}
              </div>
              <p className={`text-[11px] truncate hidden sm:block ${theme.textMuted}`}>
                {t('flipbook.subtitle', 'Interactive Clinical Lookbook')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span
              dir="ltr"
              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-mono font-bold tabular-nums ${theme.chip}`}
            >
              {pageIndicatorText}
            </span>

            {activeSpread.type === 'case' && (
              <button
                type="button"
                onClick={() => setIsZoomed((z) => !z)}
                aria-pressed={isZoomed}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  isZoomed ? 'bg-primary text-primary-content' : theme.navbarIconBtn
                }`}
                title={
                  isZoomed
                    ? t('flipbook.zoomReset', 'Reset Zoom (1x)')
                    : t('flipbook.zoomIn', 'Zoom In (1.75x)')
                }
                aria-label={
                  isZoomed
                    ? t('flipbook.zoomReset', 'Reset Zoom (1x)')
                    : t('flipbook.zoomIn', 'Zoom In (1.75x)')
                }
              >
                {isZoomed ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
                <span className="hidden md:inline font-mono tabular-nums">
                  {isZoomed ? '1.75x' : '1x'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowIndexDrawer((v) => !v)}
              aria-pressed={showIndexDrawer}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                showIndexDrawer ? 'bg-primary text-primary-content' : theme.navbarIconBtn
              }`}
              title={t('flipbook.toggleIndex', 'Page Index')}
              aria-label={t('flipbook.toggleIndex', 'Page Index')}
            >
              <LayoutGrid size={16} />
            </button>

            {typeof onSavePdf === 'function' && allowSavePdf && (
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={onSavePdf}
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${theme.navbarIconBtn}`}
                title={t('public.savePdf', 'Save PDF')}
              >
                {isExportingPdf ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
                <span className="hidden md:inline">{t('public.savePdf', 'Save PDF')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${theme.navbarIconBtn}`}
              title={
                isFullscreenActive
                  ? t('flipbook.exitFullscreen', 'Exit fullscreen')
                  : t('flipbook.fullscreen', 'Fullscreen')
              }
              aria-label={
                isFullscreenActive
                  ? t('flipbook.exitFullscreen', 'Exit fullscreen')
                  : t('flipbook.fullscreen', 'Fullscreen')
              }
            >
              {isFullscreenActive ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>

            <button
              type="button"
              onClick={onClose}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${theme.navbarIconBtn}`}
              title={t('flipbook.close', 'Close')}
              aria-label={t('flipbook.close', 'Close')}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Center 3D Book Spread Stage */}
        <div
          className="relative flex-1 overflow-y-auto overflow-x-hidden flex items-center justify-center p-3 sm:p-6 md:p-8"
          style={{ perspective: '1800px' }}
        >
          <AnimatePresence mode="wait" custom={{ direction, isRtl }}>
            <Motion.div
              key={activeSpread.id}
              custom={{ direction, isRtl }}
              variants={spreadVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className={`w-full ${
                activeSpread.type === 'case' ? 'max-w-5xl' : 'max-w-2xl'
              } rounded-2xl ${theme.cardBg} shadow-2xl overflow-hidden relative`}
            >
              {/* ── FRONT COVER (Solo Editorial Cover Page) ── */}
              {activeSpread.type === 'cover' && (
                <div className={`relative overflow-hidden ${theme.elevatedBg}`}>
                  {/* Subtle Cover Photo / Theme Header Band */}
                  <div className="relative h-32 sm:h-40 w-full overflow-hidden bg-slate-900">
                    {portfolio?.coverPhoto?.url ? (
                      <SafeImage
                        src={portfolio.coverPhoto.url}
                        alt=""
                        className="w-full h-full object-cover opacity-75"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0A66C2] via-[#133A63] to-[#080C12]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                    <div className="absolute top-3 inset-x-4 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-black/55 text-white border border-white/15 backdrop-blur-md">
                        <Sparkles size={12} />
                        {t('flipbook.coverTag', 'Clinical Portfolio')}
                      </span>
                      {resolvedSlug && (
                        <span
                          dir="ltr"
                          className="text-[11px] font-mono text-white/80 bg-black/45 px-2.5 py-0.5 rounded-full backdrop-blur-md truncate max-w-[180px]"
                        >
                          /portfolio/{resolvedSlug}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="px-6 sm:px-8 pb-7 sm:pb-8 -mt-12 relative z-10 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                      <div className={`w-24 h-24 rounded-2xl overflow-hidden shrink-0 shadow-xl ${theme.avatarRing}`}>
                        <SafeImage
                          src={dentist?.profilePhoto?.url}
                          alt={displayName}
                          className="w-full h-full object-cover"
                          fallback={<User size={36} className={theme.accentText} />}
                          fallbackClassName={`w-full h-full flex items-center justify-center ${theme.mediaBg}`}
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <h2
                          style={{ fontFamily: fontConfig.headingFont }}
                          className={`text-2xl sm:text-3xl font-black tracking-tight break-words [overflow-wrap:anywhere] ${theme.textPrimary}`}
                        >
                          {displayName}
                        </h2>
                        {vis.clinicInfo !== false && portfolio?.clinicName && (
                          <p className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold ${theme.textSecondary}`}>
                            <MapPin size={13} className={`${theme.accentText} shrink-0`} />
                            <span className="break-words [overflow-wrap:anywhere]">{portfolio.clinicName}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {specialtiesList.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {specialtiesList.slice(0, 6).map((spec, idx) => (
                          <span
                            key={`${spec}-${idx}`}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${theme.chip}`}
                          >
                            {translatePortfolioSpecialty(spec, t)}
                          </span>
                        ))}
                      </div>
                    )}

                    {vis.bio !== false && portfolio?.bio && (
                      <p className={`text-sm leading-relaxed line-clamp-4 break-words [overflow-wrap:anywhere] ${theme.textSecondary}`}>
                        {portfolio.bio}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {vis.casesCount !== false && (
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums ${theme.accentBadge}`}>
                            <Briefcase size={13} />
                            <span>
                              {caseCount} {t('flipbook.casesLabel', 'Documented Cases')}
                            </span>
                          </span>
                        )}
                        {vis.yearsOfExperience !== false && Number(portfolio?.yearsOfExperience) > 0 && (
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums ${theme.chip}`}>
                            <Award size={13} className={theme.accentText} />
                            <span>
                              {portfolio.yearsOfExperience}+ {t('flipbook.experienceLabel', 'Experience')}
                            </span>
                          </span>
                        )}
                      </div>

                      {totalSpreads > 1 && (
                        <button
                          type="button"
                          onClick={goNext}
                          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-all shadow-lg ${theme.primaryBtn}`}
                        >
                          <span>{t('flipbook.startReading', 'Start Reading')}</span>
                          <NextIcon size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ── 2-PAGE OPEN CASE SPREAD (Desktop lg+) / SINGLE CARD (< lg) ── */}
              {activeSpread.type === 'case' && (() => {
                const c = activeSpread.caseItem || {};
                const media = collectCaseMedia(c, t);
                const photos = media.photos;
                const isCompareView = media.hasBeforeAfter && selectedPhotoIdx === null;
                const safeIdx =
                  selectedPhotoIdx !== null
                    ? Math.min(selectedPhotoIdx, Math.max(0, photos.length - 1))
                    : 0;
                const activePhoto = photos[safeIdx];
                const rawCats = Array.isArray(c.treatmentType)
                  ? c.treatmentType.filter(Boolean)
                  : c.treatmentType
                    ? [c.treatmentType]
                    : c.category
                      ? [c.category]
                      : [];
                const notes = c.clinicalNotes || c.description || '';

                return (
                  <div className="relative grid grid-cols-1 lg:grid-cols-2 min-h-[440px] lg:min-h-[520px]">
                    {/* Realistic Book Spine Seam (Desktop lg+ only) */}
                    <div
                      aria-hidden="true"
                      className="hidden lg:block pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-8 bg-gradient-to-r from-transparent via-black/25 to-transparent z-20"
                    />

                    {/* Start Page: High-Res 4:3 Case Imagery / Before-After Compare */}
                    <div
                      className={`relative p-5 sm:p-6 flex flex-col justify-between gap-3 border-b lg:border-b-0 lg:border-e ${theme.hairlineBorder} ${theme.mediaBg}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold tabular-nums ${theme.accentSolidBadge}`}>
                          {t('flipbook.casePrefix', 'CASE')} {String(activeSpread.caseNumber).padStart(2, '0')}
                        </span>

                        {media.hasBeforeAfter && (
                          <button
                            type="button"
                            onClick={() => setSelectedPhotoIdx(isCompareView ? 0 : null)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                              isCompareView ? theme.accentBadge : theme.chip
                            }`}
                          >
                            {isCompareView
                              ? t('public.beforeAfter', 'Before & After')
                              : t('flipbook.compareSideBySide', 'Before / After Split')}
                          </button>
                        )}
                      </div>

                      {/* 4:3 Clinical Stage with Optional 1.75x Zoom */}
                      <div
                        className={`relative aspect-[4/3] w-full rounded-xl bg-black/35 ${
                          isZoomed ? 'overflow-auto' : 'overflow-hidden'
                        } flex items-center justify-center`}
                      >
                        <div
                          className={`w-full h-full transition-transform duration-300 origin-center ${
                            isZoomed ? 'scale-[1.75] cursor-zoom-out' : 'cursor-zoom-in'
                          }`}
                          onClick={() => setIsZoomed((z) => !z)}
                        >
                          {isCompareView ? (
                            <div className="grid grid-cols-2 w-full h-full gap-0.5 bg-black/40">
                              <div className="relative h-full overflow-hidden">
                                <SafeImage
                                  src={c.beforeImage}
                                  alt={media.beforeCaption}
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute bottom-2 start-2 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold">
                                  {media.beforeCaption}
                                </span>
                              </div>
                              <div className="relative h-full overflow-hidden">
                                <SafeImage
                                  src={c.afterImage}
                                  alt={media.afterCaption}
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute bottom-2 end-2 px-2 py-0.5 rounded bg-primary text-primary-content text-[10px] font-bold">
                                  {media.afterCaption}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="relative w-full h-full flex items-center justify-center">
                              <SafeImage
                                src={activePhoto?.url}
                                alt={c.title || 'Clinical case photo'}
                                className="w-full h-full object-contain"
                                fallback={<Briefcase size={36} className={theme.textMuted} />}
                                fallbackClassName="w-full h-full flex items-center justify-center"
                              />
                              {activePhoto?.label && (
                                <span className="absolute bottom-2 start-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold">
                                  {activePhoto.label}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Multi-Photo Switcher Strip */}
                      {photos.length > 1 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {photos.map((photo, idx) => {
                            const selected = !isCompareView && idx === safeIdx;
                            return (
                              <button
                                key={`${photo.url}-${idx}`}
                                type="button"
                                onClick={() => setSelectedPhotoIdx(idx)}
                                className={`relative shrink-0 w-16 h-12 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                                  selected
                                    ? 'border-primary ring-2 ring-primary/30'
                                    : 'border-transparent opacity-75 hover:opacity-100'
                                }`}
                              >
                                <SafeImage
                                  src={photo.url}
                                  alt={photo.label}
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute inset-x-0 bottom-0 bg-black/70 text-white text-[9px] font-semibold px-1 truncate text-center">
                                  {photo.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Start-Page Corner Turn Affordance */}
                      <button
                        type="button"
                        onClick={goPrev}
                        aria-label={t('flipbook.prevPage', 'Previous')}
                        className="hidden lg:inline-flex items-center gap-1 self-start text-[11px] font-semibold opacity-65 hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <PrevIcon size={13} />
                        <span>{t('flipbook.prevPage', 'Previous')}</span>
                      </button>
                    </div>

                    {/* End Page: Specialty Tags, Title, Description & Captions */}
                    <div className="p-6 sm:p-8 flex flex-col justify-between gap-5">
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {rawCats.map((cat, idx) => (
                            <span
                              key={`${cat}-${idx}`}
                              className={`px-3 py-1 rounded-full text-xs font-bold ${theme.accentBadge}`}
                            >
                              {translatePortfolioSpecialty(cat, t)}
                            </span>
                          ))}
                          {photos.length >= 2 && (
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-mono tabular-nums ${theme.chip}`}>
                              {photos.length} {t('flipbook.photosCount', 'Photos')}
                            </span>
                          )}
                        </div>

                        <h3
                          style={{ fontFamily: fontConfig.headingFont }}
                          className={`text-xl sm:text-2xl font-black tracking-tight break-words [overflow-wrap:anywhere] leading-snug ${theme.textPrimary}`}
                        >
                          {c.title || `${t('flipbook.casePrefix', 'Case')} #${activeSpread.caseNumber}`}
                        </h3>

                        {notes ? (
                          <div className="space-y-1.5">
                            <span className={`text-[11px] font-bold uppercase tracking-wider ${theme.textMuted}`}>
                              {t('flipbook.clinicalNotes', 'Clinical Notes & Protocol')}
                            </span>
                            <p className={`text-sm leading-relaxed whitespace-pre-line break-words [overflow-wrap:anywhere] ${theme.textSecondary}`}>
                              {notes}
                            </p>
                          </div>
                        ) : (
                          <p className={`text-sm ${theme.textMuted}`}>
                            {t('flipbook.noCaseNotes', 'Documented clinical procedure photographed for portfolio reference.')}
                          </p>
                        )}

                        {Array.isArray(c.stepLabels) && c.stepLabels.some((lbl) => typeof lbl === 'string' && lbl.trim()) && (
                          <div className="space-y-1.5 pt-1">
                            <span className={`text-[10px] font-bold uppercase tracking-wider ${theme.textMuted}`}>
                              {t('flipbook.stageLabelsTitle', 'Clinical Stages')}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {c.stepLabels
                                .map((lbl) => (typeof lbl === 'string' ? lbl.trim() : ''))
                                .filter(Boolean)
                                .map((lbl, idx) => (
                                  <span
                                    key={`${lbl}-${idx}`}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${theme.chip}`}
                                  >
                                    {idx + 1}. {lbl}
                                  </span>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className={`pt-4 border-t ${theme.hairlineBorder} flex flex-wrap items-center justify-between gap-3`}>
                        {resolvedSlug && c._id && !isPreview ? (
                          <a
                            href={`/portfolio/${encodeURIComponent(resolvedSlug)}/case/${encodeURIComponent(c._id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${theme.secondaryBtn}`}
                          >
                            <span>{t('flipbook.openCaseDetail', 'Full Case Page')}</span>
                            <ExternalLink size={13} />
                          </a>
                        ) : (
                          <span className={`text-xs ${theme.textMuted} tabular-nums`}>
                            {pageIndicatorText}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={goNext}
                          aria-label={t('flipbook.nextPage', 'Next')}
                          className="hidden lg:inline-flex items-center gap-1 text-[11px] font-semibold opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <span>{t('flipbook.nextPage', 'Next')}</span>
                          <NextIcon size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ── INTERACTIVE BACK COVER (Clinic Info, Hours & WhatsApp/Book CTA) ── */}
              {activeSpread.type === 'contact' && (
                <div className={`p-6 sm:p-8 space-y-6 ${theme.elevatedBg}`}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${theme.accentBadge}`}>
                        {t('flipbook.backCoverTag', 'Appointments & Referrals')}
                      </span>
                      <h2
                        style={{ fontFamily: fontConfig.headingFont }}
                        className={`text-2xl sm:text-3xl font-black tracking-tight break-words [overflow-wrap:anywhere] ${theme.textPrimary}`}
                      >
                        {displayName}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => goToSpread(0)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${theme.secondaryBtn}`}
                    >
                      <span>{t('flipbook.backToCover', 'Back to Cover')}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {vis.clinicInfo !== false && (portfolio?.clinicName || portfolio?.clinicAddress) && (
                      <div className={`p-4 rounded-xl border ${theme.hairlineBorder} ${theme.cardBg} space-y-1.5`}>
                        {portfolio.clinicName && (
                          <p className={`text-sm font-bold flex items-center gap-2 ${theme.textPrimary}`}>
                            <MapPin size={15} className={`${theme.accentText} shrink-0`} />
                            <span>{portfolio.clinicName}</span>
                          </p>
                        )}
                        {portfolio.clinicAddress && (
                          <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                            {portfolio.clinicAddress}
                          </p>
                        )}
                      </div>
                    )}

                    {workingHours && (
                      <div className={`p-4 rounded-xl border ${theme.hairlineBorder} ${theme.cardBg} space-y-1.5`}>
                        <p className={`text-xs font-bold flex items-center gap-2 ${theme.textPrimary}`}>
                          <Clock size={14} className={`${theme.accentText} shrink-0`} />
                          <span>{t('flipbook.workingHoursLabel', 'Working Hours')}</span>
                        </p>
                        <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                          {workingHours}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
                    {contactLinks.hasWa && (
                      <a
                        href={contactLinks.waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all shadow-lg ${theme.primaryBtn}`}
                      >
                        <WhatsAppIcon size={17} />
                        <span>{t('flipbook.bookConsultationCta', 'WhatsApp / Book Consultation')}</span>
                      </a>
                    )}

                    {contactLinks.hasPhone && (
                      <a
                        href={contactLinks.phoneHref}
                        className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold transition-all ${theme.secondaryBtn}`}
                      >
                        <Phone size={15} className={theme.contactIconColor} />
                        <span dir="ltr" className="tabular-nums">{portfolio?.contactPhone}</span>
                      </a>
                    )}

                    {contactLinks.hasEmail && (
                      <a
                        href={contactLinks.emailHref}
                        className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold transition-all ${theme.secondaryBtn}`}
                      >
                        <Mail size={15} className={theme.contactIconColor} />
                        <span>{portfolio?.contactEmail}</span>
                      </a>
                    )}
                  </div>

                  {!contactLinks.hasWa && !contactLinks.hasPhone && !contactLinks.hasEmail && (
                    <p className={`text-sm ${theme.textMuted}`}>
                      {t('flipbook.noDirectContact', 'Browse the online portfolio for clinic details and documented cases.')}
                    </p>
                  )}

                  {!portfolio?.hideBranding && (
                    <p className={`text-[11px] pt-2 border-t ${theme.hairlineBorder} ${theme.textMuted}`}>
                      DentStory · Clinical Lookbook
                    </p>
                  )}
                </div>
              )}
            </Motion.div>
          </AnimatePresence>
        </div>

        {/* Collapsible Quick-Jump Thumbnail / Page Index Drawer */}
        <AnimatePresence>
          {showIndexDrawer && (
            <Motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={`border-t ${theme.hairlineBorder} ${theme.elevatedBg} overflow-hidden shrink-0`}
            >
              <div className="px-4 py-3 flex items-center gap-2.5 overflow-x-auto">
                {spreads.map((s, idx) => {
                  const isActive = idx === pageIdx;
                  if (s.type === 'cover') {
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => goToSpread(idx)}
                        className={`shrink-0 w-24 p-2 rounded-xl border text-start transition-all cursor-pointer ${
                          isActive
                            ? 'border-primary ring-2 ring-primary/25 bg-primary/10'
                            : `${theme.hairlineBorder} ${theme.cardBg} hover:border-primary/40`
                        }`}
                      >
                        <div className="h-10 rounded-lg bg-primary/15 flex items-center justify-center text-primary mb-1">
                          <BookOpen size={16} />
                        </div>
                        <p className={`text-[10px] font-bold truncate ${theme.textPrimary}`}>
                          {t('flipbook.indexCover', 'Cover')}
                        </p>
                      </button>
                    );
                  }
                  if (s.type === 'contact') {
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => goToSpread(idx)}
                        className={`shrink-0 w-24 p-2 rounded-xl border text-start transition-all cursor-pointer ${
                          isActive
                            ? 'border-primary ring-2 ring-primary/25 bg-primary/10'
                            : `${theme.hairlineBorder} ${theme.cardBg} hover:border-primary/40`
                        }`}
                      >
                        <div className="h-10 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-500 mb-1">
                          <Phone size={15} />
                        </div>
                        <p className={`text-[10px] font-bold truncate ${theme.textPrimary}`}>
                          {t('flipbook.indexContact', 'Contact')}
                        </p>
                      </button>
                    );
                  }
                  const media = collectCaseMedia(s.caseItem, t);
                  const thumb = media.photos[0]?.url;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => goToSpread(idx)}
                      className={`shrink-0 w-28 p-1.5 rounded-xl border text-start transition-all cursor-pointer ${
                        isActive
                          ? 'border-primary ring-2 ring-primary/25 bg-primary/10'
                          : `${theme.hairlineBorder} ${theme.cardBg} hover:border-primary/40`
                      }`}
                    >
                      <div className="relative h-10 rounded-lg overflow-hidden bg-black/30 mb-1">
                        <SafeImage
                          src={thumb}
                          alt={s.caseItem?.title || ''}
                          className="w-full h-full object-cover"
                          fallback={<Briefcase size={14} className={theme.textMuted} />}
                          fallbackClassName="w-full h-full flex items-center justify-center"
                        />
                        <span className="absolute top-0.5 start-0.5 px-1 rounded bg-black/75 text-white text-[9px] font-mono font-bold tabular-nums">
                          {String(s.caseNumber).padStart(2, '0')}
                        </span>
                      </div>
                      <p className={`text-[10px] font-bold truncate ${theme.textPrimary}`}>
                        {s.caseItem?.title || `${t('flipbook.casePrefix', 'Case')} ${s.caseNumber}`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </Motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Book Navigation Controls */}
        <div
          className={`flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t ${theme.hairlineBorder} ${theme.navbarBg} shrink-0`}
        >
          <button
            type="button"
            onClick={goPrev}
            disabled={pageIdx === 0}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${theme.secondaryBtn}`}
          >
            <PrevIcon size={15} />
            <span>{t('flipbook.prevPage', 'Previous')}</span>
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-[55%] px-1">
            {totalSpreads <= 14 ? (
              spreads.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToSpread(idx)}
                  aria-label={`${t('flipbook.pageLabel', 'Page')} ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === pageIdx
                      ? 'w-6 bg-primary'
                      : 'w-2 bg-base-content/25 hover:bg-base-content/45'
                  }`}
                />
              ))
            ) : (
              <span dir="ltr" className={`text-xs font-mono font-bold tabular-nums ${theme.textSecondary}`}>
                {pageIndicatorText}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={goNext}
            disabled={pageIdx >= totalSpreads - 1}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${theme.primaryBtn}`}
          >
            <span>{t('flipbook.nextPage', 'Next')}</span>
            <NextIcon size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PortfolioFlipbookModal({
  isOpen,
  onClose,
  portfolio = {},
  cases = [],
  slug = '',
  isPreview = false,
  allowSavePdf = false,
  onSavePdf = null,
  isExportingPdf = false,
}) {
  if (!isOpen) return null;
  return (
    <FlipbookReaderContent
      key={`flipbook-${slug || portfolio?.slug || 'reader'}-${cases?.length || 0}`}
      onClose={onClose}
      portfolio={portfolio}
      cases={cases}
      slug={slug}
      isPreview={isPreview}
      allowSavePdf={allowSavePdf}
      onSavePdf={onSavePdf}
      isExportingPdf={isExportingPdf}
    />
  );
}
