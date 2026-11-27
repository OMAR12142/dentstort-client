import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  DollarSign,
  TrendingUp,
  Building2,
  ArrowUpRight,
  Filter,
  CheckCircle2,
  BarChart3,
  PieChart,
  Receipt,
  TrendingDown,
  Download,
  FileText,
  FileSpreadsheet,
} from 'lucide-react';
import { useEarningsHistory } from '../hooks/useAnalytics';
import { generatePdfReport, generateCsvReport } from '../utils/exportReport';
import PageHeader from '../components/common/PageHeader';
import { CardSkeleton } from '../components/Skeleton';
import Card from '../components/Card';

const MONTH_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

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
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ring-8 ring-transparent group-hover:ring-current/5 transition-all ${colorClass.replace('text-', 'bg-').replace('500', '500/10')}`}>
          <Icon size={24} className={colorClass} />
        </div>
        <h3 className={`text-sm font-bold text-base-content/50 mb-1 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{label}</h3>
        <p className="text-3xl font-black text-base-content tracking-tight">
          {value}
        </p>
        <p className="text-xs text-base-content/40 mt-2 font-medium flex items-center gap-1">
          {subtext}
        </p>
      </div>
    </Card>
  </motion.div>
);

const ModernTooltip = ({ active, payload, label, t, isRtl }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-base-100/95 backdrop-blur-md p-4 rounded-2xl border border-neutral-light/50 shadow-xl ring-1 ring-black/5">
      <p className={`text-[10px] font-black text-base-content/40 mb-2 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
        {label || payload[0].payload.clinicName}
      </p>
      <div className="space-y-1">
        <p className="text-lg font-black text-primary flex items-center gap-2">
          {payload[0].value.toLocaleString()} <span className={`text-[10px] font-bold opacity-50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('common:currency')}</span>
        </p>
        {payload.find(p => p.dataKey === 'fixed_salary') && (
          <p className="text-sm font-black text-emerald-500 flex items-center gap-2">
            + {payload.find(p => p.dataKey === 'fixed_salary').value.toLocaleString()} <span className={`text-[10px] font-bold opacity-50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('subtext.fixed')}</span>
          </p>
        )}
        {payload.find(p => p.dataKey === 'expenses') && payload.find(p => p.dataKey === 'expenses').value > 0 && (
          <p className="text-sm font-black text-red-500 flex items-center gap-2">
            − {payload.find(p => p.dataKey === 'expenses').value.toLocaleString()} <span className={`text-[10px] font-bold opacity-50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('subtext.expenses')}</span>
          </p>
        )}
        <p className="text-[11px] font-bold text-base-content/60 flex items-center gap-1.5 mt-1 pt-1 border-t border-neutral-light/30">
          <CheckCircle2 size={12} className="text-success" />
          {t('subtext.sessionsCount', { count: payload[0].payload.sessions })}
        </p>
      </div>
    </div>
  );
};

