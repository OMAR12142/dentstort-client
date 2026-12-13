import React, { useState } from 'react';
import { Briefcase, ArrowLeftRight, BookOpen, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PublicCaseCard from './PublicCaseCard';
import FeaturedVideoCard from '../FeaturedVideoCard';
import FeaturedVideoModal from '../FeaturedVideoModal';
import { getPortfolioTheme } from '../../../utils/portfolioTheme';
import { translatePortfolioSpecialty } from '../../../utils/portfolioFormatters';
import { useThemeStore } from '../../../store/themeStore';

/**
 * PublicCaseShowcase — Manages treatment filters, Before & After quick filter,
 * cases grid, and pagination with unified theme styling and truncation-safe category pills.
 */
export default function PublicCaseShowcase({
  cases,
  slug,
  selectedFilter,
  setSelectedFilter,
  beforeAfterOnly: passedBeforeAfter = undefined,
  onToggleBeforeAfter = null,
  onResetFilters = null,
  treatmentTypes = [],
  hasBeforeAfter = null,
  pagination,
  page,
  onPageChange,
  showcaseStyle = 'classic',
  dentistName = '',
  theme: passedTheme = null,
  featuredVideo = null,
  allowFlipbook = false,
  onOpenFlipbook = null,
  isOpeningFlipbook = false,
}) {
  const { t } = useTranslation('portfolio');
  const isDark = useThemeStore((s) => s.isDark);
  const theme = passedTheme || getPortfolioTheme(showcaseStyle, isDark);
  const [internalBeforeAfterOnly, setInternalBeforeAfterOnly] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);

  const isBeforeAfterControlled =
    typeof passedBeforeAfter === 'boolean' && typeof onToggleBeforeAfter === 'function';
  const beforeAfterOnly = isBeforeAfterControlled ? passedBeforeAfter : internalBeforeAfterOnly;

  const isSplitGrid = showcaseStyle === 'radiograph-split';

  const showBeforeAfterFilter =
    typeof hasBeforeAfter === 'boolean'
      ? hasBeforeAfter || beforeAfterOnly
      : (cases || []).some(
          (c) =>
            Boolean(c.beforeImage) &&
            Boolean(c.afterImage) &&
            c.beforeImage !== c.afterImage,
        );

  const orderedTreatmentTypes = ['All'];
  const seenTypes = new Set(['all']);
  (Array.isArray(treatmentTypes) ? treatmentTypes : []).forEach((type) => {
    const cleaned = typeof type === 'string' ? type.trim() : '';
    if (!cleaned) return;
    const lower = cleaned.toLowerCase();
    if (seenTypes.has(lower)) return;
    seenTypes.add(lower);
    orderedTreatmentTypes.push(cleaned);
  });

  const activeBeforeAfterOnly = showBeforeAfterFilter && beforeAfterOnly;

  const filteredCases = isBeforeAfterControlled
    ? cases || []
    : (cases || []).filter((c) => {
        const targetLower = typeof selectedFilter === 'string' ? selectedFilter.toLowerCase() : 'all';
        let matchesTreatment = targetLower === 'all';

        if (!matchesTreatment) {
          const caseTypes = Array.isArray(c.treatmentType)
            ? c.treatmentType
            : c.treatmentType
              ? [c.treatmentType]
              : [];
          const caseCats = [...caseTypes, c.category]
            .filter((item) => typeof item === 'string' && item.trim())
            .map((item) => item.trim().toLowerCase());
          matchesTreatment = caseCats.includes(targetLower);
        }

        if (!matchesTreatment) return false;

        if (activeBeforeAfterOnly) {
          return (
            Boolean(c.beforeImage) &&
            Boolean(c.afterImage) &&
            c.beforeImage !== c.afterImage
          );
        }

        return true;
      });

  const totalItems = pagination?.totalItems || 0;
  const totalPages = pagination?.totalPages || 1;
  const isDefaultFirstPage =
    (!selectedFilter || String(selectedFilter).toLowerCase() === 'all') &&
    !activeBeforeAfterOnly &&
    Number(page || 1) === 1;
  const showFeaturedVideoCard = Boolean(
    featuredVideo?.url && featuredVideo?.isVisible !== false && isDefaultFirstPage,
  );

  const handleResetFilters = () => {
    if (typeof onResetFilters === 'function') {
      onResetFilters();
      return;
    }
    setInternalBeforeAfterOnly(false);
    setSelectedFilter('All');
  };

  return (
    <div id="cases-section" className="pt-1 pb-4">
      <section>
        {/* ── Compact Section Header Bar ── */}
        <header className={`flex flex-wrap items-end justify-between gap-3 pb-4 mb-4 border-b ${theme.hairlineBorder}`}>
          <div className="space-y-0.5">
            <h2 className={`text-xl sm:text-2xl font-extrabold tracking-tight ${theme.textPrimary}`}>
              {t('public.caseShowcase')}
            </h2>
            <p className={`text-xs sm:text-sm font-medium ${theme.textMuted}`}>
              {t('public.documentedJourney')}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className={`px-3 py-1 text-xs font-bold tabular-nums rounded-full ${theme.accentBadge}`}>
              {t('public.totalCases', { count: totalItems })}
            </span>
            {totalPages > 1 && (
              <span className={`text-xs font-bold tabular-nums ${theme.textMuted}`}>
                {t('public.pageOf', { page, total: totalPages })}
              </span>
            )}
          </div>
        </header>

        {/* ── Editorial Digital Lookbook Callout Strip (Elite Portfolios) ── */}
        {(() => {
          const lookbookTotal = totalItems || cases?.length || 0;
          if (!allowFlipbook || lookbookTotal <= 0 || typeof onOpenFlipbook !== 'function') {
            return null;
          }
          return (
            <div className="bg-base-200/80 border border-neutral-light rounded-2xl px-4 py-3 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                  <BookOpen size={17} />
                </div>
                <p className={`text-xs sm:text-sm font-semibold ${theme.textSecondary} truncate`}>
                  {t('flipbook.calloutText', {
                    count: lookbookTotal,
                    defaultValue: `Browse all ${lookbookTotal} documented cases in an interactive digital lookbook`,
                  })}
                </p>
              </div>
              <button
                type="button"
                disabled={isOpeningFlipbook}
                onClick={onOpenFlipbook}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-all disabled:opacity-60 ${theme.primaryBtn}`}
              >
                {isOpeningFlipbook ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <BookOpen size={14} />
                )}
                <span>{t('flipbook.openLookbookBtn', 'Open Lookbook')}</span>
              </button>
            </div>
          );
        })()}

        {/* ── Treatment Filter Bar ('All' + active published categories + conditional Before & After) ── */}
        {(orderedTreatmentTypes.length > 1 || showBeforeAfterFilter || beforeAfterOnly || selectedFilter !== 'All' || filteredCases.length > 0 || showFeaturedVideoCard) && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-5">
            {orderedTreatmentTypes.map((type) => {
              const isActive =
                typeof selectedFilter === 'string' &&
                selectedFilter.toLowerCase() === type.toLowerCase();
              const label = type === 'All' ? t('public.all') : translatePortfolioSpecialty(type, t);
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedFilter(type)}
                  title={label}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer max-w-[180px] truncate ${
                    isActive ? theme.filterActive : theme.filterInactive
                  }`}
                >
                  {label}
                </button>
              );
            })}

            {/* Dedicated Before & After Quick Filter Toggle (shown only when portfolio has Before & After pairs) */}
            {showBeforeAfterFilter && (
              <button
                type="button"
                onClick={() => {
                  if (isBeforeAfterControlled) {
                    onToggleBeforeAfter();
                  } else {
                    setInternalBeforeAfterOnly((prev) => !prev);
                    if (page !== 1) onPageChange(1);
                  }
                }}
                aria-pressed={activeBeforeAfterOnly}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  activeBeforeAfterOnly ? theme.filterActive : theme.filterInactive
                }`}
              >
                <ArrowLeftRight size={13} />
                <span>{t('public.beforeAfter')}</span>
              </button>
            )}
          </div>
        )}

        {filteredCases.length === 0 && !showFeaturedVideoCard ? (
          <div className={`text-center py-14 px-4 rounded-2xl border-2 border-dashed ${theme.cardBg} space-y-3`}>
            <Briefcase size={38} className={`mx-auto ${theme.textMuted} opacity-40`} />
            <p className={`font-bold text-sm ${theme.textMuted}`}>
              {selectedFilter !== 'All' || activeBeforeAfterOnly
                ? t('public.noMatchingCases')
                : t('public.noCases')}
            </p>
            {(selectedFilter !== 'All' || activeBeforeAfterOnly) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className={`inline-flex items-center px-4 py-2 rounded-xl text-xs font-bold ${theme.primaryBtn} transition-colors cursor-pointer`}
              >
                {t('public.showAllCases')}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            <div
              className={
                isSplitGrid
                  ? 'grid grid-cols-2 gap-2.5 sm:gap-5 lg:gap-6'
                  : 'grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5 lg:gap-6'
              }
            >
              {showFeaturedVideoCard && (
                <FeaturedVideoCard
                  video={featuredVideo}
                  onOpen={() => setIsVideoModalOpen(true)}
                  showcaseStyle={showcaseStyle}
                  dentistName={dentistName}
                  theme={theme}
                />
              )}
              {filteredCases.map((c) => (
                <PublicCaseCard
                  key={c._id}
                  caseData={c}
                  slug={slug}
                  showcaseStyle={showcaseStyle}
                  dentistName={dentistName}
                />
              ))}
            </div>

            {/* ── Pagination Controls ── */}
            {totalPages > 1 && (() => {
              const handlePageChange = (newPage) => {
                onPageChange(newPage);
                const el = document.getElementById('cases-section');
                if (el) {
                  const y = el.getBoundingClientRect().top + window.scrollY - 100;
                  window.scrollTo({ top: y, behavior: 'smooth' });
                }
              };

              const getPageNumbers = () => {
                const pages = [];
                if (totalPages <= 5) {
                  for (let i = 1; i <= totalPages; i++) pages.push(i);
                } else {
                  if (page <= 3) {
                    pages.push(1, 2, 3, 4, '...', totalPages);
                  } else if (page >= totalPages - 2) {
                    pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
                  } else {
                    pages.push(1, '...', page - 1, page, page + 1, '...', totalPages);
                  }
                }
                return pages;
              };

              return (
                <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-4 pb-4">
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => handlePageChange(page - 1)}
                    className={`px-3.5 sm:px-5 py-2 rounded-xl text-xs font-bold transition-all border disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer ${theme.filterInactive}`}
                  >
                    {t('public.prev')}
                  </button>

                  <div className="flex items-center gap-1 flex-wrap justify-center">
                    {getPageNumbers().map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={p === '...'}
                        onClick={() => p !== '...' && handlePageChange(p)}
                        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-xs font-bold tabular-nums transition-all ${
                          p === '...'
                            ? `${theme.textMuted} cursor-default`
                            : page === p
                              ? theme.filterActive
                              : `${theme.textMuted} hover:opacity-100 cursor-pointer`
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={page === totalPages}
                    onClick={() => handlePageChange(page + 1)}
                    className={`px-3.5 sm:px-5 py-2 rounded-xl text-xs font-bold transition-all border disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer ${theme.filterInactive}`}
                  >
                    {t('public.next')}
                  </button>
                </div>
              );
            })()}
          </div>
        )}
      </section>

      <FeaturedVideoModal
        isOpen={isVideoModalOpen}
        onClose={() => setIsVideoModalOpen(false)}
        video={featuredVideo}
      />
    </div>
  );
}
