import { useState, useMemo } from 'react';
// eslint-disable-next-line no-unused-vars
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
import { useClinics } from '../hooks/useClinics';
import { usePlan } from '../hooks/usePlan';
import { PlanLockPill, TeaserBlurOverlay } from '../components/subscription/PlanTeaserGate';
import { generatePdfReport, generateCsvReport } from '../utils/exportReport';
import { toLocalDateString } from '../utils/dateUtils';
import PageHeader from '../components/common/PageHeader';
import { CardSkeleton } from '../components/Skeleton';
import Card from '../components/Card';

const MONTH_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const STARTER_TEASER_DATA = {
  summary: {
    totalYearlyEarnings: 148500,
    totalFixedSalaries: 36000,
    totalYearlySessions: 312,
    totalExpenses: 24800,
    totalPatients: 145,
  },
  yearlyTrend: [
    { month: 'Jan', monthNum: 1, earnings: 14200, fixed_salary: 4000, expenses: 2400, sessions: 32 },
    { month: 'Feb', monthNum: 2, earnings: 16800, fixed_salary: 4000, expenses: 2100, sessions: 38 },
    { month: 'Mar', monthNum: 3, earnings: 19400, fixed_salary: 4000, expenses: 3100, sessions: 44 },
    { month: 'Apr', monthNum: 4, earnings: 21100, fixed_salary: 4000, expenses: 2800, sessions: 48 },
    { month: 'May', monthNum: 5, earnings: 23600, fixed_salary: 4000, expenses: 3400, sessions: 51 },
    { month: 'Jun', monthNum: 6, earnings: 27400, fixed_salary: 4000, expenses: 2900, sessions: 58 },
  ],
  monthlyBreakdown: [
    { clinicId: 't1', clinicName: 'Maadi Dental Center', commission: 15800, fixed_salary: 4000, earnings: 19800, expenses: 2100, sessions: 41 },
    { clinicId: 't2', clinicName: 'Zamalek Smile Studio', commission: 11200, fixed_salary: 0, earnings: 11200, expenses: 800, sessions: 17 },
  ],
};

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
          <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center mb-3 sm:mb-4 ring-8 ring-transparent group-hover:ring-current/5 transition-all ${colorClass.replace('text-', 'bg-').replace('500', '500/10')}`}>
            <IconComp size={22} className={colorClass} />
          </div>
          <h3 className={`text-xs sm:text-sm font-bold text-base-content/65 mb-1 truncate ${isRtl ? '' : 'uppercase tracking-wider'}`}>
            {label}
          </h3>
          <p className="text-xl sm:text-2xl lg:text-3xl font-black text-base-content tracking-tight tabular-nums break-words">
            {value}
          </p>
          <p className="text-[11px] sm:text-xs text-base-content/55 mt-1.5 font-medium flex items-center gap-1">
            {subtext}
          </p>
        </div>
      </Card>
    </motion.div>
  );
}

function ModernTooltip({ active, payload, label, t, isRtl, numberLocale }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload || {};
  const primaryDisplay = row.displayMonth || label || row.clinicName;
  const currency = t('common:currency');

  return (
    <div className="bg-base-100/95 backdrop-blur-md p-3.5 sm:p-4 rounded-2xl border border-neutral-light shadow-xl ring-1 ring-black/5">
      <p className={`text-[10px] font-black text-base-content/60 mb-2 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
        {primaryDisplay}
      </p>
      <div className="space-y-1 tabular-nums">
        <p className="text-base sm:text-lg font-black text-primary flex items-center gap-1.5">
          <span>{(Number(payload[0].value) || 0).toLocaleString(numberLocale)}</span>
          <span className={`text-[10px] font-bold opacity-70 ${isRtl ? '' : 'uppercase tracking-wider'}`}>
            {currency}
          </span>
        </p>
        {payload.find((p) => p.dataKey === 'fixed_salary') && (
          <p className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
            <span>+ {(Number(payload.find((p) => p.dataKey === 'fixed_salary').value) || 0).toLocaleString(numberLocale)}</span>
            <span className="text-[10px] opacity-75">{t('subtext.fixed')}</span>
          </p>
        )}
        {payload.find((p) => p.dataKey === 'expenses') && payload.find((p) => p.dataKey === 'expenses').value > 0 && (
          <p className="text-xs sm:text-sm font-bold text-error flex items-center gap-1.5">
            <span>− {(Number(payload.find((p) => p.dataKey === 'expenses').value) || 0).toLocaleString(numberLocale)}</span>
            <span className="text-[10px] opacity-75">{t('subtext.expenses')}</span>
          </p>
        )}
        <p className="text-[11px] font-bold text-base-content/65 flex items-center gap-1.5 mt-1 pt-1 border-t border-neutral-light/50">
          <CheckCircle2 size={12} className="text-success shrink-0" />
          <span>{t('subtext.sessionsCount', { count: row.sessions || 0 })}</span>
        </p>
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const { t, i18n } = useTranslation(['analytics', 'common', 'subscription']);
  const isRtl = i18n.language?.startsWith('ar');
  const numberLocale = isRtl ? 'ar-EG' : 'en-US';
  const { can, openUpgradeModal } = usePlan();
  const canFinancial = can('allowFinancialAnalytics');
  const canExport = can('allowFinancialExports');

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const firstDay = toLocalDateString(new Date(currentYear, currentMonth - 1, 1));
  const lastDay = toLocalDateString(new Date(currentYear, currentMonth, 0));

  const [filterType, setFilterType] = useState('yearly');
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedClinicId, setSelectedClinicId] = useState('');
  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(lastDay);
  const [chartView, setChartView] = useState('both');

  const { data: clinicsData } = useClinics();
  const clinics = useMemo(
    () => (Array.isArray(clinicsData) ? clinicsData : clinicsData?.clinics || []),
    [clinicsData],
  );

  const selectedClinicObj = useMemo(
    () => clinics.find((c) => String(c._id) === String(selectedClinicId)) || null,
    [clinics, selectedClinicId],
  );

  const filters = useMemo(() => {
    const f = { filterType };
    if (filterType === 'yearly') {
      f.year = selectedYear;
      if (selectedMonth > 0) f.month = selectedMonth;
    } else if (filterType === 'custom') {
      f.startDate = startDate;
      f.endDate = endDate;
    }
    if (selectedClinicId) {
      f.clinicId = selectedClinicId;
    }
    return f;
  }, [filterType, selectedYear, selectedMonth, startDate, endDate, selectedClinicId]);

  const { data: liveData, isLoading, isFetching } = useEarningsHistory(filters, { enabled: canFinancial });
  const data = canFinancial ? liveData : STARTER_TEASER_DATA;

  const yearlyTrend = useMemo(() => {
    const raw = data?.yearlyTrend || [];
    return raw.map((point) => {
      const mNum = Number(point.monthNum);
      const localizedMonth =
        mNum >= 1 && mNum <= 12
          ? new Intl.DateTimeFormat(numberLocale, { month: 'short' }).format(new Date(2026, mNum - 1, 1))
          : point.month;
      const yearSuffix = point.year && filterType !== 'yearly' ? ` ${String(point.year).slice(-2)}` : '';
      return {
        ...point,
        displayMonth: `${localizedMonth}${yearSuffix}`,
      };
    });
  }, [data?.yearlyTrend, filterType, numberLocale]);

  const monthlyBreakdown = useMemo(() => data?.monthlyBreakdown || [], [data?.monthlyBreakdown]);
  const summary = useMemo(() => data?.summary || {}, [data?.summary]);

  // Top KPI Cards: reflect the overall selected scope (Full Year when filterType='yearly', Custom range, or All-Time)
  const kpiGrossEarnings = Number(summary.totalYearlyEarnings) || 0;
  const kpiExpenses = Number(summary.totalExpenses) || 0;
  const kpiNetProfit = kpiGrossEarnings - kpiExpenses;
  const kpiSessions = Number(summary.totalYearlySessions) || 0;
  const kpiFixedSalaries =
    typeof summary.totalFixedSalaries === 'number'
      ? summary.totalFixedSalaries
      : yearlyTrend.reduce((sum, m) => sum + (Number(m.fixed_salary) || 0), 0);

  const yearOptions = useMemo(() => {
    const years = [];
    for (let i = currentYear - 5; i <= currentYear + 1; i++) {
      years.push(i);
    }
    return years;
  }, [currentYear]);

  const monthLabel = selectedMonth > 0 ? t(`months.${selectedMonth}`) : t('filters.allYear', 'All Year');

  const filteredBreakdown = useMemo(() => {
    return monthlyBreakdown.filter((clinic) => {
      if (chartView === 'commissions') return clinic.commission > 0;
      if (chartView === 'fixed') return clinic.fixed_salary > 0;
      if (chartView === 'expenses') return (clinic.expenses || 0) > 0;
      return clinic.earnings > 0 || (clinic.expenses || 0) > 0;
    });
  }, [monthlyBreakdown, chartView]);

  const filteredBreakdownTotal = useMemo(() => {
    return filteredBreakdown.reduce((sum, c) => {
      if (chartView === 'commissions') return sum + (c.commission || 0);
      if (chartView === 'fixed') return sum + (c.fixed_salary || 0);
      if (chartView === 'expenses') return sum + (c.expenses || 0);
      return sum + (c.earnings || 0);
    }, 0);
  }, [filteredBreakdown, chartView]);

  const getPeriodLabel = () => {
    if (filterType === 'all') return t('periodLabels.allTime');
    if (filterType === 'custom') return `${startDate || '...'} ${t('labels.to')} ${endDate || '...'}`;
    return selectedMonth > 0 ? `${monthLabel} ${selectedYear}` : String(selectedYear);
  };

  const getBreakdownPeriodBadge = () => {
    if (filterType === 'yearly') {
      return selectedMonth > 0 ? `${t(`months.${selectedMonth}`)} ${selectedYear}` : String(selectedYear);
    }
    return getPeriodLabel();
  };

  const buildExportPayload = () => {
    const isSingleMonthScope = filterType === 'yearly' && selectedMonth > 0;
    const exportSummary = isSingleMonthScope
      ? {
          grossEarnings:
            typeof summary.periodEarnings === 'number'
              ? summary.periodEarnings
              : monthlyBreakdown.reduce((s, c) => s + (c.earnings || 0), 0),
          fixedSalaries:
            typeof summary.periodFixedSalaries === 'number'
              ? summary.periodFixedSalaries
              : monthlyBreakdown.reduce((s, c) => s + (c.fixed_salary || 0), 0),
          totalExpenses:
            typeof summary.periodExpenses === 'number'
              ? summary.periodExpenses
              : monthlyBreakdown.reduce((s, c) => s + (c.expenses || 0), 0),
          totalSessions:
            typeof summary.periodSessions === 'number'
              ? summary.periodSessions
              : monthlyBreakdown.reduce((s, c) => s + (c.sessions || 0), 0),
          totalPatients: summary.totalPatients || 0,
        }
      : {
          grossEarnings: kpiGrossEarnings,
          fixedSalaries: kpiFixedSalaries,
          totalExpenses: kpiExpenses,
          totalSessions: kpiSessions,
          totalPatients: summary.totalPatients || 0,
        };

    const exportOptions = {
      isArabic: isRtl,
      currencyLabel: t('common:currency'),
      clinicLabel: selectedClinicObj?.name || t('filters.allClinics'),
      labels: {
        reportTitle: t('export.reportTitle', isRtl ? 'تقرير الأرباح والمصروفات — DentStory' : 'DentStory Financial Report'),
        reportingPeriod: t('export.reportingPeriod', isRtl ? 'فترة التقرير' : 'Reporting Period'),
        clinicScope: t('filters.clinic'),
        allClinics: t('filters.allClinics'),
        generatedOn: t('export.generatedOn', isRtl ? 'تاريخ الإنشاء' : 'Generated On'),
        summarySection: t('export.summarySection', isRtl ? 'الملخص المالي' : 'Financial Summary'),
        grossEarnings: t('stats.grossEarnings'),
        fixedSalaries: t('export.fixedSalaries', isRtl ? 'الرواتب الثابتة' : 'Fixed Salaries'),
        totalExpenses: t('stats.totalExpenses'),
        netProfit: t('stats.netProfit'),
        totalPatients: t('career.totalPatients'),
        totalSessions: t('stats.totalSessions'),
        breakdownSection: t('export.breakdownSection', isRtl ? 'تفصيل العيادات' : 'Clinic Breakdown'),
        clinic: t('sections.clinic'),
        commissions: t('export.commissions', isRtl ? 'العمولات' : 'Commissions'),
        earnings: t('sections.earnings'),
        fixedSalary: t('subtext.fixed'),
        expenses: t('subtext.expenses'),
        sessions: t('sessions'),
        pdfSuccess: t('export.pdfSuccess', isRtl ? 'تم تحميل تقرير PDF بنجاح!' : 'PDF Report downloaded successfully!'),
        pdfError: t('export.pdfError', isRtl ? 'تعذر إنشاء تقرير PDF.' : 'Failed to generate PDF report.'),
        csvSuccess: t('export.csvSuccess', isRtl ? 'تم تحميل ملف Excel / CSV بنجاح!' : 'CSV Report downloaded successfully!'),
        csvError: t('export.csvError', isRtl ? 'تعذر إنشاء ملف CSV.' : 'Failed to generate CSV report.'),
      },
    };

    return {
      periodLabel: getPeriodLabel(),
      exportSummary,
      exportOptions,
    };
  };

  return (
    <div className="max-w-full overflow-x-hidden space-y-6 sm:space-y-8">
      <PageHeader
        title={t('title')}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>{t('labels.viewing')}</span>
            <span className="text-primary font-bold tabular-nums">{getPeriodLabel()}</span>
            {selectedClinicObj && (
              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold">
                {selectedClinicObj.name}
              </span>
            )}
            {isFetching && (
              <motion.span
                animate={{ opacity: [1, 0.35, 1] }}
                transition={{ repeat: Infinity, duration: 1 }}
                className="inline-block w-2 h-2 rounded-full bg-primary shrink-0"
              />
            )}
          </span>
        }
        actionComponent={
          <>
            {canFinancial && !isLoading && data && (monthlyBreakdown.length > 0 || yearlyTrend.length > 0) && (
              <div className="dropdown dropdown-end w-full sm:w-auto">
                <div
                  tabIndex={0}
                  role="button"
                  className="btn btn-sm bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 w-full sm:w-auto h-11 px-4 flex items-center justify-center gap-2 rounded-xl"
                >
                  <Download size={16} />
                  <span className={`font-bold text-xs ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                    {t('actions.exportReport')}
                  </span>
                </div>
                <ul
                  tabIndex={0}
                  className="dropdown-content z-[100] menu p-2 shadow-2xl bg-base-100 rounded-2xl w-full sm:w-60 mt-2 border border-neutral-light"
                >
                  <li className="menu-title px-3 py-1">
                    <span className={`text-[10px] font-black text-base-content/55 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                      {t('actions.selectFormat')}
                    </span>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        if (!canExport) {
                          openUpgradeModal({ defaultPlan: 'elite', triggerFeature: 'allowFinancialExports' });
                          return;
                        }
                        const { periodLabel, exportSummary, exportOptions } = buildExportPayload();
                        generatePdfReport(
                          periodLabel,
                          exportSummary,
                          monthlyBreakdown,
                          exportSummary.totalPatients,
                          exportSummary.totalSessions,
                          exportOptions,
                        );
                      }}
                      className="flex items-center justify-between gap-2 hover:bg-base-200 text-sm font-medium p-3 rounded-xl"
                    >
                      <span className="flex items-center gap-2">
                        <FileText size={16} className="text-error shrink-0" /> {t('actions.pdfDocument')}
                      </span>
                      {!canExport && <PlanLockPill requiredPlan="elite" />}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        if (!canExport) {
                          openUpgradeModal({ defaultPlan: 'elite', triggerFeature: 'allowFinancialExports' });
                          return;
                        }
                        const { periodLabel, exportSummary, exportOptions } = buildExportPayload();
                        generateCsvReport(
                          periodLabel,
                          exportSummary,
                          monthlyBreakdown,
                          exportSummary.totalPatients,
                          exportSummary.totalSessions,
                          exportOptions,
                        );
                      }}
                      className="flex items-center justify-between gap-2 hover:bg-base-200 text-sm font-medium p-3 rounded-xl"
                    >
                      <span className="flex items-center gap-2">
                        <FileSpreadsheet size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" /> {t('actions.csvSpreadsheet')}
                      </span>
                      {!canExport && <PlanLockPill requiredPlan="elite" />}
                    </button>
                  </li>
                </ul>
              </div>
            )}
          </>
        }
      />

      {/* Multi-stage Filter Toolbar + Clinic Selector */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 bg-base-200/70 p-2.5 rounded-2xl border border-neutral-light w-full">
        <div className={`px-2.5 py-1 flex items-center gap-2 text-[10px] font-black text-base-content/60 sm:border-e border-neutral-light shrink-0 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
          <Filter size={12} />
          <span>{t('labels.range')}</span>
        </div>

        <div className="flex flex-wrap gap-2 items-center flex-1">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className={`select select-sm font-bold text-xs focus:ring-0 cursor-pointer bg-base-100 border border-neutral-light ${isRtl ? '' : 'uppercase tracking-wider'}`}
          >
            <option value="yearly">{t('timeframes.fixedPeriod')}</option>
            <option value="all">{t('timeframes.allTime')}</option>
            <option value="custom">{t('timeframes.customRange')}</option>
          </select>

          {filterType === 'yearly' && (
            <div className="flex flex-wrap gap-2 items-center">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                className="select select-sm bg-base-100 border border-neutral-light font-bold text-xs tabular-nums focus:ring-0 cursor-pointer"
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
                className="select select-sm bg-base-100 border border-neutral-light font-bold text-xs focus:ring-0 cursor-pointer"
              >
                <option value={0}>{t('filters.allYear', 'Full Year')}</option>
                {MONTH_NUMBERS.map((num) => (
                  <option key={num} value={num}>
                    {t(`months.${num}`)}
                  </option>
                ))}
              </select>
            </div>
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
              <span className="text-xs font-bold text-base-content/55">{t('labels.to')}</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                dir="ltr"
                className="input input-sm bg-base-100 border border-neutral-light font-semibold text-xs tabular-nums w-full sm:w-auto"
              />
            </div>
          )}

          {/* Clinic Filter Pill */}
          <select
            value={selectedClinicId}
            onChange={(e) => setSelectedClinicId(e.target.value)}
            className="select select-sm bg-base-100 border border-neutral-light font-bold text-xs focus:ring-0 cursor-pointer ms-auto max-w-full sm:max-w-[200px]"
            aria-label={t('filters.clinic')}
          >
            <option value="">{t('filters.allClinics')}</option>
            {clinics.map((clinic) => (
              <option key={clinic._id} value={clinic._id}>
                {clinic.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading && canFinancial ? (
        <CardSkeleton count={4} />
      ) : (() => {
        const analyticsContent = (
          <div className="space-y-6 sm:space-y-8">
            {/* Summary Cards Grid (Yearly / Active Range Totals) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <StatCard
                icon={DollarSign}
                label={filterType === 'yearly' ? t('stats.grossEarningsYear', { year: selectedYear }) : t('stats.totalEarnings')}
                value={`${kpiGrossEarnings.toLocaleString(numberLocale)} ${t('common:currency')}`}
                subtext={t('subtext.grossEarnings')}
                colorClass="text-emerald-500"
                animationDelay={0}
                isRtl={isRtl}
              />
              <StatCard
                icon={TrendingUp}
                label={filterType === 'yearly' ? t('stats.totalSessionsYear', { year: selectedYear }) : t('stats.totalSessions')}
                value={kpiSessions.toLocaleString(numberLocale)}
                subtext={t('subtext.totalSessions')}
                colorClass="text-sky-500"
                animationDelay={0.08}
                isRtl={isRtl}
              />
              <StatCard
                icon={Receipt}
                label={filterType === 'yearly' ? t('stats.totalExpensesYear', { year: selectedYear, defaultValue: `Expenses ${selectedYear}` }) : t('stats.totalExpenses')}
                value={`${kpiExpenses.toLocaleString(numberLocale)} ${t('common:currency')}`}
                subtext={t('subtext.totalExpenses')}
                colorClass="text-red-500"
                animationDelay={0.16}
                isRtl={isRtl}
              />
              <StatCard
                icon={TrendingDown}
                label={filterType === 'yearly' ? t('stats.netProfitYear', { year: selectedYear, defaultValue: `Net Profit ${selectedYear}` }) : t('stats.netProfit')}
                value={`${kpiNetProfit.toLocaleString(numberLocale)} ${t('common:currency')}`}
                subtext={t('subtext.netProfit')}
                colorClass={kpiNetProfit >= 0 ? 'text-emerald-500' : 'text-red-500'}
                animationDelay={0.24}
                isRtl={isRtl}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
              {/* Main Timeline Trend Chart */}
              <div className="lg:col-span-2">
                <Card className="p-4 sm:p-6 border-neutral-light/60 h-full">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-6 sm:mb-8">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        <BarChart3 size={20} />
                      </div>
                      <h2 className={`text-base sm:text-lg font-black text-base-content ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                        {t('sections.growth')}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={chartView}
                        onChange={(e) => setChartView(e.target.value)}
                        className={`select select-sm font-bold text-xs focus:ring-0 cursor-pointer bg-base-200 border border-neutral-light h-8 min-h-0 ${isRtl ? '' : 'uppercase tracking-wider'}`}
                      >
                        <option value="both">{t('filters.both')}</option>
                        <option value="commissions">{t('filters.commissionsOnly')}</option>
                        <option value="fixed">{t('filters.fixedSalaryOnly')}</option>
                        <option value="expenses">{t('filters.expensesOnly')}</option>
                      </select>
                      <div className={`items-center gap-1 px-3 py-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 rounded-full text-[10px] font-black hidden sm:flex ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                        <ArrowUpRight size={12} />
                        {t('sections.rangeMetrics')}
                      </div>
                    </div>
                  </div>

                  {yearlyTrend.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-base-content/55">
                      <PieChart size={44} className="mb-3 opacity-40" />
                      <p className="text-sm font-semibold">{t('emptyState.noActivity')}</p>
                    </div>
                  ) : (
                    <div className="h-[320px] sm:h-[380px] w-full" dir="ltr">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={yearlyTrend} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorEarnings" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.22} />
                              <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="colorFixedSalary" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#ef4444" stopOpacity={0.22} />
                              <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.12} vertical={false} />
                          <XAxis
                            dataKey="displayMonth"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }}
                            dy={10}
                          />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }}
                            tickFormatter={(val) =>
                              val === 0 ? '0' : Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : String(val)
                            }
                          />
                          <Tooltip
                            content={<ModernTooltip t={t} isRtl={isRtl} numberLocale={numberLocale} />}
                            cursor={{ stroke: '#0EA5E9', strokeWidth: 2, strokeDasharray: '5 5' }}
                          />
                          {(chartView === 'both' || chartView === 'commissions') && (
                            <Area
                              type="monotone"
                              dataKey="earnings"
                              stackId="1"
                              stroke="#0EA5E9"
                              strokeWidth={3.5}
                              fillOpacity={1}
                              fill="url(#colorEarnings)"
                              animationDuration={900}
                            />
                          )}
                          {(chartView === 'both' || chartView === 'fixed') && (
                            <Area
                              type="monotone"
                              dataKey="fixed_salary"
                              stackId="1"
                              stroke="#10b981"
                              strokeWidth={3.5}
                              fillOpacity={1}
                              fill="url(#colorFixedSalary)"
                              animationDuration={900}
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
                              animationDuration={900}
                            />
                          )}
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Card>
              </div>

              {/* Per-Clinic Earnings / Expenses Breakdown */}
              <div className="lg:col-span-1">
                <Card className="p-4 sm:p-6 border-neutral-light/60 h-full flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 shrink-0">
                        <Building2 size={20} />
                      </div>
                      <h2 className={`text-base sm:text-lg font-black text-base-content truncate ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                        {t('sections.clinic')} <span className="text-base-content/50">{t('sections.earnings')}</span>
                      </h2>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-base-200 border border-neutral-light text-[10px] font-bold text-base-content/70 tabular-nums shrink-0">
                      {getBreakdownPeriodBadge()}
                    </span>
                  </div>

                  {filteredBreakdown.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-base-content/55 text-center py-12 px-6">
                      <p className="text-sm font-medium">{t('emptyState.noEarnings')}</p>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col">
                      <div className="flex items-center justify-between p-3 bg-base-200/70 border border-neutral-light/60 rounded-xl mb-4">
                        <span className={`text-[10px] font-black text-base-content/60 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                          {t('common:labels.total')}
                        </span>
                        <span className="text-lg font-black text-base-content tabular-nums">
                          {filteredBreakdownTotal.toLocaleString(numberLocale)}{' '}
                          <span className="text-[10px] text-base-content/60">{t('common:currency')}</span>
                        </span>
                      </div>

                      <div className="space-y-2 max-h-[400px] overflow-y-auto pe-1 custom-scrollbar">
                        {filteredBreakdown.map((clinic, idx) => {
                          const displayValue =
                            chartView === 'commissions'
                              ? clinic.commission || 0
                              : chartView === 'fixed'
                                ? clinic.fixed_salary || 0
                                : chartView === 'expenses'
                                  ? clinic.expenses || 0
                                  : clinic.earnings || 0;
                          const percentage =
                            filteredBreakdownTotal > 0
                              ? Math.round((displayValue / filteredBreakdownTotal) * 100)
                              : 0;

                          return (
                            <motion.div
                              key={clinic.clinicId || idx}
                              initial={{ opacity: 0, x: -8 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: idx * 0.04 }}
                              className="group p-3 rounded-xl transition-all hover:bg-base-200/60 border border-transparent hover:border-neutral-light/60"
                            >
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <p className={`text-xs font-black text-base-content truncate min-w-0 ${isRtl ? '' : 'uppercase tracking-wide'}`}>
                                  {clinic.clinicName}
                                </p>
                                <p className="text-sm font-black text-base-content tabular-nums shrink-0">
                                  {displayValue.toLocaleString(numberLocale)}{' '}
                                  <span className="text-[10px] text-base-content/55">{t('common:currency')}</span>
                                </p>
                              </div>
                              <div className="w-full bg-base-200 rounded-full h-1.5 overflow-hidden">
                                <motion.div
                                  className={`h-1.5 rounded-full ${
                                    chartView === 'expenses'
                                      ? 'bg-gradient-to-r from-error to-amber-500'
                                      : 'bg-gradient-to-r from-primary to-emerald-400'
                                  }`}
                                  initial={{ width: 0 }}
                                  animate={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
                                  transition={{ duration: 0.7, delay: idx * 0.08 }}
                                />
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5">
                                <p className={`text-[10px] font-bold text-base-content/55 tabular-nums ${isRtl ? '' : 'uppercase'}`}>
                                  {t('subtext.sessionsCount', { count: clinic.sessions || 0 })}
                                </p>
                                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                                  {chartView === 'both' && (
                                    <>
                                      <span className="text-[10px] font-bold text-sky-600 dark:text-sky-400">
                                        {(clinic.commission || 0).toLocaleString(numberLocale)} {t('sections.commShort')}
                                      </span>
                                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                        {(clinic.fixed_salary || 0).toLocaleString(numberLocale)} {t('sections.fixedShort')}
                                      </span>
                                      {(clinic.expenses || 0) > 0 && (
                                        <span className="text-[10px] font-bold text-error">
                                          -{(clinic.expenses || 0).toLocaleString(numberLocale)} {t('sections.expShort')}
                                        </span>
                                      )}
                                    </>
                                  )}
                                  <span className="text-[10px] font-black text-primary">{percentage}%</span>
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
        );

        return canFinancial ? (
          analyticsContent
        ) : (
          <TeaserBlurOverlay
            title={t('subscription:gates.financialTeaserTitle')}
            description={t('subscription:gates.financialTeaserDesc')}
            featureKey="allowFinancialAnalytics"
            requiredPlan="pro"
          >
            {analyticsContent}
          </TeaserBlurOverlay>
        );
      })()}
    </div>
  );
}