export default function AnalyticsPage() {
  const { t, i18n } = useTranslation(['analytics', 'common']);
  const isRtl = i18n.language?.startsWith('ar');

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const firstDay = new Date(currentYear, currentMonth - 1, 1).toISOString().split('T')[0];
  const lastDay = new Date(currentYear, currentMonth, 0).toISOString().split('T')[0];

  const [filterType, setFilterType] = useState('yearly');
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(lastDay);
  const [chartView, setChartView] = useState('both');

  const filters = useMemo(() => {
    const f = { filterType };
    if (filterType === 'yearly') {
      f.year = selectedYear;
      if (selectedMonth) f.month = selectedMonth;
    } else if (filterType === 'custom') {
      f.startDate = startDate;
      f.endDate = endDate;
    }
    return f;
  }, [filterType, selectedYear, selectedMonth, startDate, endDate]);

  const { data, isLoading, isFetching } = useEarningsHistory(filters);

  const yearlyTrend = data?.yearlyTrend || [];
  const monthlyBreakdown = data?.monthlyBreakdown || [];
  const summary = data?.summary || {};
  const totalExpenses = summary.totalExpenses || 0;
  const netProfit = (summary.totalYearlyEarnings || 0) - totalExpenses;

  const yearOptions = useMemo(() => {
    const years = [];
    for (let i = currentYear - 5; i <= currentYear + 1; i++) {
      years.push(i);
    }
    return years;
  }, [currentYear]);

  const monthLabel = t(`months.${selectedMonth}`);

  const filteredBreakdown = useMemo(() => {
    return monthlyBreakdown.filter(clinic => {
      if (chartView === 'commissions') return clinic.commission > 0;
      if (chartView === 'fixed') return clinic.fixed_salary > 0;
      if (chartView === 'expenses') return (clinic.expenses || 0) > 0;
      return clinic.earnings > 0;
    });
  }, [monthlyBreakdown, chartView]);

  const filteredBreakdownTotal = useMemo(() => {
    return filteredBreakdown.reduce((sum, c) => {
      if (chartView === 'commissions') return sum + c.commission;
      if (chartView === 'fixed') return sum + c.fixed_salary;
      if (chartView === 'expenses') return sum + (c.expenses || 0);
      return sum + c.earnings;
    }, 0);
  }, [filteredBreakdown, chartView]);

  const getPeriodLabel = () => {
    if (filterType === 'all') return t('periodLabels.allTime');
    if (filterType === 'custom') return `${startDate || '...'} ${t('labels.to')} ${endDate || '...'}`;
    return `${monthLabel} ${selectedYear}`;
  };

  return (
    <div className="max-w-full overflow-x-hidden space-y-8 animate-in fade-in duration-500">
      <PageHeader
        title={t('title')}
        subtitle={
          <>
            {t('labels.viewing')} <span className="text-primary font-bold">{getPeriodLabel()}</span>
            {isFetching && <motion.span animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1 }} className="w-2 h-2 rounded-full bg-primary" />}
          </>
        }
        actionComponent={
          <>
            {!isLoading && data && monthlyBreakdown.length > 0 && (
              <div className="dropdown dropdown-end w-full sm:w-auto">
                <div tabIndex={0} role="button" className="btn btn-sm bg-primary/10 text-primary border-none hover:bg-primary/20 w-full sm:w-auto h-11 px-4 flex items-center justify-center gap-2 rounded-xl">
                  <Download size={16} />
                  <span className={`font-bold text-xs ${isRtl ? '' : 'uppercase tracking-wider'}`}>{t('actions.exportReport')}</span>
                </div>
                <ul tabIndex={0} className="dropdown-content z-[100] menu p-2 shadow-2xl bg-base-100 rounded-2xl w-full sm:w-56 mt-2 border border-slate-200 dark:border-base-content/10">
                  <li className="menu-title px-3 py-1">
                    <span className={`text-[10px] font-black text-base-content/40 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('actions.selectFormat')}</span>
                  </li>
                  <li>
                    <button
                      onClick={() => generatePdfReport(getPeriodLabel(), summary, monthlyBreakdown, summary.totalPatients, summary.totalYearlySessions)}
                      className="flex items-center gap-2 hover:bg-base-200 text-sm font-medium p-3 rounded-xl"
                    >
                      <FileText size={16} className="text-red-500" /> {t('actions.pdfDocument')}
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => generateCsvReport(getPeriodLabel(), summary, monthlyBreakdown, summary.totalPatients, summary.totalYearlySessions)}
                      className="flex items-center gap-2 hover:bg-base-200 text-sm font-medium p-3 rounded-xl"
                    >
                      <FileSpreadsheet size={16} className="text-emerald-500" /> {t('actions.csvSpreadsheet')}
                    </button>
                  </li>
                </ul>
              </div>
            )}
          </>
        }
      />

      {/* Multi-stage Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-base-200/50 p-2 rounded-2xl border border-neutral-light/50 backdrop-blur-sm w-full">
        <div className={`px-3 py-1.5 flex items-center gap-2 text-[10px] font-black text-base-content/40 sm:border-e border-neutral-light/30 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
          <Filter size={12} />
          {t('labels.range')}
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className={`select select-sm select-ghost font-black text-xs focus:ring-0 cursor-pointer bg-base-100/50 ${isRtl ? '' : 'uppercase tracking-widest'}`}
          >
            <option value="yearly">{t('timeframes.fixedPeriod')}</option>
            <option value="all">{t('timeframes.allTime')}</option>
            <option value="custom">{t('timeframes.customRange')}</option>
          </select>

          {filterType === 'yearly' && (
            <div className="flex gap-1 animate-in slide-in-from-right-4 duration-300">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                className={`select select-sm bg-transparent border-0 font-black text-xs focus:ring-0 cursor-pointer ${isRtl ? '' : 'uppercase tracking-widest'}`}
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
                className={`select select-sm bg-transparent border-0 font-black text-xs focus:ring-0 cursor-pointer ${isRtl ? '' : 'uppercase tracking-widest'}`}
              >
                {MONTH_NUMBERS.map((num) => (
                  <option key={num} value={num}>{t(`months.${num}`)}</option>
                ))}
              </select>
            </div>
          )}

          {filterType === 'custom' && (
            <div className="flex gap-2 items-center animate-in slide-in-from-right-4 duration-300">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input input-xs bg-base-100 border-neutral-light/30 font-bold text-[9px] w-28"
              />
              <span className="text-[10px] font-black opacity-30 text-base-content">{t('labels.to')}</span>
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

      {isLoading ? (
        <CardSkeleton count={3} />
      ) : (
        <div className="space-y-8">
          {/* Summary Cards Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              icon={DollarSign}
              label={filterType === 'yearly' ? t('stats.grossEarningsYear', { year: selectedYear }) : t('stats.totalEarnings')}
              value={`${(summary.totalYearlyEarnings || 0).toLocaleString()} ${t('common:currency')}`}
              subtext={t('subtext.grossEarnings')}
              colorClass="text-emerald-500"
              animationDelay={0}
              isRtl={isRtl}
            />
            <StatCard
              icon={TrendingUp}
              label={filterType === 'yearly' ? t('stats.totalSessionsYear', { year: selectedYear }) : t('stats.totalSessions')}
              value={summary.totalYearlySessions}
              subtext={t('subtext.totalSessions')}
              colorClass="text-sky-500"
              animationDelay={0.1}
              isRtl={isRtl}
            />
            <StatCard
              icon={Receipt}
              label={t('stats.totalExpenses')}
              value={`${totalExpenses.toLocaleString()} ${t('common:currency')}`}
              subtext={t('subtext.totalExpenses')}
              colorClass="text-red-500"
              animationDelay={0.2}
              isRtl={isRtl}
            />
            <StatCard
              icon={TrendingDown}
              label={t('stats.netProfit')}
              value={`${netProfit.toLocaleString()} ${t('common:currency')}`}
              subtext={t('subtext.netProfit')}
              colorClass={netProfit >= 0 ? 'text-emerald-500' : 'text-red-500'}
              animationDelay={0.3}
              isRtl={isRtl}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Timeline Trend Chart */}
            <div className="lg:col-span-2 space-y-6">
              <Card className="p-6 border-neutral-light/50 h-full">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary">
                      <BarChart3 size={20} />
                    </div>
                    <h2 className={`text-lg font-black text-base-content ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                      {t('sections.growth')}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={chartView}
                      onChange={(e) => setChartView(e.target.value)}
                      className={`select select-sm select-ghost font-black text-[10px] focus:ring-0 cursor-pointer bg-base-200/50 h-7 min-h-0 ${isRtl ? '' : 'uppercase tracking-widest'}`}
                    >
                      <option value="both">{t('filters.both')}</option>
                      <option value="commissions">{t('filters.commissionsOnly')}</option>
                      <option value="fixed">{t('filters.fixedSalaryOnly')}</option>
                      <option value="expenses">{t('filters.expensesOnly')}</option>
                    </select>
                    <div className={`items-center gap-1 px-3 py-1 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-full text-[10px] font-black hidden sm:flex ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                      <ArrowUpRight size={12} />
                      {t('sections.rangeMetrics')}
                    </div>
                  </div>
                </div>

                {yearlyTrend.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-24 text-base-content/20 italic">
                    <PieChart size={48} className="mb-4 opacity-5" />
                    <p>{t('emptyState.noActivity')}</p>
                  </div>
                ) : (
                  <div className="h-[380px] w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={yearlyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorEarnings" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="colorFixedSalary" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.05} vertical={false} />
                        <XAxis
                          dataKey="month"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 10, fontWeight: 900, fill: '#64748b', textTransform: 'uppercase' }}
                          dy={10}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 10, fontWeight: 900, fill: '#64748b' }}
                          tickFormatter={(val) => `${val / 1000}k`}
                        />
                        <Tooltip content={<ModernTooltip t={t} isRtl={isRtl} />} cursor={{ stroke: '#0EA5E9', strokeWidth: 2, strokeDasharray: '5 5' }} />
                        {(chartView === 'both' || chartView === 'commissions') && (
                          <Area
                            type="monotone"
                            dataKey="earnings"
                            stackId="1"
                            stroke="#0EA5E9"
                            strokeWidth={4}
                            fillOpacity={1}
                            fill="url(#colorEarnings)"
                            animationDuration={1500}
                          />
                        )}
                        {(chartView === 'both' || chartView === 'fixed') && (
                          <Area
                            type="monotone"
                            dataKey="fixed_salary"
                            stackId="1"
                            stroke="#10b981"
                            strokeWidth={4}
                            fillOpacity={1}
                            fill="url(#colorFixedSalary)"
                            animationDuration={1500}
                          />
                        )}
                        {(chartView === 'both' || chartView === 'expenses') && (
                          <Area
                            type="monotone"
                            dataKey="expenses"
                            stroke="#ef4444"
                            strokeWidth={3}
                            fillOpacity={1}
                            fill="url(#colorExpenses)"
                            animationDuration={1500}
                          />
                        )}
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>
            </div>

            {/* Per-Clinic Earnings Breakdown */}
            <div className="lg:col-span-1">
              <Card className="p-6 border-neutral-light/50 h-full flex flex-col">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-violet-500/10 text-violet-500">
                      <Building2 size={20} />
                    </div>
                    <h2 className={`text-lg font-black text-base-content ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                      {t('sections.clinic')} <span className="opacity-30">{t('sections.earnings')}</span>
                    </h2>
                  </div>
                </div>

                {filteredBreakdown.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-base-content/20 italic text-center px-8">
                    <p>{t('emptyState.noEarnings')}</p>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col">
                    <div className="flex items-center justify-between p-3 bg-base-200/50 rounded-xl mb-4">
                      <span className={`text-[10px] font-black text-base-content/40 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>{t('common:labels.total')}</span>
                      <span className="text-lg font-black text-base-content">
                        {filteredBreakdownTotal.toLocaleString()} <span className="text-[10px] opacity-40">{t('common:currency')}</span>
                      </span>
                    </div>

                    <div className="space-y-2 max-h-[400px] overflow-y-auto pe-1 custom-scrollbar">
                      {filteredBreakdown.map((clinic, idx) => {
                        const displayValue = chartView === 'commissions' ? clinic.commission
                          : chartView === 'fixed' ? clinic.fixed_salary
                            : clinic.earnings;
                        const percentage = filteredBreakdownTotal > 0 ? ((displayValue / filteredBreakdownTotal) * 100).toFixed(0) : 0;

                        return (
                          <motion.div
                            key={clinic.clinicId || idx}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            className="group p-3 rounded-xl transition-all hover:bg-base-200/50 border border-transparent hover:border-neutral-light/30"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <p className={`text-xs font-black text-base-content truncate max-w-[140px] ${isRtl ? '' : 'uppercase tracking-wide'}`}>{clinic.clinicName}</p>
                              <p className="text-sm font-black text-base-content">
                                {displayValue.toLocaleString()} <span className="text-[8px] opacity-40">{t('common:currency')}</span>
                              </p>
                            </div>
                            <div className="w-full bg-base-200 rounded-full h-1.5">
                              <motion.div
                                className="h-1.5 rounded-full bg-gradient-to-r from-primary to-emerald-400"
                                initial={{ width: 0 }}
                                animate={{ width: `${percentage}%` }}
                                transition={{ duration: 0.8, delay: idx * 0.1 }}
                              />
                            </div>
                            <div className="flex items-center justify-between mt-1.5">
                              <p className={`text-[9px] font-bold text-base-content/30 ${isRtl ? '' : 'uppercase'}`}>{t('subtext.sessionsCount', { count: clinic.sessions })}</p>
                              <div className="flex items-center gap-2">
                                {chartView === 'both' && (
                                  <>
                                    <span className="text-[8px] font-bold text-sky-500">{clinic.commission.toLocaleString()} {t('sections.commShort')}</span>
                                    <span className="text-[8px] font-bold text-emerald-500">{clinic.fixed_salary.toLocaleString()} {t('sections.fixedShort')}</span>
                                    {(clinic.expenses || 0) > 0 && (
                                      <span className="text-[8px] font-bold text-red-500">-{clinic.expenses.toLocaleString()} {t('sections.expShort')}</span>
                                    )}
                                  </>
                                )}
                                <span className="text-[9px] font-black text-primary">{percentage}%</span>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
