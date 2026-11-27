import { useState, useEffect } from 'react';
import { useParams, useLocation, Link, useOutletContext } from 'react-router-dom';
import { User, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../../api/axios';
import { usePublicPortfolio } from '../../hooks/usePortfolio';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { useThemeStore } from '../../store/themeStore';
import { getPortfolioTheme } from '../../utils/portfolioTheme';
import SEO from '../../components/common/SEO';

// Portfolio Components
import PublicPortfolioSkeleton from '../../components/portfolio/public/PublicPortfolioSkeleton';
import PublicPortfolioHeader from '../../components/portfolio/public/PublicPortfolioHeader';
import PublicPortfolioInfo from '../../components/portfolio/public/PublicPortfolioInfo';
import PublicCaseShowcase from '../../components/portfolio/public/PublicCaseShowcase';
import PublicProfilePhotoLightbox from '../../components/portfolio/public/PublicProfilePhotoLightbox';
import BrandedPortfolioCover from '../../components/portfolio/public/BrandedPortfolioCover';
import { formatDoctorDisplayName } from '../../utils/portfolioFormatters';

/**
 * Subtle perforated 35mm filmstrip divider used between sections in the
 * 'surgical-filmstrip' obsidian layout.
 */
function FilmstripDivider({ theme }) {
  return (
    <div
      aria-hidden="true"
      className={`w-full py-1.5 px-3 rounded-xl border ${theme.sprocketBarBg} flex items-center justify-between gap-1.5 overflow-hidden select-none`}
    >
      {[...Array(18)].map((_, i) => (
        <span
          key={i}
          className={`w-2.5 h-2 rounded-[2px] ${theme.sprocketHoleBg} shrink-0`}
        />
      ))}
    </div>
  );
}

/**
 * PublicPortfolioPage — Clinical portfolio showcase supporting 4 full-page architectures
 * and unified theme tokens end-to-end.
 */
export default function PublicPortfolioPage() {
  const { slug } = useParams();
  const location = useLocation();
  const outletCtx = useOutletContext() || {};
  const setLayoutShowcaseStyle = outletCtx?.setShowcaseStyle;
  const setPortfolioPdfSource = outletCtx?.setPortfolioPdfSource;
  const isDark = useThemeStore((s) => s.isDark);
  const { t, i18n } = useTranslation('portfolio');
  const isArabic = i18n.language?.startsWith('ar');
  const [page, setPage] = useState(1);
  const [isExpanded, setIsExpanded] = useState(false);
  const [profilePhotoOpen, setProfilePhotoOpen] = useState(false);
  const limit = 12;
  const [selectedFilter, setSelectedFilter] = useState('All');
  const { data, isLoading, error } = usePublicPortfolio(slug, page, limit, selectedFilter);

  const showcaseStyle = data?.showcaseStyle || 'classic';
  const theme = getPortfolioTheme(showcaseStyle, isDark);

  useEffect(() => {
    if (typeof setLayoutShowcaseStyle === 'function' && data?.showcaseStyle) {
      setLayoutShowcaseStyle(data.showcaseStyle);
    }
  }, [data?.showcaseStyle, setLayoutShowcaseStyle]);

  useEffect(() => {
    if (typeof setPortfolioPdfSource === 'function' && data) {
      setPortfolioPdfSource({
        slug,
        data,
        fetchCasesForPdf: async () => {
          const resolvedSlug = data?.slug || slug;
          const publishedInMemory = (data?.cases || []).filter(
            (c) => c?.isPublished !== false,
          );
          const unfilteredTotal =
            outletCtx?.unfilteredTotalCasesCount ??
            data?.pagination?.totalItems ??
            publishedInMemory.length;

          if (
            resolvedSlug &&
            publishedInMemory.length < 40 &&
            unfilteredTotal > publishedInMemory.length
          ) {
            const res = await api.get(
              `/api/portfolio/public/${encodeURIComponent(resolvedSlug)}?page=1&limit=40`,
            );
            const fetched = (res?.data?.cases || []).filter(
              (c) => c?.isPublished !== false,
            );
            return {
              cases: fetched.length > 0 ? fetched : publishedInMemory,
              totalCasesCount:
                typeof res?.data?.pagination?.totalItems === 'number'
                  ? res.data.pagination.totalItems
                  : unfilteredTotal,
            };
          }

          return {
            cases: publishedInMemory,
            totalCasesCount: unfilteredTotal,
          };
        },
      });
    }
  }, [slug, data, outletCtx?.unfilteredTotalCasesCount, setPortfolioPdfSource]);

  const loadedDentistName = data?.dentist?.name;
  const formattedDoctorTitle = loadedDentistName
    ? formatDoctorDisplayName(loadedDentistName, isArabic)
    : null;
  const portfolioSeoSuffix = t('public.portfolioSeoSuffix', 'Dental Portfolio');
  const metaTitle = formattedDoctorTitle
    ? `${formattedDoctorTitle} — ${portfolioSeoSuffix} | DentStory`
    : null;
  const metaDescription = formattedDoctorTitle
    ? data?.bio
      ? data.bio.substring(0, 150)
      : isArabic
        ? `استعرض البورتفوليو السريري الموثق للدكتور ${formattedDoctorTitle}.`
        : `View ${formattedDoctorTitle}'s professional clinical portfolio.`
    : null;
  useDocumentMeta(metaTitle, metaDescription);

  useEffect(() => {
    if (location.hash === '#contact') return;
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
  }, [slug, location.hash]);

  useEffect(() => {
    if (!isLoading && data && location.hash === '#contact') {
      const el = document.getElementById('contact');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [isLoading, data, location.hash]);

  const TREATMENT_TYPES = Array.isArray(data?.availableTreatmentTypes)
    ? data.availableTreatmentTypes
    : [];

  const handleFilterChange = (type) => {
    setSelectedFilter(type);
    setPage(1);
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
    const element = document.getElementById('cases-section');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (isLoading) return <PublicPortfolioSkeleton />;

  if (error || !data) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-6 px-4 bg-base-100">
        <div className="w-20 h-20 bg-base-200 border border-neutral-light rounded-full flex items-center justify-center">
          <User size={32} className="text-base-content/30" />
        </div>
        <h2 className="text-2xl font-black text-base-content">{t('public.profileNotFound')}</h2>
        <Link to="/" className="btn btn-primary rounded-full px-8">{t('public.returnHome')}</Link>
      </div>
    );
  }

  const {
    dentist,
    coverPhoto,
    coverTheme,
    bio,
    yearsOfExperience,
    services,
    contactEmail,
    contactPhone,
    whatsappPhone,
    clinicName,
    clinicAddress,
    cvUrl,
    cvFileName,
    cases,
    pagination,
    isDraftPreview,
    visibility,
  } = data;

  const resolvedSlug = data?.slug || slug;
  const totalCasesCount = pagination?.totalItems || cases?.length || 0;

  const headerProps = {
    dentist,
    slug: resolvedSlug,
    coverPhoto,
    coverTheme,
    clinicName,
    yearsOfExperience,
    totalCases: totalCasesCount,
    cvUrl,
    cvFileName,
    visibility,
    onPhotoClick: () => setProfilePhotoOpen(true),
    showcaseStyle,
    theme,
  };

  const infoProps = {
    bio,
    services,
    contactEmail,
    contactPhone,
    whatsappPhone,
    clinicName,
    clinicAddress,
    dentistName: dentist?.name,
    visibility,
    isExpanded,
    onToggleExpand: () => setIsExpanded(!isExpanded),
    showcaseStyle,
    theme,
  };

  const showcaseProps = {
    cases,
    slug: resolvedSlug,
    selectedFilter,
    setSelectedFilter: handleFilterChange,
    treatmentTypes: TREATMENT_TYPES,
    hasBeforeAfter: typeof data?.hasBeforeAfter === 'boolean' ? data.hasBeforeAfter : null,
    pagination,
    page,
    onPageChange: handlePageChange,
    showcaseStyle,
    dentistName: dentist?.name || '',
    theme,
  };

  const draftPreviewBanner = isDraftPreview && (
    <div className="bg-warning/15 border-b border-warning/30 text-base-content">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2 font-semibold">
          <EyeOff size={15} className="text-warning shrink-0" />
          <span>
            {t(
              'public.draftBannerPortfolio',
              'Private Draft Preview — This portfolio is not visible to patients until you click Go Live Now.',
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
  );

  return (
    <div className={`${theme.pageBg} min-h-screen pb-10 font-sans transition-colors duration-300 w-full max-w-full overflow-x-clip`}>
      <SEO
        title={`${formattedDoctorTitle} — ${portfolioSeoSuffix}`}
        description={metaDescription}
      />

      {draftPreviewBanner}

      {/* ── LAYOUT 1: Radiograph Split (Sticky Start Sidebar + Main End Column) ── */}
      {showcaseStyle === 'radiograph-split' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <aside className="lg:col-span-4 lg:sticky lg:top-20 self-start space-y-5 min-w-0 w-full">
              <PublicPortfolioHeader {...headerProps} />
              <PublicPortfolioInfo {...infoProps} section="sidebar" />
            </aside>

            <main className="lg:col-span-8 space-y-6 min-w-0 w-full">
              <div className={`relative rounded-2xl overflow-hidden border ${theme.hairlineBorder} shadow-sm`}>
                <BrandedPortfolioCover
                  coverPhoto={coverPhoto}
                  coverTheme={coverTheme}
                  alt={`${formattedDoctorTitle} ${portfolioSeoSuffix}`}
                  className="w-full h-32 sm:h-40 rounded-2xl"
                  patternId="radiograph-split-cover"
                  interactive
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/75 via-transparent to-transparent" />
                <div className={`pointer-events-none absolute bottom-2.5 end-3 px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase tracking-widest backdrop-blur-md inline-flex items-center gap-1.5 ${theme.diagnosticBannerPill}`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C]" />
                  <span>DX // {t('public.dxClinicalArchiveTag', 'Clinical Archive')}</span>
                </div>
              </div>

              <PublicPortfolioInfo {...infoProps} section="bio" />
              <PublicCaseShowcase {...showcaseProps} />
            </main>
          </div>
        </div>
      )}

      {/* ── LAYOUT 2: Clinical Signature (Centered Signature Hero + Visual-First Gallery) ── */}
      {showcaseStyle === 'clinical-signature' && (
        <>
          <PublicPortfolioHeader
            {...headerProps}
            contactInfo={{
              contactEmail,
              contactPhone,
              whatsappPhone,
              clinicAddress,
            }}
          />
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
            <PublicCaseShowcase {...showcaseProps} />
            <PublicPortfolioInfo {...infoProps} />
          </div>
        </>
      )}

      {/* ── LAYOUT 3: Surgical Filmstrip (Dark Obsidian Cinema + Sprocket Dividers) ── */}
      {showcaseStyle === 'surgical-filmstrip' && (
        <>
          <PublicPortfolioHeader {...headerProps} />
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-7">
            <PublicPortfolioInfo {...infoProps} />
            <FilmstripDivider theme={theme} />
            <PublicCaseShowcase {...showcaseProps} />
          </div>
        </>
      )}

      {/* ── LAYOUT 4: Clinical Classic (Default) ── */}
      {showcaseStyle === 'classic' && (
        <>
          <PublicPortfolioHeader {...headerProps} />
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-6">
            <PublicPortfolioInfo {...infoProps} />
            <PublicCaseShowcase {...showcaseProps} />
          </div>
        </>
      )}

      {/* ── Lightbox Overlay ── */}
      <PublicProfilePhotoLightbox
        isOpen={profilePhotoOpen}
        photoUrl={dentist.profilePhoto?.url}
        dentistName={dentist.name}
        onClose={() => setProfilePhotoOpen(false)}
      />
    </div>
  );
}
