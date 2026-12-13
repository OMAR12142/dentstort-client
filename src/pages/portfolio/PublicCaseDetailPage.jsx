import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, X, ChevronLeft, ChevronRight,
  Share2, Check, Briefcase, User, ZoomIn, Columns2, EyeOff,
  Image as ImageIcon, Loader2, Eye, Lock
} from 'lucide-react';
import { usePublicPortfolio, usePublicCase } from '../../hooks/usePortfolio';
import { usePlan } from '../../hooks/usePlan';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { useThemeStore } from '../../store/themeStore';
import { getPortfolioTheme } from '../../utils/portfolioTheme';
import SEO from '../../components/common/SEO';
import SafeImage from '../../components/portfolio/SafeImage';
import BeforeAfterSlider from '../../components/portfolio/public/BeforeAfterSlider';
import PublicCaseCard from '../../components/portfolio/public/PublicCaseCard';
import PublicCaseDetailSkeleton from '../../components/portfolio/public/PublicCaseDetailSkeleton';
import CasePosterPreviewModal from '../../components/portfolio/CasePosterPreviewModal';
import { formatDoctorDisplayName, getPhotoCaption, translatePortfolioSpecialty } from '../../utils/portfolioFormatters';
import { exportCasePoster } from '../../utils/exportCasePoster';

function scrollToTopInstant() {
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  } catch {
    window.scrollTo(0, 0);
  }
}

