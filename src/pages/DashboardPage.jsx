import { useState, useMemo } from 'react';
import { motion as Motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  DollarSign,
  CalendarClock,
  UserPlus,
  ClipboardPlus,
  Calendar,
  CalendarCheck,
  Clock,
  ListTodo,
  ArrowRight,
  Zap,
  MapPin,
  Plus,
  Receipt,
  TrendingUp,
  TrendingDown,
  Lock,
  Sun,
  Sunset,
  Moon,
  Copy,
  Check,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { usePlan } from '../hooks/usePlan';
import { useClinics } from '../hooks/useClinics';
import { useDashboardStats } from '../hooks/useAnalytics';
import { usePatients } from '../hooks/usePatients';
import { useTodaysAppointments } from '../hooks/useAppointments';
import { useTasks, useToggleTask } from '../hooks/useTasks';
import DashboardSkeleton from '../components/skeletons/DashboardSkeleton';
import ErrorState from '../components/common/ErrorState';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/Card';
import PatientModal from '../components/PatientModal';
import LogSessionModal from '../components/LogSessionModal';
import WhatsAppIcon from '../components/WhatsAppIcon';

const timeframeKeys = [
  { value: 'monthly', labelKey: 'timeframe.thisMonth' },
  { value: 'yearly', labelKey: 'timeframe.thisYear' },
  { value: 'all', labelKey: 'timeframe.allTime' },
];

const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function parseMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string' || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function isShiftActiveNow(startTime, endTime) {
  const start = parseMinutes(startTime);
  const end = parseMinutes(endTime);
  if (start === null || end === null) return false;
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  return cur >= start && cur <= end;
}

