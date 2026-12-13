import { useState, useCallback } from 'react';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import PublicNavbar from '../components/common/PublicNavbar';
import PublicFooter from '../components/common/PublicFooter';
import api from '../api/axios';
import { usePublicPortfolio } from '../hooks/usePortfolio';
import { useThemeStore } from '../store/themeStore';
import { getPortfolioTheme } from '../utils/portfolioTheme';
import { exportPortfolioPdf } from '../utils/exportPortfolioPdf';

/**
 * PortfolioLayout — Unified public portfolio shell that synchronizes Navbar,
 * page surface, and Footer with the doctor's active `showcaseStyle` theme.
 */
export default function PortfolioLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { slug } = useParams();
  const { t, i18n } = useTranslation('portfolio');
  const isArabic = i18n.language?.startsWith('ar');
  const isDark = useThemeStore((s) => s.isDark);
  const { data: portfolioData } = usePublicPortfolio(slug, 1, 12, 'All');
  const [styleOverride, setStyleOverride] = useState({ slug: null, style: null });
  const [pdfSourceOverride, setPdfSourceOverride] = useState(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(null);

  const setShowcaseStyle = useCallback(
    (style) => {
      setStyleOverride({ slug, style });
    },
    [slug]
  );

  const setPortfolioPdfSource = useCallback((source) => {
    setPdfSourceOverride(source);
  }, []);

  const activeStyle =
    (styleOverride.slug === slug ? styleOverride.style : null) ||
    portfolioData?.showcaseStyle ||
    'classic';
  const portfolioTheme = getPortfolioTheme(activeStyle, isDark);

  const activePdfSource = pdfSourceOverride?.slug === slug ? pdfSourceOverride : null;
  const activePdfData = activePdfSource?.data || portfolioData;
  const hideBranding = Boolean(activePdfData?.hideBranding);
  const unfilteredTotalCasesCount = portfolioData?.pagination?.totalItems;
  const hasCasesForLookbook =
    (activePdfData?.cases?.length || 0) > 0 || (unfilteredTotalCasesCount || 0) > 0;
  const canOpenLookbook = Boolean(activePdfData?.allowFlipbook && hasCasesForLookbook);

  const handleOpenLookbookFromNav = useCallback(() => {
    if (!canOpenLookbook) return;
    if (typeof activePdfSource?.onOpenFlipbook === 'function') {
      activePdfSource.onOpenFlipbook();
    } else if (slug) {
      navigate(`/portfolio/${encodeURIComponent(slug)}/flipbook`);
    }
  }, [activePdfSource, canOpenLookbook, navigate, slug]);

  const handleSavePdf = useCallback(async () => {
    if (isExportingPdf || !activePdfData) return;
    setIsExportingPdf(true);
    setPdfProgress(null);
    try {
      const resolvedSlug = activePdfData.slug || slug;
      let casesList;
      let totalCount;

      if (typeof activePdfSource?.fetchCasesForPdf === 'function') {
        const fetched = await activePdfSource.fetchCasesForPdf();
        casesList = fetched.cases;
        totalCount = fetched.totalCasesCount;
      } else {
        const publishedInMemory = (activePdfData.cases || []).filter(
          (c) => c?.isPublished !== false,
        );
        const totalInPortfolio =
          unfilteredTotalCasesCount ??
          activePdfData.pagination?.totalItems ??
          publishedInMemory.length;

        if (
          resolvedSlug &&
          publishedInMemory.length < 40 &&
          totalInPortfolio > publishedInMemory.length
        ) {
          const res = await api.get(
            `/api/portfolio/public/${encodeURIComponent(resolvedSlug)}?page=1&limit=40`,
          );
          const remoteCases = (res?.data?.cases || []).filter(
            (c) => c?.isPublished !== false,
          );
          casesList = remoteCases.length > 0 ? remoteCases : publishedInMemory;
          totalCount =
            typeof res?.data?.pagination?.totalItems === 'number'
              ? res.data.pagination.totalItems
              : totalInPortfolio;
        } else {
          casesList = publishedInMemory;
          totalCount = totalInPortfolio;
        }
      }

      await exportPortfolioPdf({
        portfolio: activePdfData,
        cases: casesList,
        totalCasesCount: totalCount,
        slug: resolvedSlug,
        isArabic,
        onProgress: (progress) => setPdfProgress(progress),
      });
      toast.success(t('public.pdfSaved', 'Portfolio PDF ready!'));
    } catch (err) {
      console.error('Error generating public portfolio PDF:', err);
      toast.error(t('public.pdfFailed', 'Failed to generate portfolio PDF.'));
    } finally {
      setIsExportingPdf(false);
      setPdfProgress(null);
    }
  }, [
    activePdfData,
    activePdfSource,
    isArabic,
    isExportingPdf,
    slug,
    t,
    unfilteredTotalCasesCount,
  ]);

  return (
    <div className={`min-h-screen flex flex-col w-full max-w-full overflow-x-clip transition-colors duration-300 ${portfolioTheme.pageBg}`}>
      {/* Integrated Main Navbar */}
      <PublicNavbar
        portfolioTheme={portfolioTheme}
        hideBranding={hideBranding}
        onSavePdf={activePdfData ? handleSavePdf : null}
        isExportingPdf={isExportingPdf}
        pdfProgress={pdfProgress}
        onOpenLookbook={canOpenLookbook ? handleOpenLookbookFromNav : null}
      />

      {/* ── Page Content ── */}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            <Outlet
              context={{
                setShowcaseStyle,
                portfolioTheme,
                setPortfolioPdfSource,
                unfilteredTotalCasesCount,
                onSavePdf: activePdfData ? handleSavePdf : null,
                isExportingPdf,
              }}
            />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Integrated Main Footer */}
      <PublicFooter portfolioTheme={portfolioTheme} hideBranding={hideBranding} />
    </div>
  );
}
