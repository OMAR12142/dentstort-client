import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Users,
  CalendarClock,
  ShieldCheck,
  DollarSign,
  TrendingUp,
  Clock,
  Crown,
  Gem,
  Award,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  useAdminStats,
  useRevenueStats,
  useSeedFoundingDoctors,
} from '../../hooks/useAdmin';
import Card from '../../components/Card';
import { CardSkeleton } from '../../components/Skeleton';

// ── LinkedIn-flat-friendly palette for pie slices ─
const COLORS = [
  '#0A66C2', // primary blue
  '#057642', // success green
  '#F5871E', // warning orange
  '#CC1016', // error red
  '#7C3AED', // violet
  '#0EA5E9', // sky
  '#14B8A6', // teal
  '#EC4899', // pink
  '#F59E0B', // amber
  '#6366F1', // indigo
];

// ── Custom legend to handle long lists with flex-wrap ──
function WrappedLegend({ payload }) {
  return (
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 mt-4 px-2">
      {payload?.map((entry, i) => (
        <span
          key={i}
          className="flex items-center gap-1.5 text-xs text-base-content/80"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: entry.color }}
          />
          {entry.value}
        </span>
      ))}
    </div>
  );
}

// ── Custom tooltip ──
function CustomTooltip({ active, payload, t }) {
  if (!active || !payload?.length) return null;
  const { name, value } = payload[0];
  return (
    <div className="bg-base-200 border border-neutral-light rounded-lg px-3 py-2 shadow-lg text-sm">
      <p className="font-semibold text-base-content">{name}</p>
      <p className="text-base-content/70">
        {t('overview.patientsCount', { count: value })}
      </p>
    </div>
  );
}

