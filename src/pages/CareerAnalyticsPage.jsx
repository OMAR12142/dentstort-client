import { useState, useMemo, useRef } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  PieChart,
  Pie,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  Lightbulb,
  Stethoscope,
  Award,
  Target,
  CheckCircle2,
  PieChart as PieIcon,
  ChevronRight,
  Filter,
} from 'lucide-react';
import { useTreatmentDistribution } from '../hooks/useAnalytics';
import { usePlan } from '../hooks/usePlan';
import { TeaserBlurOverlay } from '../components/subscription/PlanTeaserGate';
import { CardSkeleton } from '../components/Skeleton';
import Card from '../components/Card';

const COLORS = [
  '#0EA5E9', '#14B8A6', '#F59E0B', '#8B5CF6', '#EF4444',
  '#EC4899', '#06B6D4', '#10B981', '#F97316',
];

const STARTER_CAREER_TEASER = [
  { category: 'Endo', count: 84 },
  { category: 'Restorative', count: 62 },
  { category: 'Fixed', count: 48 },
  { category: 'Implant', count: 31 },
  { category: 'Surgery', count: 19 },
];

function StatCard({ icon, label, value, subtext, colorClass, animationDelay = 0, isRtl = false }) {
  const IconComp = icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: animationDelay }}
    >
      <Card className="relative overflow-hidden group hover:shadow-md transition-all border-neutral-light/60 h-full">
        <div className={`absolute top-0 end-0 w-28 h-28 -me-6 -mt-6 opacity-[0.04] group-hover:opacity-[0.07] transition-opacity ${colorClass}`}>
          <IconComp size={112} />
        </div>
        <div className="relative z-10 min-w-0">
          <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center mb-3 sm:mb-4 transition-all ${colorClass.replace('text-', 'bg-').replace('500', '500/10').replace('600', '600/10')}`}>
            <IconComp size={22} className={colorClass} />
          </div>
          <h3 className={`text-xs sm:text-sm font-bold text-base-content/65 mb-1 truncate ${isRtl ? '' : 'uppercase tracking-wider'}`}>
            {label}
          </h3>
          <p className="text-2xl sm:text-4xl font-black text-base-content tracking-tight tabular-nums">
            {value}
          </p>
          <p className={`text-[10px] sm:text-xs font-bold text-base-content/55 mt-1.5 ${isRtl ? '' : 'uppercase tracking-wider'}`}>
            {subtext}
          </p>
        </div>
      </Card>
    </motion.div>
  );
}

function ModernTooltip({ active, payload, t, isRtl, numberLocale }) {
  if (!active || !payload?.length) return null;
  const cat = payload[0].payload.category;
  const count = Number(payload[0].value) || 0;
  const total = Number(payload[0].payload.total) || 1;
  return (
    <div className="bg-base-100/95 backdrop-blur-md p-3.5 sm:p-4 rounded-2xl border border-neutral-light shadow-xl ring-1 ring-black/5">
      <p className={`text-[10px] font-black text-base-content/60 mb-2 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
        {t(`sessions:defaultCategories.${cat}`, cat)}
      </p>
      <div className="space-y-1 tabular-nums">
        <p className="text-lg font-black text-primary flex items-center gap-2">
          <span>{count.toLocaleString(numberLocale)}</span>
          <span className={`text-[10px] font-bold opacity-70 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
            {t('sessions')}
          </span>
        </p>
        <p className="text-[11px] font-bold text-base-content/65 flex items-center gap-1.5 mt-1 pt-1 border-t border-neutral-light/50">
          <CheckCircle2 size={12} className="text-success shrink-0" />
          <span>{((count / total) * 100).toFixed(1)}% {t('weight')}</span>
        </p>
      </div>
    </div>
  );
}

export default function CareerAnalyticsPage() {
  const { t, i18n } = useTranslation(['analytics', 'sessions', 'common', 'subscription']);
  const isRtl = i18n.language?.startsWith('ar');
  const numberLocale = isRtl ? 'ar-EG' : 'en-US';
  const { can } = usePlan();
  const canCareer = can('allowCareerAnalytics');
  const areasFocusRef = useRef(null);
  const [highlightFocus, setHighlightFocus] = useState(false);

  const currentYear = new Date().getFullYear();
  const [filterType, setFilterType] = useState('all');
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const yearOptions = useMemo(() => {
    const years = [];
    for (let i = currentYear - 5; i <= currentYear + 1; i++) {
      years.push(i);
    }
    return years;
  }, [currentYear]);

  const filters = useMemo(() => {
    const f = { filterType };
    if (filterType === 'yearly') f.year = selectedYear;
    if (filterType === 'custom') {
      f.startDate = startDate;
      f.endDate = endDate;
    }
    return f;
  }, [filterType, selectedYear, startDate, endDate]);

  const { data: treatmentData, isLoading, isFetching } = useTreatmentDistribution(filters, { enabled: canCareer });

  const treatments = useMemo(
    () => (canCareer ? treatmentData?.treatmentDistribution || [] : STARTER_CAREER_TEASER),
    [canCareer, treatmentData?.treatmentDistribution],
  );
  const totalTreatments = treatments.reduce((s, item) => s + (item.count || 0), 0);

  const topTreatment = treatments.length > 0
    ? treatments.reduce((max, item) => (item.count > max.count ? item : max))
    : null;
  const topPercentage = topTreatment && totalTreatments > 0
    ? Math.round((topTreatment.count / totalTreatments) * 100)
    : 0;

  const getPeriodLabel = () => {
    if (filterType === 'all') return t('periodLabels.allTime');
    if (filterType === 'custom') return t('periodLabels.customRange', { start: startDate || '...', end: endDate || '...' });
    return t('periodLabels.annualReview', { year: selectedYear });
  };

  const handleJumpToBenchmarks = () => {
    areasFocusRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightFocus(true);
    setTimeout(() => setHighlightFocus(false), 1600);
  };

  return (
    <div className="max-w-full overflow-x-hidden space-y-6 sm:space-y-8">
      {/* Header & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6 pb-3 border-b border-neutral-light/50">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-2 h-8 bg-sky-500 rounded-full shrink-0" />
            <h1 className={`text-2xl sm:text-4xl font-black text-base-content tracking-tight ${isRtl ? '' : 'uppercase italic'}`}>
              {t('careerTitle')}
            </h1>
          </div>
          <p className="text-base-content/65 text-sm font-medium ms-5 flex flex-wrap items-center gap-2">
            <span>{t('benchmarkedAgainst')}</span>
            <span className="text-primary font-bold tabular-nums">{getPeriodLabel()}</span>
            {isFetching && (
              <motion.span
                animate={{ opacity: [1, 0.35, 1] }}
                transition={{ repeat: Infinity, duration: 1 }}
                className="inline-block w-2 h-2 rounded-full bg-primary shrink-0"
              />
            )}
          </p>
        </div>

        {/* Unified Filter Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 bg-base-200/70 p-2.5 rounded-2xl border border-neutral-light w-full lg:w-auto">
          <div className={`px-2.5 py-1 flex items-center gap-2 text-[10px] font-black text-base-content/60 sm:border-e border-neutral-light shrink-0 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
            <Filter size={12} />
            <span>{t('period')}</span>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className={`select select-sm font-bold text-xs focus:ring-0 cursor-pointer bg-base-100 border border-neutral-light ${isRtl ? '' : 'uppercase tracking-wider'}`}
            >
              <option value="all">{t('timeframes.fullCareer')}</option>
              <option value="yearly">{t('timeframes.annualView')}</option>
              <option value="custom">{t('timeframes.customRange')}</option>
            </select>

            {filterType === 'yearly' && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                className="select select-sm bg-base-100 border border-neutral-light font-bold text-xs tabular-nums focus:ring-0 cursor-pointer"
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            )}

            {filterType === 'custom' && (
              <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  dir="ltr"
                  className="input input-sm bg-base-100 border border-neutral-light font-semibold text-xs tabular-nums w-full sm:w-auto"
                />
                <span className="text-xs font-bold text-base-content/55">{t('to')}</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  dir="ltr"
                  className="input input-sm bg-base-100 border border-neutral-light font-semibold text-xs tabular-nums w-full sm:w-auto"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {isLoading && canCareer ? (
        <CardSkeleton count={2} />
      ) : (() => {
        const careerBody = (
          <div className="space-y-6 sm:space-y-8">
            <div className="grid grid-cols-2 gap-3 sm:gap-6">
              <StatCard
                icon={Stethoscope}
                label={filterType === 'all' ? t('careerStats.totalTreatments') : t('careerStats.periodTreatments')}
                value={totalTreatments.toLocaleString(numberLocale)}
                subtext={t('careerStats.completedSessions')}
                colorClass="text-emerald-500"
                animationDelay={0}
                isRtl={isRtl}
              />
              <StatCard
                icon={Award}
                label={filterType === 'all' ? t('careerStats.treatmentTypes') : t('careerStats.activeTreatments')}
                value={treatments.length.toLocaleString(numberLocale)}
                subtext={t('careerStats.differentCategories')}
                colorClass="text-sky-500"
                animationDelay={0.08}
                isRtl={isRtl}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
              <div className="lg:col-span-2">
                <Card className="p-4 sm:p-6 border-neutral-light/60 h-full flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-6 sm:mb-8">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        <PieIcon size={20} />
                      </div>
                      <h2 className={`text-base sm:text-lg font-black text-base-content ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                        {t('expertiseDistribution')}
                      </h2>
                    </div>
                    <div className={`flex items-center gap-1 px-3 py-1 bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 rounded-full text-[10px] font-black ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                      <Target size={12} />
                      <span>{t('rangeIndexed')}</span>
                    </div>
                  </div>

                  {treatments.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-20 text-base-content/55">
                      <p className="text-sm font-medium">{t('emptyState.noTreatments')}</p>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col lg:flex-row items-center gap-6 sm:gap-8">
                      <div className="h-[280px] sm:h-[320px] w-full lg:w-1/2 relative" dir="ltr">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={treatments.map((item) => ({
                                ...item,
                                total: totalTreatments,
                              }))}
                              cx="50%"
                              cy="50%"
                              innerRadius={68}
                              outerRadius={98}
                              paddingAngle={4}
                              dataKey="count"
                              stroke="none"
                              animationBegin={200}
                              animationDuration={850}
                            >
                              {treatments.map((_, i) => (
                                <Cell key={i} fill={COLORS[i % COLORS.length]} cornerRadius={6} />
                              ))}
                            </Pie>
                            <Tooltip content={<ModernTooltip t={t} isRtl={isRtl} numberLocale={numberLocale} />} />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <p className={`text-[10px] font-black text-base-content/55 ${isRtl ? '' : 'uppercase tracking-[0.25em]'}`}>
                            {t('sections.cases')}
                          </p>
                          <p className="text-2xl font-black text-base-content leading-none mt-1 tabular-nums">
                            {totalTreatments.toLocaleString(numberLocale)}
                          </p>
                        </div>
                      </div>

                      <div className="flex-1 w-full space-y-4">
                        <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 sm:p-6 relative overflow-hidden group">
                          <div className="absolute top-0 end-0 p-4 opacity-10 group-hover:rotate-12 transition-transform">
                            <Lightbulb size={64} className="text-primary" />
                          </div>
                          <h3 className={`text-xs sm:text-sm font-black text-primary mb-3 flex items-center gap-2 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                            <Award size={18} />
                            <span>{t('expertiseSpotlight')}</span>
                          </h3>
                          {topTreatment ? (
                            <div className="space-y-2">
                              <p className={`text-xl sm:text-2xl font-black text-base-content leading-tight ${isRtl ? '' : 'uppercase italic'}`}>
                                {t(`sessions:defaultCategories.${topTreatment.category}`, topTreatment.category)}
                              </p>
                              <p className="text-sm text-base-content/70 font-medium leading-relaxed">
                                {t('representingPrefix')}{' '}
                                <span className="text-primary font-black tabular-nums">{topPercentage}%</span>{' '}
                                {t('representingSuffix')}
                              </p>
                              <div className="pt-2">
                                <button
                                  type="button"
                                  onClick={handleJumpToBenchmarks}
                                  className={`text-xs font-black text-primary inline-flex items-center gap-1 hover:gap-2 transition-all cursor-pointer ${isRtl ? '' : 'uppercase'}`}
                                >
                                  <span>{t('analyzeDomainBenchmarks')}</span>
                                  <ChevronRight size={13} className="rtl:rotate-180" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-base-content/60 font-medium">{t('emptyState.selectPeriod')}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </Card>
              </div>

              <div className="lg:col-span-1" ref={areasFocusRef}>
                <Card
                  className={`p-4 sm:p-6 h-full transition-all duration-300 ${
                    highlightFocus ? 'border-primary ring-2 ring-primary/30' : 'border-neutral-light/60'
                  }`}
                >
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <Target size={20} />
                    </div>
                    <h2 className={`text-base sm:text-lg font-black text-base-content ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                      {t('areasOfFocus')}
                    </h2>
                  </div>

                  {treatments.length === 0 ? (
                    <div className="py-12 text-center text-base-content/55 text-sm font-medium">
                      {t('emptyState.noTreatments')}
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[500px] overflow-y-auto pe-1 custom-scrollbar">
                      {treatments.map((item, i) => {
                        const pct = totalTreatments > 0 ? ((item.count / totalTreatments) * 100).toFixed(1) : '0.0';
                        return (
                          <div
                            key={item.category}
                            className="group flex items-center justify-between gap-3 p-3 rounded-xl transition-all hover:bg-base-200/60 border border-transparent hover:border-neutral-light/60"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                              <div className="min-w-0">
                                <p className={`text-xs font-black text-base-content truncate ${isRtl ? '' : 'uppercase tracking-wide'}`}>
                                  {t(`sessions:defaultCategories.${item.category}`, item.category)}
                                </p>
                                <p className={`text-[10px] font-bold text-base-content/55 tabular-nums ${isRtl ? '' : 'uppercase'}`}>
                                  {pct}% {t('weight')}
                                </p>
                              </div>
                            </div>
                            <div className="text-end shrink-0 tabular-nums">
                              <p className="text-sm font-black text-base-content">
                                {(item.count || 0).toLocaleString(numberLocale)}
                              </p>
                              <p className={`text-[10px] font-bold text-primary ${isRtl ? '' : 'uppercase'}`}>
                                {t('sections.cases')}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          </div>
        );

        return canCareer ? (
          careerBody
        ) : (
          <TeaserBlurOverlay
            title={t('subscription:gates.careerTeaserTitle')}
            description={t('subscription:gates.careerTeaserDesc')}
            featureKey="allowCareerAnalytics"
            requiredPlan="pro"
          >
            {careerBody}
          </TeaserBlurOverlay>
        );
      })()}
    </div>
  );
}