export default function PublicCaseDetailPage() {
  const { slug, caseId } = useParams();
  const navigate = useNavigate();
  const outletCtx = useOutletContext() || {};
  const setLayoutShowcaseStyle = outletCtx?.setShowcaseStyle;
  const isDark = useThemeStore((s) => s.isDark);
  const { t, i18n } = useTranslation('portfolio');
  const isArabic = i18n.language?.startsWith('ar');
  const { can, openUpgradeModal } = usePlan();
  const canDownloadPoster = can('allowPosterDownload');

  useEffect(() => {
    scrollToTopInstant();
  }, [slug, caseId]);

  const { data: caseRes, isLoading: caseLoading, error: caseError } = usePublicCase(slug, caseId);
  const { data: portfolioRes, isLoading: portLoading } = usePublicPortfolio(slug);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [profilePhotoOpen, setProfilePhotoOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [showComparison, setShowComparison] = useState(true);
  const [isExportingPoster, setIsExportingPoster] = useState(false);
  const [posterPreviewOpen, setPosterPreviewOpen] = useState(false);

  const caseData = caseRes?.case;
  const dentist = caseRes?.dentist;

  const portfolioShowcaseStyle =
    caseRes?.showcaseStyle || portfolioRes?.showcaseStyle || 'classic';
  const theme = getPortfolioTheme(portfolioShowcaseStyle, isDark);

  useEffect(() => {
    if (typeof setLayoutShowcaseStyle === 'function' && portfolioShowcaseStyle) {
      setLayoutShowcaseStyle(portfolioShowcaseStyle);
    }
  }, [portfolioShowcaseStyle, setLayoutShowcaseStyle]);

  const metaTitle =
    caseData && dentist ? `${caseData.title} — ${formatDoctorDisplayName(dentist.name, isArabic)} | DentStory` : null;
  const metaDescription =
    caseData && dentist
      ? caseData.description
        ? caseData.description.substring(0, 150)
        : isArabic
          ? `تفاصيل حالة سريرية في معرض أعمال ${formatDoctorDisplayName(dentist.name, true)}.`
          : `Clinical case detail on ${formatDoctorDisplayName(dentist.name, false)}'s portfolio.`
      : null;
  useDocumentMeta(metaTitle, metaDescription);

  if (caseLoading || portLoading) {
    return <PublicCaseDetailSkeleton />;
  }

  if (caseError || !caseData || !dentist) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-6 px-4 bg-base-100">
        <div className="w-20 h-20 bg-base-200 border border-neutral-light rounded-full flex items-center justify-center">
          <Briefcase size={32} className="text-base-content/60" />
        </div>
        <h2 className="text-2xl font-bold text-base-content">
          {t('public.recordNotFound', 'Record Not Found')}
        </h2>
        <button
          onClick={() => navigate(-1)}
          className="btn bg-primary text-primary-content rounded-full px-8 border-none hover:bg-primary/90"
        >
          {t('public.returnBtn', 'Return')}
        </button>
      </div>
    );
  }

  const allImagesRaw = caseData.selectedImages || [];
  const allImages = caseData.coverImage
    ? [caseData.coverImage, ...allImagesRaw.filter(img => img !== caseData.coverImage)]
    : allImagesRaw;

  const hasExplicitBeforeAfter =
    Boolean(caseData.beforeImage) &&
    Boolean(caseData.afterImage) &&
    caseData.beforeImage !== caseData.afterImage &&
    allImages.includes(caseData.beforeImage) &&
    allImages.includes(caseData.afterImage);

  const sliderBeforeImage = hasExplicitBeforeAfter ? caseData.beforeImage : allImages[0];
  const sliderAfterImage = hasExplicitBeforeAfter ? caseData.afterImage : allImages[1];
  const sliderBeforeLabel = getPhotoCaption(caseData, sliderBeforeImage, 0) || t('public.beforeBadge', 'Before');
  const sliderAfterLabel = getPhotoCaption(caseData, sliderAfterImage, 1) || t('public.afterBadge', 'After');
  const activeLightboxCaption = getPhotoCaption(caseData, allImages[lightboxIndex], lightboxIndex);

  const otherCases = portfolioRes?.cases?.filter(c => c._id !== caseId).slice(0, 3) || [];

  const handleShare = async () => {
    const url = window.location.href;
    const title = `${caseData.title} | Dr. ${dentist.name}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // User aborted share or share unavailable
      }
    } else {
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadPoster = async () => {
    if (!caseData || isExportingPoster) return;
    if (!canDownloadPoster) {
      openUpgradeModal({
        featureKey: 'allowPosterDownload',
        title: t('cases.posterLockedTitle', 'Pro Poster Downloads'),
        description: t(
          'cases.posterLockedDesc',
          'Upgrade to Dentist Pro to export high-resolution 4:5 social media posters.',
        ),
      });
      return;
    }
    setIsExportingPoster(true);
    try {
      const effectivePosterStyle =
        caseData.cardStyle && caseData.cardStyle !== 'inherit'
          ? caseData.cardStyle
          : portfolioShowcaseStyle;

      await exportCasePoster({
        caseData,
        dentistName: doctorDisplayName,
        clinicName: portfolioRes?.clinicName || '',
        style: effectivePosterStyle,
        isArabic,
      });
      toast.success(t('public.posterGenerated', 'Social poster exported successfully!'));
    } catch (err) {
      console.error('Failed to export case poster:', err);
      toast.error(t('public.posterFailed', 'Failed to generate social poster.'));
    } finally {
      setIsExportingPoster(false);
    }
  };

  const openLightbox = (index) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const treatmentTypes = Array.isArray(caseData.treatmentType)
    ? caseData.treatmentType.filter(Boolean)
    : caseData.treatmentType
      ? [caseData.treatmentType]
      : ['General'];
  const doctorDisplayName = formatDoctorDisplayName(dentist.name, isArabic);

  return (
    <div className={`${theme.pageBg} min-h-screen pb-16 font-sans transition-colors duration-300 w-full max-w-full overflow-x-clip`}>
      <SEO
        title={`${caseData.title} — ${doctorDisplayName}`}
        description={caseData.description?.substring(0, 150) || `Clinical case detail on ${doctorDisplayName}'s portfolio.`}
      />

      {caseRes?.isDraftPreview && (
        <div className="bg-warning/15 border-b border-warning/30 text-base-content">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2 font-semibold">
              <EyeOff size={15} className="text-warning shrink-0" />
              <span>
                {t(
                  'public.draftBannerCase',
                  'Private Draft Preview — This case is not visible to patients until your portfolio is live.',
                )}
              </span>
            </div>
            <Link
              to="/portfolio/manage"
              className="px-3 py-1 rounded-lg bg-base-200 border border-neutral-light text-xs font-bold text-base-content hover:border-primary hover:text-primary transition-colors shrink-0"
            >
              {t('public.backToEditor', 'Back to Editor')}
            </Link>
          </div>
        </div>
      )}

      {/* ── 1. Compact Case Header (Themed to Portfolio Showcase Style) ── */}
      <div className={`${theme.heroBg} transition-colors duration-300`}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-3.5">
          {/* Top Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to={`/portfolio/${slug}`}
              className={`inline-flex items-center gap-1.5 text-xs font-bold ${theme.textMuted} hover:opacity-100 transition-colors ${!isArabic ? 'uppercase tracking-wider' : ''}`}
            >
              <ArrowLeft size={15} className={`${theme.accentText} rtl:rotate-180 shrink-0`} />
              <span className={`truncate ${theme.textPrimary}`}>
                {t('public.backToPortfolio', 'Back to Portfolio')}
              </span>
            </Link>
            <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPosterPreviewOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] font-bold ${!isArabic ? 'uppercase' : ''} transition-all shrink-0 cursor-pointer ${theme.secondaryBtn}`}
              >
                <Eye size={12} className={theme.accentText} />
                <span>{t('public.previewPoster', 'Preview Poster')}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPoster}
                disabled={isExportingPoster}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] font-bold ${!isArabic ? 'uppercase' : ''} transition-all shrink-0 cursor-pointer disabled:opacity-60 ${theme.secondaryBtn}`}
              >
                {isExportingPoster ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : !canDownloadPoster ? (
                  <Lock size={12} className="text-warning shrink-0" />
                ) : (
                  <ImageIcon size={12} className={theme.accentText} />
                )}
                <span>{isExportingPoster ? t('editor.generatingPoster', 'Exporting...') : t('public.downloadPoster', 'Social Poster')}</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold ${!isArabic ? 'uppercase' : ''} transition-all shrink-0 cursor-pointer ${theme.primaryBtn}`}
              >
                {copied ? <Check size={12} /> : <Share2 size={12} />}
                <span>{copied ? t('public.shareLinked', 'Linked!') : t('public.share', 'Share')}</span>
              </button>
            </div>
          </div>

          {/* Treatment Pills, Title & Compact Doctor Badge */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {treatmentTypes.map((type) => (
                  <span
                    key={type}
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${!isArabic ? 'uppercase tracking-wider' : ''} max-w-[180px] truncate ${theme.accentBadge}`}
                  >
                    {translatePortfolioSpecialty(type, t)}
                  </span>
                ))}
                {caseData.category && (
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${!isArabic ? 'uppercase tracking-wider' : ''} max-w-[180px] truncate ${theme.elevatedBg}`}>
                    {translatePortfolioSpecialty(caseData.category, t)}
                  </span>
                )}
              </div>
              <h1 className={`text-xl sm:text-2xl font-bold ${theme.textPrimary} tracking-tight leading-snug break-words`}>
                {caseData.title}
              </h1>
            </div>

            {/* Compact Doctor Badge */}
            <div className={`flex items-center gap-2.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 ${theme.hairlineBorder}`}>
              <div
                onClick={() => setProfilePhotoOpen(true)}
                className={`w-9 h-9 rounded-full overflow-hidden ${theme.avatarRing} shadow-sm shrink-0 cursor-pointer hover:scale-105 transition-transform`}
              >
                <SafeImage
                  src={dentist.profilePhoto?.url}
                  alt={doctorDisplayName}
                  className="w-full h-full object-cover"
                  fallback={<User size={16} className={theme.textMuted} />}
                  fallbackClassName={`w-full h-full flex items-center justify-center ${theme.elevatedBg}`}
                />
              </div>
              <div className="min-w-0 leading-tight">
                <p className={`text-xs sm:text-sm font-bold ${theme.textPrimary} truncate`}>{doctorDisplayName}</p>
                {portfolioRes?.clinicName && (
                  <p className={`text-[10px] font-semibold ${theme.textMuted} truncate max-w-[180px]`}>
                    {portfolioRes.clinicName}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Main Editorial Body ── */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        {(() => {
          const effectiveCardStyle =
            caseData.cardStyle && caseData.cardStyle !== 'inherit'
              ? caseData.cardStyle
              : portfolioShowcaseStyle;
          const isEditorialArtboard = effectiveCardStyle !== 'classic';

          if (!isEditorialArtboard && allImages.length < 2) return null;

          return (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={`text-xs font-bold ${theme.textMuted} uppercase tracking-wider flex items-center gap-2.5`}>
                  <span className={`w-6 h-px ${theme.accentLine}`} />
                  <span>
                    {allImages.length >= 2
                      ? t('public.clinicalTransformation', 'Clinical Transformation')
                      : t('public.editorialPosterPreview', 'Editorial Poster Preview')}
                  </span>
                </h2>
                {allImages.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => setShowComparison((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                      showComparison ? theme.filterActive : theme.filterInactive
                    }`}
                  >
                    <Columns2 size={13} />
                    {showComparison
                      ? t('public.hideBeforeAfter', 'Hide Before / After')
                      : t('public.compareBeforeAfter', 'Compare Before / After')}
                  </button>
                )}
              </div>

              {isEditorialArtboard ? (
                <div
                  className={
                    allImages.length >= 2 && showComparison
                      ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
                      : 'max-w-xs mx-auto w-full'
                  }
                >
                  <div
                    className={
                      allImages.length >= 2 && showComparison
                        ? 'lg:col-span-5 max-w-xs mx-auto lg:max-w-none w-full space-y-2'
                        : 'w-full space-y-2'
                    }
                  >
                    <PublicCaseCard
                      caseData={caseData}
                      slug={slug}
                      showcaseStyle={portfolioShowcaseStyle}
                      dentistName={dentist?.name || ''}
                      interactiveLink={false}
                      onArtboardClick={() => setPosterPreviewOpen(true)}
                    />
                    <p className={`text-[11px] text-center font-medium ${theme.textMuted}`}>
                      {t('public.clickPosterHint', 'Tap poster to inspect or download 4:5 PNG')}
                    </p>
                  </div>

                  {allImages.length >= 2 && showComparison && (
                    <div className="lg:col-span-7 w-full">
                      <BeforeAfterSlider
                        beforeImage={sliderBeforeImage}
                        afterImage={sliderAfterImage}
                        beforeLabel={sliderBeforeLabel}
                        afterLabel={sliderAfterLabel}
                        altPrefix={caseData.title}
                        theme={theme}
                      />
                    </div>
                  )}
                </div>
              ) : (
                showComparison && (
                  <BeforeAfterSlider
                    beforeImage={sliderBeforeImage}
                    afterImage={sliderAfterImage}
                    beforeLabel={sliderBeforeLabel}
                    afterLabel={sliderAfterLabel}
                    altPrefix={caseData.title}
                    theme={theme}
                  />
                )
              )}
            </section>
          );
        })()}

        {/* Compact Clinical Gallery Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className={`text-xs font-bold ${theme.textMuted} uppercase tracking-wider flex items-center gap-2.5`}>
              <span className={`w-6 h-px ${theme.accentLine}`} />
              <span>
                {t('public.casePhotosCount', {
                  count: allImages.length,
                  defaultValue: `Case Photos (${allImages.length})`,
                })}
              </span>
            </h2>
            {allImages.length > 0 && (
              <span className={`text-[11px] ${theme.textMuted} font-medium`}>
                {t('public.clickFullscreenHint', 'Click any photo to view fullscreen')}
              </span>
            )}
          </div>

          {allImages.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {allImages.map((img, i) => {
                const isBefore = hasExplicitBeforeAfter && caseData.beforeImage === img;
                const isAfter = hasExplicitBeforeAfter && caseData.afterImage === img;
                const isCover = caseData.coverImage === img;
                const badgeLabel = isBefore
                  ? t('public.beforeBadge', 'Before')
                  : isAfter
                    ? t('public.afterBadge', 'After')
                    : isCover
                      ? t('public.coverBadge', 'Cover')
                      : null;
                const photoCaption = getPhotoCaption(caseData, img, i);

                return (
                  <motion.div
                    key={`${img}-${i}`}
                    whileHover={{ y: -2 }}
                    onClick={() => openLightbox(i)}
                    className={`group rounded-xl overflow-hidden ${theme.cardBg} ${theme.cardHover} cursor-pointer shadow-sm transition-all flex flex-col`}
                  >
                    <div className="relative aspect-[4/3] overflow-hidden w-full">
                      <SafeImage
                        src={img}
                        alt={photoCaption || `${caseData.title} — ${i + 1}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                        fallback={<Briefcase size={24} className={`${theme.textMuted} opacity-30`} />}
                        fallbackClassName={`w-full h-full flex items-center justify-center ${theme.mediaBg}`}
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                      {badgeLabel && (
                        <span
                          className={`pointer-events-none absolute top-2 start-2 px-2 py-0.5 rounded-md text-[9px] font-bold ${!isArabic ? 'uppercase tracking-wider' : ''} shadow-sm ${
                            isBefore
                              ? 'bg-black/75 text-white border border-white/15 backdrop-blur-sm'
                              : isAfter
                                ? theme.accentSolidBadge
                                : `${theme.elevatedBg} backdrop-blur-sm`
                          }`}
                        >
                          {badgeLabel}
                        </span>
                      )}
                      <div className={`absolute bottom-2 end-2 ${theme.elevatedBg} backdrop-blur-md rounded-lg p-1.5 opacity-0 group-hover:opacity-100 transition-opacity shadow`}>
                        <ZoomIn size={14} className={theme.accentText} />
                      </div>
                    </div>
                    {photoCaption && (
                      <div className={`px-2.5 py-1.5 border-t ${theme.hairlineBorder}`}>
                        <p
                          className={`text-[11px] font-semibold ${theme.textPrimary} truncate`}
                          title={photoCaption}
                        >
                          {photoCaption}
                        </p>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className={`py-12 text-center ${theme.cardBg} rounded-2xl`}>
              <p className={`font-bold ${theme.textMuted} text-xs ${!isArabic ? 'uppercase' : ''}`}>
                {t('public.noCaseImages', 'No images found for this case')}
              </p>
            </div>
          )}
        </section>

        {/* Clean Clinical Summary Card */}
        {caseData.description && (
          <section className={`${theme.cardBg} w-full p-4 sm:p-5 rounded-2xl relative overflow-hidden`}>
            <div className={`absolute top-0 start-0 w-1 h-full ${theme.accentBg}`} />
            <h2 className={`text-[11px] font-bold ${theme.textMuted} ${!isArabic ? 'uppercase tracking-wider' : ''} mb-2`}>
              {t('public.clinicalNotes', 'Clinical Notes')}
            </h2>
            <p className={`text-sm sm:text-base ${theme.textSecondary} leading-relaxed whitespace-pre-wrap break-words`}>
              {caseData.description}
            </p>
          </section>
        )}
      </div>

      {/* ── 3. More from Doctor Showcase ── */}
      {otherCases.length > 0 && (
        <div className={`max-w-5xl mx-auto px-4 sm:px-6 mt-6 pt-8 border-t ${theme.hairlineBorder}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-5 gap-3">
            <div className="space-y-0.5 text-center sm:text-start">
              <h2 className={`text-lg sm:text-xl font-bold ${theme.textPrimary} tracking-tight`}>
                {t('public.moreFromDoctor', {
                  name: doctorDisplayName,
                  defaultValue: `More from ${doctorDisplayName}`,
                })}
              </h2>
              <p className={`text-[11px] font-semibold ${theme.textMuted}`}>
                {t('public.exploreMoreResults', 'Explore other documented results')}
              </p>
            </div>
            <Link
              to={`/portfolio/${slug}`}
              className={`text-xs font-bold ${theme.accentText} ${!isArabic ? 'uppercase tracking-wider' : ''} hover:opacity-75 transition-opacity inline-flex items-center justify-center gap-1.5`}
            >
              {t('public.viewFullPortfolio', 'View Full Portfolio')}{' '}
              <ChevronRight size={14} className="rtl:rotate-180" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {otherCases.map((c, i) => (
              <motion.div
                key={c._id}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
              >
                <Link
                  to={`/portfolio/${slug}/case/${c._id}`}
                  className={`group block ${theme.cardBg} ${theme.cardHover} rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300`}
                >
                  <div className={`aspect-[4/3] relative overflow-hidden ${theme.mediaBg}`}>
                    <SafeImage
                      src={c.coverImage || c.selectedImages?.[0]}
                      alt={c.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                      fallback={<Briefcase size={28} className={`${theme.textMuted} opacity-30`} />}
                      fallbackClassName={`w-full h-full flex items-center justify-center ${theme.mediaBg}`}
                    />
                    {c.category && (
                      <div className="absolute top-2.5 start-2.5 max-w-[80%]">
                        <span className={`inline-block px-2.5 py-0.5 ${theme.accentBadge} backdrop-blur-sm text-[9px] font-bold ${!isArabic ? 'uppercase' : ''} rounded-md shadow-sm truncate max-w-full`}>
                          {translatePortfolioSpecialty(c.category, t)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 sm:p-4">
                    <h3 className={`font-bold text-sm sm:text-base ${theme.textPrimary} ${theme.cardLinkHover} transition-colors line-clamp-1 break-words`}>
                      {c.title}
                    </h3>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex items-center justify-center p-3 sm:p-6"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              aria-label={t('public.closeFullscreenGallery', 'Close fullscreen gallery')}
              onClick={() => setLightboxOpen(false)}
              className="absolute top-4 end-4 sm:top-6 sm:end-6 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-all z-20 cursor-pointer"
            >
              <X size={24} />
            </button>
            <div
              className="flex flex-col items-center gap-3 max-w-[94vw]"
              onClick={(e) => e.stopPropagation()}
            >
              <motion.img
                key={lightboxIndex}
                src={allImages[lightboxIndex]}
                alt={activeLightboxCaption || caseData.title}
                className="max-w-[94vw] max-h-[72dvh] sm:max-h-[78vh] object-contain rounded-2xl shadow-2xl"
                initial={{ scale: 0.9 }} animate={{ scale: 1 }}
              />
              {activeLightboxCaption && (
                <div className="px-4 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-semibold text-center max-w-[88vw] break-words">
                  {activeLightboxCaption}
                </div>
              )}
            </div>
            {allImages.length > 1 && (
              <div className="absolute bottom-6 sm:bottom-10 flex items-center gap-4 z-20">
                <button
                  type="button"
                  aria-label={t('public.previousImage', 'Previous image')}
                  onClick={(e) => { e.stopPropagation(); setLightboxIndex(p => (p - 1 + allImages.length) % allImages.length); }}
                  className="btn btn-circle bg-white/15 border-none text-white hover:bg-white/25"
                >
                  <ChevronLeft className="rtl:rotate-180" />
                </button>
                <span className="text-xs font-bold text-white/80 tabular-nums">
                  {lightboxIndex + 1} / {allImages.length}
                </span>
                <button
                  type="button"
                  aria-label={t('public.nextImage', 'Next image')}
                  onClick={(e) => { e.stopPropagation(); setLightboxIndex(p => (p + 1) % allImages.length); }}
                  className="btn btn-circle bg-white/15 border-none text-white hover:bg-white/25"
                >
                  <ChevronRight className="rtl:rotate-180" />
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Profile Photo Lightbox ── */}
      <AnimatePresence>
        {profilePhotoOpen && dentist.profilePhoto?.url && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex items-center justify-center p-4"
            onClick={() => setProfilePhotoOpen(false)}
          >
            <button
              type="button"
              aria-label={t('public.closeProfilePhoto', 'Close profile photo')}
              onClick={() => setProfilePhotoOpen(false)}
              className="absolute top-4 end-4 sm:top-6 sm:end-6 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-all z-20 cursor-pointer"
            >
              <X size={24} />
            </button>
            <motion.img
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              src={dentist.profilePhoto.url}
              alt={dentist.name}
              className="max-w-[95vw] max-h-[85vh] object-contain rounded-3xl shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Live Social Poster Preview Modal ── */}
      <CasePosterPreviewModal
        isOpen={posterPreviewOpen}
        onClose={() => setPosterPreviewOpen(false)}
        caseData={caseData}
        initialStyle={
          caseData?.cardStyle && caseData.cardStyle !== 'inherit'
            ? caseData.cardStyle
            : portfolioShowcaseStyle
        }
        dentistName={doctorDisplayName}
        clinicName={portfolioRes?.clinicName || ''}
      />
    </div>
  );
}