export default function AdminOverview() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const isRtl = i18n.dir() === 'rtl';
  const locale = i18n.language === 'ar' ? 'ar-EG' : 'en-EG';
  const { data: stats, isLoading: isStatsLoading, isError: isStatsError, error: statsError } = useAdminStats();
  const { data: revenue, isLoading: isRevLoading } = useRevenueStats();
  const { mutateAsync: seedFounding, isPending: isSeedingFounding } = useSeedFoundingDoctors();

  const subscriptionCounts = {
    pending: stats?.pendingSubscriptions ?? 0,
    pro: stats?.proCount ?? 0,
    elite: stats?.eliteCount ?? 0,
    lifetime: stats?.lifetimeCount ?? 0,
  };

  const handleSeedFounding = async () => {
    if (isSeedingFounding) return;
    try {
      const res = await seedFounding();
      toast.success(t('subscription.seedFoundingSuccess', { count: res?.updatedCount ?? 0 }));
    } catch (err) {
      toast.error(err?.response?.data?.message || t('subscription.seedFoundingFailed'));
    }
  };

  const isLoading = isStatsLoading || isRevLoading;
  const isError = isStatsError;
  const error = statsError;

  const fmt = (n) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(n || 0);

  // ── Loading skeleton ─────────────────────────
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <div className="skeleton shadow-none border-0 h-7 bg-base-300 rounded-full w-48 mb-2" />
          <div className="skeleton shadow-none border-0 h-4 bg-base-300 rounded-full w-64" />
        </div>
        <CardSkeleton count={2} />
        <div className="bg-base-200 rounded-lg p-6 border border-neutral-light shadow-none">
          <div className="skeleton shadow-none border-0 h-5 bg-base-300 rounded-full w-56 mb-6" />
          <div className="skeleton shadow-none border-0 h-64 bg-base-300 rounded-lg w-full" />
        </div>
      </div>
    );
  }

  // ── Error state ──────────────────────────────
  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <ShieldCheck size={48} className="text-error mb-4" />
        <h2 className="text-xl font-bold text-base-content mb-2">
          {t('overview.failedToLoad')}
        </h2>
        <p className="text-sm text-base-content/60 max-w-md">
          {error?.response?.data?.message || error?.message || t('common:errors.generic')}
        </p>
      </div>
    );
  }

  // ── Map insurance data for Recharts ──────────
  const insuranceData = (stats?.insuranceDistribution || []).map((item) => ({
    name: item.insuranceCompany || item._id || t('overview.unknown'),
    value: item.patientCount || item.count || 0,
  }));

  const kpiCards = [
    {
      label: t('overview.totalDentists'),
      value: stats?.totalDentists ?? 0,
      icon: Users,
      color: 'text-sky-500',
      bg: 'bg-sky-50 dark:bg-sky-500/10',
    },
    {
      label: t('overview.totalPatients'),
      value: stats?.totalPatients ?? 0,
      icon: Users,
      color: 'text-emerald-500',
      bg: 'bg-emerald-50 dark:bg-emerald-500/10',
    },
    {
      label: t('overview.totalSessions'),
      value: stats?.totalSessions ?? 0,
      icon: CalendarClock,
      color: 'text-violet-500',
      bg: 'bg-violet-50 dark:bg-violet-500/10',
    },
  ];

  const financialCards = [
    {
      label: t('overview.totalRevenue'),
      value: `${fmt(revenue?.global?.totalRevenue)} ${t('common:currency')}`,
      icon: DollarSign,
      color: 'text-primary',
      bg: 'bg-primary/10',
    },
    {
      label: t('overview.totalCollected'),
      value: `${fmt(revenue?.global?.totalPaid)} ${t('common:currency')}`,
      icon: TrendingUp,
      color: 'text-success',
      bg: 'bg-success/10',
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-6 pb-8">
      {/* ── Header ── */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-base-content">
          {t('overview.platformOverview')}
        </h1>
        <p className="text-xs sm:text-sm text-base-content/70 mt-0.5">
          {t('overview.subtitle')}
        </p>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label}>
              <Card className="hover:border-primary/40 transition-colors p-4 sm:p-5 h-full">
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div
                    className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg ${kpi.bg} flex items-center justify-center`}
                  >
                    <Icon size={20} className={kpi.color} />
                  </div>
                </div>
                <p className="text-2xl sm:text-3xl font-bold text-base-content tabular-nums">
                  {typeof kpi.value === 'number' ? kpi.value.toLocaleString(locale) : kpi.value}
                </p>
                <p className="text-xs sm:text-sm text-base-content/70 mt-1">
                  {kpi.label}
                </p>
              </Card>
            </div>
          );
        })}
      </div>

      {/* ── Subscriptions & Activations Row ── */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base sm:text-lg font-bold text-base-content flex items-center gap-2">
            <Crown size={18} className="text-amber-500" />
            <span>{t('subscription.sectionTitle')}</span>
          </h2>

          <button
            type="button"
            onClick={handleSeedFounding}
            disabled={isSeedingFounding}
            className="btn btn-sm bg-base-200 hover:bg-base-200 hover:border-amber-500/45 text-base-content border border-neutral-light rounded-xl gap-2 text-xs font-bold transition-all duration-200 disabled:opacity-60"
          >
            {isSeedingFounding ? <Loader2 size={14} className="animate-spin" /> : <Award size={14} className="text-amber-500" />}
            <span>
              {isSeedingFounding ? t('subscription.seedingFounding') : t('subscription.seedFoundingBtn')}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className={`p-4 border transition-all duration-200 hover:border-amber-500/45 ${subscriptionCounts.pending > 0 ? 'border-amber-500/40 bg-amber-500/5' : ''}`}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Clock size={18} />
              </div>
              {subscriptionCounts.pending > 0 && (
                <Link
                  to="/admin/dentists?filter=pending_verification"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline transition-colors"
                >
                  <span>{t('subscription.viewPending')}</span>
                  <ArrowRight size={12} className="rtl:rotate-180" />
                </Link>
              )}
            </div>
            <p className="text-2xl font-black text-base-content tabular-nums">{fmt(subscriptionCounts.pending)}</p>
            <p className="text-xs text-base-content/70 mt-0.5">{t('subscription.pendingRequests')}</p>
          </Card>

          <Card className="p-4 hover:border-primary/40 transition-all duration-200">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="w-9 h-9 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <Crown size={18} />
              </div>
              <Link
                to="/admin/dentists?filter=pro"
                className="text-[11px] font-bold text-primary hover:underline"
              >
                <ArrowRight size={13} className="rtl:rotate-180" />
              </Link>
            </div>
            <p className="text-2xl font-black text-base-content tabular-nums">{fmt(subscriptionCounts.pro)}</p>
            <p className="text-xs text-base-content/70 mt-0.5">{t('subscription.activePro')}</p>
          </Card>

          <Card className="p-4 hover:border-amber-500/40 transition-all duration-200">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Gem size={18} />
              </div>
              <Link
                to="/admin/dentists?filter=elite"
                className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
              >
                <ArrowRight size={13} className="rtl:rotate-180" />
              </Link>
            </div>
            <p className="text-2xl font-black text-base-content tabular-nums">{fmt(subscriptionCounts.elite)}</p>
            <p className="text-xs text-base-content/70 mt-0.5">{t('subscription.activeElite')}</p>
          </Card>

          <Card className="p-4 hover:border-emerald-500/40 transition-all duration-200">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Award size={18} />
              </div>
              <Link
                to="/admin/dentists?filter=lifetime"
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <ArrowRight size={13} className="rtl:rotate-180" />
              </Link>
            </div>
            <p className="text-2xl font-black text-base-content tabular-nums">{fmt(subscriptionCounts.lifetime)}</p>
            <p className="text-xs text-base-content/70 mt-0.5">{t('subscription.lifetimeFounding')}</p>
          </Card>
        </div>
      </div>

      {/* ── Financial Summary Row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        {financialCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label}>
              <Card className="hover:border-primary/40 transition-colors p-4 sm:p-5 border-s-4 border-s-primary">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg ${kpi.bg} flex items-center justify-center shrink-0`}
                  >
                    <Icon size={20} className={kpi.color} />
                  </div>
                  <div>
                    <p className={`text-xs sm:text-sm text-base-content/60 font-semibold ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                      {kpi.label}
                    </p>
                    <p className="text-xl sm:text-2xl font-black text-base-content mt-0.5 tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          );
        })}
      </div>

      {/* ── Insurance Distribution Chart ── */}
      <div>
        <Card className="p-4 sm:p-6">
          <h2 className="text-base sm:text-lg font-bold text-base-content mb-4 sm:mb-6">
            {t('overview.insuranceDistribution')}
          </h2>

          {insuranceData.length === 0 ? (
            <div className="text-center py-12 text-base-content/60">
              <ShieldCheck size={40} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">{t('overview.noInsuranceData')}</p>
            </div>
          ) : (
            <div className="w-full h-72 sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={insuranceData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={95}
                    paddingAngle={3}
                    dataKey="value"
                    nameKey="name"
                    stroke="none"
                  >
                    {insuranceData.map((_, i) => (
                      <Cell
                        key={`cell-${i}`}
                        fill={COLORS[i % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={(props) => <CustomTooltip {...props} t={t} />} />
                  <Legend content={<WrappedLegend />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