export default function DashboardPage() {
  const { t, i18n } = useTranslation(['dashboard', 'common', 'subscription']);
  const isRtl = i18n.language?.startsWith('ar');
  const numLocale = isRtl ? 'ar-EG' : 'en-US';
  const { can, openUpgradeModal } = usePlan();
  const [timeframe, setTimeframe] = useState('monthly');
  const [copiedClinicId, setCopiedClinicId] = useState(null);
  const [togglingTaskId, setTogglingTaskId] = useState(null);

  const formatLocalizedTime = (timeStr) => {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const hour = parseInt(hours, 10);
    if (!Number.isFinite(hour)) return timeStr;
    const ampm = hour >= 12 ? t('common:time.pm') : t('common:time.am');
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const {
    data: stats,
    isLoading: loadStats,
    isFetching: isFetchingStats,
    isError: isErrorStats,
    error: errorStats,
    refetch: refetchStats,
  } = useDashboardStats(timeframe);
  const {
    isLoading: loadP,
    isError: isErrorP,
    error: errorP,
    refetch: refetchP,
  } = usePatients({ page: 1, limit: 5 });
  const {
    data: appointmentsData,
    isLoading: loadA,
    isError: isErrorA,
    error: errorA,
    refetch: refetchA,
  } = useTodaysAppointments();
  const {
    data: tasksData,
    isLoading: loadT,
    isError: isErrorT,
    error: errorT,
    refetch: refetchT,
  } = useTasks();
  const {
    data: clinicsData,
    isLoading: loadC,
    isError: isErrorC,
    error: errorC,
    refetch: refetchC,
  } = useClinics();
  const { mutate: toggleTask } = useToggleTask();

  const [showAddPatient, setShowAddPatient] = useState(false);
  const [logSessionModalOpen, setLogSessionModalOpen] = useState(false);
  const [logSessionPatientId, setLogSessionPatientId] = useState('');
  const [logSessionLinkedAptId, setLogSessionLinkedAptId] = useState('');
  const [showLogSession, setShowLogSession] = useState(false);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return { text: t('greetingMorning', 'Good Morning'), icon: Sun };
    if (hour < 18) return { text: t('greetingAfternoon', 'Good Afternoon'), icon: Sunset };
    return { text: t('greetingEvening', 'Good Evening'), icon: Moon };
  }, [t]);

  const getTimeframeLabel = (tf) => {
    const option = timeframeKeys.find((opt) => opt.value === tf);
    return option ? t(option.labelKey) : t('timeframe.thisMonth');
  };

  const totalEarnings = stats?.stats?.totalEarnings || 0;
  const totalSessions = stats?.stats?.totalSessions || 0;
  const monthlyFixedSalary = stats?.stats?.monthly_fixed_salary || 0;
  const totalExpenses = stats?.stats?.totalExpenses || 0;
  const totalIncome = totalEarnings + monthlyFixedSalary;
  const netProfit = totalIncome - totalExpenses;
  const financialRestricted = Boolean(stats?.financialRestricted) || !can('allowFinancialAnalytics');
  const earnings = stats?.earnings || [];

  const appointments = appointmentsData || [];
  const tasks = tasksData?.tasks || [];
  const activeTasks = tasks.filter((tk) => !tk.isCompleted);

  const clinics = useMemo(
    () => (Array.isArray(clinicsData) ? clinicsData : clinicsData?.clinics || []),
    [clinicsData]
  );

  const todayName = daysOfWeek[new Date().getDay()];
  const todaysShifts = useMemo(
    () =>
      clinics.filter((clinic) =>
        clinic.working_days?.some((shift) => shift.day === todayName)
      ),
    [clinics, todayName]
  );

  const isLoading = loadStats || loadP || loadA || loadT || loadC;
  const isFetching = isFetchingStats;

  const getWhatsAppLink = (phone) => {
    if (!phone) return null;
    let cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.startsWith('01')) {
      cleanPhone = '2' + cleanPhone;
    }
    return `https://api.whatsapp.com/send/?phone=${cleanPhone}`;
  };

  const handleCopyAddress = async (clinic) => {
    if (!clinic?.address) return;
    try {
      await navigator.clipboard.writeText(clinic.address);
      setCopiedClinicId(clinic._id);
      setTimeout(() => setCopiedClinicId(null), 1600);
    } catch {
      toast.error(clinic.address);
    }
  };

  const handleQuickToggleTask = (taskId) => {
    if (togglingTaskId === taskId) return;
    setTogglingTaskId(taskId);
    toggleTask(taskId, {
      onSuccess: () => toast.success(t('toast.taskCompleted')),
      onError: (err) => toast.error(err?.response?.data?.message || t('toast.taskUpdateError')),
      onSettled: () => setTogglingTaskId(null),
    });
  };

  if (isLoading) return <DashboardSkeleton />;

  if (isErrorStats || isErrorP || isErrorA || isErrorT || isErrorC) {
    const error = errorStats || errorP || errorA || errorT || errorC;
    const refetch = () => {
      refetchStats();
      refetchP();
      refetchA();
      refetchT();
      refetchC();
    };
    return <ErrorState error={error} refetch={refetch} />;
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title={greeting.text}
        icon={greeting.icon}
        subtitle={
          <>
            {t('subtitle', "Here's what's happening")}
            {isFetchingStats && (
              <Motion.span
                animate={{ opacity: [1, 0.4, 1] }}
                transition={{ repeat: Infinity, duration: 1 }}
                className="w-2 h-2 rounded-full bg-primary inline-block"
              />
            )}
          </>
        }
        actionComponent={
          <div className="join bg-base-200 p-1 rounded-xl border border-neutral-light shadow-2xs w-full sm:w-auto flex">
            {timeframeKeys.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setTimeframe(option.value)}
                disabled={isFetching}
                className={`btn btn-sm join-item border-none font-bold transition-all duration-200 rounded-lg flex-1 sm:flex-initial ${
                  timeframe === option.value
                    ? 'bg-primary text-primary-content shadow-xs'
                    : 'btn-ghost text-base-content/65 hover:text-base-content hover:bg-base-100 disabled:opacity-50'
                }`}
              >
                {t(option.labelKey)}
              </button>
            ))}
          </div>
        }
      />

      {/* Main Dashboard Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
        {/* Left Column - Main Analytics & Shifts */}
        <div className="lg:col-span-2 xl:col-span-3 space-y-6 sm:space-y-8">
          {/* Balanced 4-Card KPI Row */}
          <Motion.div
            className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-5"
            animate={{ opacity: isFetching ? 0.65 : 1 }}
            transition={{ duration: 0.2 }}
          >
            {/* Card 1 - Total Income (includes Fixed Salary breakdown) */}
            <Card className="hover:border-success/40 transition-all duration-200 p-3.5 sm:p-4 relative overflow-hidden group">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="w-8 h-8 rounded-xl bg-success/15 text-success flex items-center justify-center shrink-0">
                  <DollarSign size={16} strokeWidth={2.5} />
                </div>
                <span
                  className={`text-[10px] font-black text-success bg-success/10 px-2 py-0.5 rounded-lg whitespace-nowrap border border-success/20 ${
                    isRtl ? '' : 'uppercase tracking-wider'
                  }`}
                >
                  {getTimeframeLabel(timeframe)}
                </span>
              </div>

              {financialRestricted ? (
                <div className="space-y-1.5 py-0.5">
                  <p className="text-lg sm:text-xl lg:text-2xl font-black text-base-content/50 blur-[5px] select-none pointer-events-none tabular-nums">
                    {(24500).toLocaleString(numLocale)} {t('currency.egp')}
                  </p>
                  <button
                    type="button"
                    title={t('subscription:gates.unlockProFinancial')}
                    onClick={() => openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowFinancialAnalytics' })}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/12 text-primary border border-primary/25 text-[10px] font-bold hover:bg-primary hover:text-primary-content transition-colors duration-200 cursor-pointer"
                  >
                    <Lock size={10} className="shrink-0" />
                    <span>{t('subscription:gates.proBadge')}</span>
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-lg sm:text-xl lg:text-2xl font-black text-base-content break-words tabular-nums">
                    {totalIncome.toLocaleString(numLocale)}{' '}
                    <span className={`text-xs font-bold text-success ${isRtl ? '' : 'uppercase tracking-tighter'}`}>
                      {t('currency.egp')}
                    </span>
                  </p>
                  {monthlyFixedSalary > 0 && (
                    <p className="text-[11px] font-semibold text-base-content/60 mt-0.5 tabular-nums truncate">
                      {t('stats.includesFixedSalary', {
                        amount: monthlyFixedSalary.toLocaleString(numLocale),
                      })}
                    </p>
                  )}
                </>
              )}
              <p
                className={`text-[10px] font-bold text-base-content/55 mt-2 ${
                  isRtl ? '' : 'uppercase tracking-widest'
                }`}
              >
                {t('stats.timeframeTotalIncome', { timeframe: getTimeframeLabel(timeframe) })}
              </p>
            </Card>

            {/* Card 2 - Sessions */}
            <Card className="hover:border-primary/40 transition-all duration-200 p-3.5 sm:p-4 relative overflow-hidden group">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="w-8 h-8 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <CalendarClock size={16} strokeWidth={2.5} />
                </div>
                <span
                  className={`text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded-lg whitespace-nowrap border border-primary/20 ${
                    isRtl ? '' : 'uppercase tracking-wider'
                  }`}
                >
                  {t('stats.badgeHistory')}
                </span>
              </div>
              <p className="text-lg sm:text-xl lg:text-2xl font-black text-base-content break-words tabular-nums">
                {totalSessions.toLocaleString(numLocale)}
              </p>
              <p
                className={`text-[10px] font-bold text-base-content/55 mt-2 ${
                  isRtl ? '' : 'uppercase tracking-widest'
                }`}
              >
                {t('stats.timeframeSessions', {
                  timeframe: isRtl ? getTimeframeLabel(timeframe) : getTimeframeLabel(timeframe).toLowerCase(),
                })}
              </p>
            </Card>

            {/* Card 3 - Expenses */}
            <Card className="hover:border-error/40 transition-all duration-200 p-3.5 sm:p-4 relative overflow-hidden group">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="w-8 h-8 rounded-xl bg-error/15 text-error flex items-center justify-center shrink-0">
                  <Receipt size={16} strokeWidth={2.5} />
                </div>
                <span
                  className={`text-[10px] font-black text-error bg-error/10 px-2 py-0.5 rounded-lg whitespace-nowrap border border-error/20 ${
                    isRtl ? '' : 'uppercase tracking-wider'
                  }`}
                >
                  {t('stats.badgeSpent')}
                </span>
              </div>

              {financialRestricted ? (
                <div className="space-y-1.5 py-0.5">
                  <p className="text-lg sm:text-xl lg:text-2xl font-black text-base-content/50 blur-[5px] select-none pointer-events-none tabular-nums">
                    {(3200).toLocaleString(numLocale)} {t('currency.egp')}
                  </p>
                  <button
                    type="button"
                    title={t('subscription:gates.unlockProFinancial')}
                    onClick={() => openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowFinancialAnalytics' })}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/12 text-primary border border-primary/25 text-[10px] font-bold hover:bg-primary hover:text-primary-content transition-colors duration-200 cursor-pointer"
                  >
                    <Lock size={10} className="shrink-0" />
                    <span>{t('subscription:gates.proBadge')}</span>
                  </button>
                </div>
              ) : (
                <p className="text-lg sm:text-xl lg:text-2xl font-black text-base-content break-words tabular-nums">
                  {totalExpenses.toLocaleString(numLocale)}{' '}
                  <span className={`text-xs font-bold text-error ${isRtl ? '' : 'uppercase tracking-tighter'}`}>
                    {t('currency.egp')}
                  </span>
                </p>
              )}
              <p
                className={`text-[10px] font-bold text-base-content/55 mt-2 ${
                  isRtl ? '' : 'uppercase tracking-widest'
                }`}
              >
                {t('stats.timeframeExpenses', {
                  timeframe: isRtl ? getTimeframeLabel(timeframe) : getTimeframeLabel(timeframe).toLowerCase(),
                })}
              </p>
            </Card>

            {/* Card 4 - Net Profit */}
            <Card
              className={`transition-all duration-200 p-3.5 sm:p-4 relative overflow-hidden group ${
                netProfit >= 0 ? 'hover:border-success/40' : 'hover:border-error/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    netProfit >= 0 ? 'bg-success/15 text-success' : 'bg-error/15 text-error'
                  }`}
                >
                  {netProfit >= 0 ? (
                    <TrendingUp size={16} strokeWidth={2.5} />
                  ) : (
                    <TrendingDown size={16} strokeWidth={2.5} />
                  )}
                </div>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-lg whitespace-nowrap border ${
                    isRtl ? '' : 'uppercase tracking-wider'
                  } ${
                    netProfit >= 0
                      ? 'text-success bg-success/10 border-success/20'
                      : 'text-error bg-error/10 border-error/20'
                  }`}
                >
                  {t('stats.badgeNet')}
                </span>
              </div>

              {financialRestricted ? (
                <div className="space-y-1.5 py-0.5">
                  <p className="text-lg sm:text-xl lg:text-2xl font-black text-base-content/50 blur-[5px] select-none pointer-events-none tabular-nums">
                    {(21300).toLocaleString(numLocale)} {t('currency.egp')}
                  </p>
                  <button
                    type="button"
                    title={t('subscription:gates.unlockProFinancial')}
                    onClick={() => openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowFinancialAnalytics' })}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/12 text-primary border border-primary/25 text-[10px] font-bold hover:bg-primary hover:text-primary-content transition-colors duration-200 cursor-pointer"
                  >
                    <Lock size={10} className="shrink-0" />
                    <span>{t('subscription:gates.proBadge')}</span>
                  </button>
                </div>
              ) : (
                <p className="text-lg sm:text-xl lg:text-2xl font-black text-base-content break-words tabular-nums">
                  {netProfit.toLocaleString(numLocale)}{' '}
                  <span
                    className={`text-xs font-bold ${isRtl ? '' : 'uppercase tracking-tighter'} ${
                      netProfit >= 0 ? 'text-success' : 'text-error'
                    }`}
                  >
                    {t('currency.egp')}
                  </span>
                </p>
              )}
              <p
                className={`text-[10px] font-bold text-base-content/55 mt-2 ${
                  isRtl ? '' : 'uppercase tracking-widest'
                }`}
              >
                {t('stats.netProfit')}
              </p>
            </Card>
          </Motion.div>

          {/* Today's Shifts section */}
          {clinics.length > 0 && (
            <Card className="p-4 sm:p-5 border-primary/25">
              <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                    <Zap size={18} />
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-base-content">
                    {t('sections.todaysShifts')}
                  </h2>
                </div>

                <Link
                  to="/clinics"
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                >
                  <span>{t('sections.manageClinics')}</span>
                  <ArrowRight size={13} className="rtl:rotate-180" />
                </Link>
              </div>

              {todaysShifts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-5 text-center text-base-content/65 gap-2">
                  <CalendarCheck size={28} className="text-primary/50" />
                  <p className="text-xs sm:text-sm font-medium">{t('sections.noClinicShiftsToday')}</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {todaysShifts.map((clinic, idx) => {
                    const todayShiftsForClinic = clinic.working_days.filter(
                      (shift) => shift.day === todayName
                    );
                    return todayShiftsForClinic.map((shift, shiftIdx) => {
                      const activeNow = isShiftActiveNow(shift.start_time, shift.end_time);
                      const isCopied = copiedClinicId === clinic._id;
                      return (
                        <Motion.div
                          key={`${clinic._id}-${shiftIdx}`}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: (idx + shiftIdx) * 0.04 }}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-base-100 border transition-all duration-200 ${
                            activeNow
                              ? 'border-emerald-500/40 ring-1 ring-emerald-500/15'
                              : 'border-neutral-light hover:border-primary/35'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-bold text-base-content truncate">{clinic.name}</h3>
                              {activeNow && (
                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-[10px] font-extrabold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  {t('sections.inShiftNow')}
                                </span>
                              )}
                            </div>

                            {clinic.address && (
                              <div className="flex items-center gap-1.5 mt-1 text-xs text-base-content/65">
                                <MapPin size={12} className="shrink-0 text-primary/60" />
                                <span className="truncate">{clinic.address}</span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyAddress(clinic)}
                                  title={isCopied ? t('actions.copied') : t('actions.copyAddress')}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-base-200 border border-neutral-light text-[10px] font-bold text-primary hover:border-primary transition-colors cursor-pointer shrink-0"
                                >
                                  {isCopied ? <Check size={10} /> : <Copy size={10} />}
                                  <span>{isCopied ? t('actions.copied') : ''}</span>
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 border border-primary/15 rounded-lg shrink-0 w-fit">
                            <Clock size={12} className="text-primary shrink-0" />
                            <span dir="ltr" className="text-xs font-bold text-primary tabular-nums whitespace-nowrap">
                              {formatLocalizedTime(shift.start_time)} - {formatLocalizedTime(shift.end_time)}
                            </span>
                          </div>
                        </Motion.div>
                      );
                    });
                  })}
                </div>
              )}
            </Card>
          )}

          {/* Earnings by Clinic */}
          {earnings?.length > 0 && (
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <DollarSign size={20} className="text-primary" />
                </div>
                <div>
                  <h2 className={`text-lg font-black text-base-content tracking-tight ${isRtl ? '' : 'uppercase'}`}>
                    {t('sections.clinicEarnings')}
                  </h2>
                  <p className={`text-[10px] font-bold text-base-content/50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                    {t('sections.timeframeOverview', { timeframe: getTimeframeLabel(timeframe) })}
                  </p>
                </div>
              </div>
              <div className="space-y-4">
                {earnings.map((e, idx) => {
                  const pct = totalEarnings ? (e.totalDentistCut / totalEarnings) * 100 : 0;
                  return (
                    <Motion.div
                      key={e.clinic_id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.08 }}
                      className="group"
                    >
                      <div className="flex justify-between text-xs sm:text-sm mb-1.5">
                        <span className="font-bold text-base-content flex-1 min-w-0 pe-2 truncate">{e.clinicName}</span>
                        <span className="text-base-content font-black tabular-nums">
                          {e.totalDentistCut.toLocaleString(numLocale)}{' '}
                          <span className={`text-[10px] text-base-content/50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                            {t('currency.egp')}
                          </span>
                        </span>
                      </div>
                      <div className="w-full bg-base-100 rounded-full h-2 overflow-hidden border border-neutral-light">
                        <Motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.55, delay: 0.15 }}
                          className="h-full rounded-full bg-primary"
                        />
                      </div>
                    </Motion.div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        {/* Right Column - Agenda & Tasks */}
        <div className="space-y-6 sm:space-y-8">
          {/* Today's Appointments */}
          <Card className="p-4 sm:p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Calendar size={18} className="text-primary" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-base-content">{t('sections.todaysAppointments')}</h2>
              {appointments.length > 0 && (
                <span className="ms-auto bg-primary/10 text-primary border border-primary/20 text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap tabular-nums">
                  {t('sections.scheduledBadge', { count: appointments.length })}
                </span>
              )}
            </div>

            {appointments.length === 0 ? (
              <div className="text-center py-6 sm:py-8 text-base-content/70">
                <Calendar size={32} className="mx-auto mb-3 text-base-content/30" />
                <p className="text-xs sm:text-sm">{t('sections.noAppointmentsToday')}</p>
                <Link
                  to="/appointments"
                  className="inline-flex items-center gap-1.5 mt-3 text-xs sm:text-sm font-semibold text-primary hover:underline"
                >
                  <span>{t('sections.openCalendar')}</span>
                  <ArrowRight size={14} className="rtl:rotate-180" />
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5 sm:space-y-3">
                {appointments.map((apt, idx) => (
                  <Motion.div
                    key={apt._id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    className="flex flex-col gap-3 p-3 rounded-xl bg-base-100 border border-neutral-light hover:border-primary/35 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-2 h-2 mt-1.5 rounded-full bg-primary shrink-0" />
                      <div className="min-w-0 flex-1">
                        <Link to={`/patients/${apt.patient_id?._id}`} className="block hover:text-primary transition-colors">
                          <p className="font-bold text-[15px] text-base-content break-words leading-tight">
                            {apt.patient_id?.name || t('sections.unknownPatient')}
                          </p>
                        </Link>
                        <p className="text-xs text-base-content/60 flex items-center gap-1.5 mt-1 font-medium">
                          <Clock size={12} className="shrink-0 text-base-content/45" />
                          <span dir="ltr" className="tabular-nums">
                            {formatLocalizedTime(apt.startTime)}
                          </span>
                          {apt.clinic_id?.name ? ` · ${apt.clinic_id.name}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 ps-5">
                      <button
                        type="button"
                        onClick={() => {
                          setLogSessionPatientId(apt.patient_id?._id);
                          setLogSessionLinkedAptId(apt._id);
                          setLogSessionModalOpen(true);
                        }}
                        className="btn btn-sm bg-primary/10 hover:bg-primary/20 text-primary border-none flex-1 gap-2 shadow-2xs"
                      >
                        <Plus size={14} /> {t('actions.logSession')}
                      </button>

                      {apt.patient_id?.phone && (
                        <a
                          href={getWhatsAppLink(apt.patient_id.phone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-ghost hover:bg-[#25D366]/10 hover:text-[#25D366] text-base-content/40 shrink-0 px-2"
                          title={t('actions.chatOnWhatsapp')}
                          aria-label={t('actions.chatOnWhatsapp')}
                        >
                          <WhatsAppIcon size={18} />
                        </a>
                      )}
                    </div>
                  </Motion.div>
                ))}
                <div className="text-center pt-1.5">
                  <Link
                    to="/appointments"
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-primary hover:underline"
                  >
                    <span>{t('sections.viewFullCalendar')}</span>
                    <ArrowRight size={13} className="rtl:rotate-180" />
                  </Link>
                </div>
              </div>
            )}
          </Card>

          {/* Smart Shift Tasks Preview */}
          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <ListTodo size={18} className="text-primary" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-base-content">{t('sections.smartShiftTasks')}</h2>
              </div>
              {activeTasks.length > 0 && (
                <span className="bg-primary/10 text-primary border border-primary/20 text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap tabular-nums">
                  {t('sections.activeBadge', { count: activeTasks.length })}
                </span>
              )}
            </div>

            {activeTasks.length === 0 ? (
              <div className="text-center py-4 sm:py-6 text-base-content/70 space-y-3">
                {tasks.length > 0 && (
                  <CheckCircle2 size={28} className="mx-auto text-emerald-500" />
                )}
                <p className="text-xs sm:text-sm">
                  {tasks.length > 0 ? t('sections.allCaughtUp') : t('sections.noTasksYet')}
                </p>
                <Link
                  to="/tasks"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-primary bg-primary/10 hover:bg-primary/20 rounded-xl transition-colors"
                >
                  <span>{tasks.length > 0 ? t('sections.manageTasks') : t('sections.goToTasks')}</span>
                  <ArrowRight size={14} className="rtl:rotate-180" />
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeTasks.slice(0, 3).map((task, idx) => {
                  const isUpdating = togglingTaskId === task._id;
                  return (
                    <Motion.div
                      key={task._id}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      className="flex items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-xl bg-base-100 border border-neutral-light hover:border-primary/35 transition-colors"
                    >
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleQuickToggleTask(task._id)}
                        title={t('actions.toggleTaskComplete')}
                        aria-label={t('actions.toggleTaskComplete')}
                        className="text-base-content/40 hover:text-emerald-500 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {isUpdating ? (
                          <span className="loading loading-spinner loading-xs text-primary" />
                        ) : (
                          <Circle size={17} />
                        )}
                      </button>

                      <p className="text-xs sm:text-sm font-medium text-base-content break-words line-clamp-2 flex-1 min-w-0">
                        {task.text}
                      </p>

                      {task.clinic_id?.name && (
                        <span className="text-[10px] sm:text-xs px-2 py-0.5 bg-primary/10 text-primary font-bold border border-primary/15 rounded-lg truncate shrink-0 max-w-[90px] sm:max-w-[120px]">
                          {task.clinic_id.name}
                        </span>
                      )}
                    </Motion.div>
                  );
                })}

                <div className="text-center pt-1.5">
                  <Link
                    to="/tasks"
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-primary hover:underline"
                  >
                    <span>
                      {activeTasks.length > 3
                        ? t('sections.viewAllActiveTasks', { count: activeTasks.length })
                        : t('sections.manageTasks')}
                    </span>
                    <ArrowRight size={13} className="rtl:rotate-180" />
                  </Link>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Floating Quick-Action Buttons */}
      <div className="fixed bottom-18 end-4 sm:bottom-8 sm:end-6 flex flex-row gap-3 z-40">
        <Motion.button
          type="button"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowLogSession(true)}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-lg bg-primary text-primary-content flex items-center justify-center hover:bg-primary/90 transition-colors"
          title={t('actions.addSession')}
          aria-label={t('actions.addSession')}
        >
          <ClipboardPlus size={20} />
        </Motion.button>
        <Motion.button
          type="button"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowAddPatient(true)}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-lg bg-base-200 text-primary border border-neutral-light hover:bg-base-300 transition-colors flex items-center justify-center"
          title={t('quickActions.addPatient')}
          aria-label={t('quickActions.addPatient')}
        >
          <UserPlus size={20} />
        </Motion.button>
      </div>

      <PatientModal open={showAddPatient} onClose={() => setShowAddPatient(false)} patientToEdit={null} />
      <LogSessionModal
        open={showLogSession || logSessionModalOpen}
        onClose={() => {
          setShowLogSession(false);
          setLogSessionModalOpen(false);
          setLogSessionPatientId('');
          setLogSessionLinkedAptId('');
        }}
        initialPatientId={logSessionPatientId}
        linkedAppointmentId={logSessionLinkedAptId}
      />
    </div>
  );
}
