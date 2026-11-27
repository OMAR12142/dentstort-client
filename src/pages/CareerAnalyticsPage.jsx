import { useState, useMemo } from 'react';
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
import { CardSkeleton } from '../components/Skeleton';
import Card from '../components/Card';

const COLORS = [
  '#0EA5E9', '#14B8A6', '#F59E0B', '#8B5CF6', '#EF4444',
  '#EC4899', '#06B6D4', '#10B981', '#F97316',
];

const StatCard = ({ icon: Icon, label, value, subtext, colorClass, animationDelay = 0, isRtl = false }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: animationDelay }}
  >
    <Card className="relative overflow-hidden group hover:shadow-md transition-all border-neutral-light/50">
      <div className={`absolute top-0 end-0 w-32 h-32 -me-8 -mt-8 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity ${colorClass}`}>
        <Icon size={120} />
      </div>
      <div className="relative z-10">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 transition-all ${colorClass.replace('text-', 'bg-').replace('500', '500/10').replace('600', '600/10')}`}>
          <Icon size={24} className={colorClass} />
        </div>
        <h3 className={`text-sm font-bold text-base-content/50 mb-1 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{label}</h3>
        <p className="text-4xl font-black text-base-content tracking-tight">
          {value}
        </p>
        <p className={`text-[10px] font-black text-base-content/30 mt-2 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
          {subtext}
        </p>
      </div>
    </Card>
  </motion.div>
);

const ModernTooltip = ({ active, payload, t, isRtl }) => {
  if (!active || !payload?.length) return null;
  const cat = payload[0].payload.category;
  return (
    <div className="bg-base-100/95 backdrop-blur-md p-4 rounded-2xl border border-neutral-light/50 shadow-xl ring-1 ring-black/5">
      <p className={`text-[10px] font-black text-base-content/40 mb-2 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
        {t(`sessions:defaultCategories.${cat}`, cat)}
      </p>
      <div className="space-y-1">
        <p className="text-lg font-black text-primary flex items-center gap-2">
          {payload[0].value} <span className={`text-[10px] font-bold opacity-50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('sessions')}</span>
        </p>
        <p className="text-[11px] font-bold text-base-content/60 flex items-center gap-1.5 mt-1 pt-1 border-t border-neutral-light/30">
          <CheckCircle2 size={12} className="text-success" />
          {((payload[0].value / payload[0].payload.total) * 100).toFixed(1)}% {t('weight')}
        </p>
      </div>
    </div>
  );
};

export default function CareerAnalyticsPage() {
  const { t, i18n } = useTranslation(['analytics', 'sessions', 'common']);
  const isRtl = i18n.language?.startsWith('ar');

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

  const { data: treatmentData, isLoading, isFetching } = useTreatmentDistribution(filters);

  const treatments = treatmentData?.treatmentDistribution || [];
  const totalTreatments = treatments.reduce((s, item) => s + item.count, 0);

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

  return (
    <div className="max-w-full overflow-x-hidden space-y-8 animate-in fade-in duration-500">
      {/* Header & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-2 border-b border-neutral-light/30">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-2 h-8 bg-sky-500 rounded-full transition-all duration-300" />
            <h1 className={`text-3xl sm:text-4xl font-black text-base-content tracking-tight transition-all duration-300 ${isRtl ? '' : 'uppercase italic'}`}>
              {t('careerTitle')}
            </h1>
          </div>
          <p className="text-base-content/50 text-sm font-medium ms-5 flex items-center gap-2">
            {t('benchmarkedAgainst')} <span className="text-primary font-bold">{getPeriodLabel()}</span>
            {isFetching && <motion.span animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1 }} className="w-2 h-2 rounded-full bg-primary" />}
          </p>
        </div>

        {/* Unified Filter Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-base-200/50 p-2 rounded-2xl border border-neutral-light/50 backdrop-blur-sm self-start">
          <div className={`px-3 py-1.5 flex items-center gap-2 text-[10px] font-black text-base-content/40 sm:border-e border-neutral-light/30 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
            <Filter size={12} />
            {t('period')}
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className={`select select-sm select-ghost font-black text-xs focus:ring-0 cursor-pointer bg-base-100/50 ${isRtl ? '' : 'uppercase tracking-widest'}`}
            >
              <option value="all">{t('timeframes.fullCareer')}</option>
              <option value="yearly">{t('timeframes.annualView')}</option>
              <option value="custom">{t('timeframes.customRange')}</option>
            </select>

            {filterType === 'yearly' && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                className={`select select-sm bg-transparent border-0 font-black text-xs focus:ring-0 cursor-pointer animate-in slide-in-from-right-4 duration-300 ${isRtl ? '' : 'uppercase tracking-widest'}`}
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            )}

            {filterType === 'custom' && (
              <div className="flex gap-2 items-center animate-in slide-in-from-right-4 duration-300">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="input input-xs bg-base-100 border-neutral-light/30 font-bold text-[9px] w-28"
                />
                <span className="text-[10px] font-black opacity-30 text-base-content">{t('to')}</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="input input-xs bg-base-100 border-neutral-light/30 font-bold text-[9px] w-28"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {isLoading ? (
        <CardSkeleton count={2} />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-6">
            <StatCard
              icon={Stethoscope}
              label={filterType === 'all' ? t('careerStats.totalTreatments') : t('careerStats.periodTreatments')}
              value={totalTreatments}
              subtext={t('careerStats.completedSessions')}
              colorClass="text-emerald-500"
              animationDelay={0}
              isRtl={isRtl}
            />
            <StatCard
              icon={Award}
              label={filterType === 'all' ? t('careerStats.treatmentTypes') : t('careerStats.activeTreatments')}
              value={treatments.length}
              subtext={t('careerStats.differentCategories')}
              colorClass="text-sky-500"
              animationDelay={0.1}
              isRtl={isRtl}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <Card className="p-6 border-neutral-light/50 h-full flex flex-col">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary">
                      <PieIcon size={20} />
                    </div>
                    <h2 className={`text-lg font-black text-base-content ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                      {t('expertiseDistribution')}
                    </h2>
                  </div>
                  <div className={`flex items-center gap-1 px-3 py-1 bg-sky-50 dark:bg-sky-900/20 text-sky-600 rounded-full text-[10px] font-black ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                    <Target size={12} />
                    {t('rangeIndexed')}
                  </div>
                </div>

                {treatments.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center py-24 text-base-content/20 italic">
                    <p>{t('emptyState.noTreatments')}</p>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col lg:flex-row items-center gap-8">
                    <div className="h-[320px] w-full lg:w-1/2 relative">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={treatments.map((item) => ({
                              ...item,
                              total: totalTreatments,
                            }))}
                            cx="50%"
                            cy="50%"
                            innerRadius={70}
                            outerRadius={100}
                            paddingAngle={4}
                            dataKey="count"
                            stroke="none"
                            animationBegin={300}
                            animationDuration={1000}
                          >
                            {treatments.map((_, i) => (
                              <Cell key={i} fill={COLORS[i % COLORS.length]} cornerRadius={6} />
                            ))}
                          </Pie>
                          <Tooltip content={<ModernTooltip t={t} isRtl={isRtl} />} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <p className={`text-[10px] font-black text-base-content/30 ${isRtl ? '' : 'uppercase tracking-[0.3em]'}`}>{t('sections.cases')}</p>
                        <p className="text-2xl font-black text-base-content leading-none mt-1">
                          {totalTreatments}
                        </p>
                      </div>
                    </div>

                    <div className="flex-1 w-full space-y-4">
                      <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 relative overflow-hidden group">
                        <div className="absolute top-0 end-0 p-4 opacity-10 group-hover:rotate-12 transition-transform">
                          <Lightbulb size={64} className="text-primary" />
                        </div>
                        <h3 className={`text-sm font-black text-primary mb-3 flex items-center gap-2 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                          <Award size={18} />
                          {t('expertiseSpotlight')}
                        </h3>
                        {topTreatment ? (
                          <div className="space-y-2">
                            <p className={`text-2xl font-black text-base-content leading-tight ${isRtl ? '' : 'uppercase italic'}`}>
                              {t(`sessions:defaultCategories.${topTreatment.category}`, topTreatment.category)}
                            </p>
                            <p className="text-sm text-base-content/60 font-medium leading-relaxed">
                              {t('representingPrefix')}{' '}
                              <span className="text-primary font-black">{topPercentage}%</span>{' '}
                              {t('representingSuffix')}
                            </p>
                            <div className="pt-2">
                              <button className={`text-[10px] font-black text-primary flex items-center gap-1 hover:gap-2 transition-all ${isRtl ? '' : 'uppercase'}`}>
                                {t('analyzeDomainBenchmarks')} <ChevronRight size={12} className="rtl:rotate-180" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-base-content/50 italic font-medium">{t('emptyState.selectPeriod')}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            </div>

            <div className="lg:col-span-1">
              <Card className="p-6 border-neutral-light/50 h-full">
                <div className="flex items-center gap-3 mb-8">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
                    <Target size={20} />
                  </div>
                  <h2 className={`text-lg font-black text-base-content ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                    {t('areasOfFocus')}
                  </h2>
                </div>

                <div className="space-y-3 max-h-[500px] overflow-y-auto pe-2 custom-scrollbar">
                  {treatments.map((item, i) => (
                    <div key={item.category} className="group flex items-center justify-between p-3 rounded-xl transition-all hover:bg-base-200/50 border border-transparent hover:border-neutral-light/30">
                      <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                        <div className="min-w-0">
                          <p className={`text-xs font-black text-base-content truncate max-w-[140px] ${isRtl ? '' : 'uppercase tracking-wide italic'}`}>
                            {t(`sessions:defaultCategories.${item.category}`, item.category)}
                          </p>
                          <p className={`text-[9px] font-bold text-base-content/30 ${isRtl ? '' : 'uppercase tracking-tighter'}`}>
                            {((item.count / totalTreatments) * 100).toFixed(1)}% {t('weight')}
                          </p>
                        </div>
                      </div>
                      <div className="text-end">
                        <p className="text-[13px] font-black text-base-content">{item.count}</p>
                        <p className={`text-[9px] font-black text-primary opacity-60 ${isRtl ? '' : 'uppercase tracking-tighter'}`}>{t('sections.cases')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
