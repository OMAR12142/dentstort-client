import { useParams, useNavigate } from 'react-router-dom';
import { useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Users,
  CalendarDays,
  DollarSign,
  Building2,
  Wallet,
  AlertCircle,
  TrendingUp,
  Stethoscope,
  Key,
  Copy,
  Check,
  Briefcase,
  ExternalLink,
  Crown,
  Gem,
  Award,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Pencil,
  Ban,
  CheckCircle,
  Trash2,
  XCircle,
  Calendar,
  Sparkles,
  Layers,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  useDentistProfile,
  useResetDentistPassword,
  useImpersonateDentist,
  useTogglePortfolioStatus,
  useUpdateDentistSubscription,
  useToggleDentistStatus,
  useUpdateDentistByAdmin,
  useDeleteDentistCascade,
} from '../../hooks/useAdmin';
import { useAuthStore } from '../../store/authStore';
import { clearUserQueryCache } from '../../api/queryClient';
import { toLocalDateString, shiftLocalDate } from '../../utils/dateUtils';
import Card from '../../components/Card';
import Modal from '../../components/Modal';

const PIE_COLORS = [
  '#0A66C2', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
  '#EC4899', '#14B8A6', '#F97316', '#6366F1',
];

const KPI_COLOR_STYLES = {
  primary: { bg: 'bg-primary/10', text: 'text-primary' },
  success: { bg: 'bg-success/10', text: 'text-success' },
  info: { bg: 'bg-sky-500/10', text: 'text-sky-600 dark:text-sky-400' },
  secondary: { bg: 'bg-violet-500/10', text: 'text-violet-600 dark:text-violet-400' },
  accent: { bg: 'bg-amber-500/10', text: 'text-amber-600 dark:text-amber-400' },
};

const CYCLE_OPTIONS = [
  { id: 'monthly', days: 30 },
  { id: 'quarterly', days: 90 },
  { id: 'semiannual', days: 180 },
  { id: 'annual', days: 365 },
];

const QUICK_CUSTOM_DAYS = [7, 14, 45, 120];
const DAY_MS = 86400000;

const KPI = ({ icon, label, value, color = 'primary', isRtl = false }) => {
  const IconComp = icon;
  const tone = KPI_COLOR_STYLES[color] || KPI_COLOR_STYLES.primary;
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-lg ${tone.bg} flex items-center justify-center shrink-0`}>
          <IconComp size={18} className={tone.text} />
        </div>
        <div className="min-w-0">
          <p className={`text-xs text-base-content/60 font-semibold ${isRtl ? '' : 'uppercase tracking-wider'}`}>{label}</p>
          <p className="text-lg font-bold text-base-content truncate tabular-nums">{value}</p>
        </div>
      </div>
    </Card>
  );
};

/* ── Custom Tooltip ──────────────────────────── */
const ChartTooltip = ({ active, payload, t, fmt, currency }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div className="bg-base-200 border border-neutral-light rounded-lg p-3 shadow-md text-xs">
      <p className="font-semibold text-base-content">{d.name}</p>
      <p className="text-base-content/70 tabular-nums">
        {t('dentistProfile.sessionsCount', { count: d.value, amount: fmt(d.payload.revenue), currency })}
      </p>
    </div>
  );
};

/* ── Edit Dentist Modal ──────────────────────── */
function EditDentistModal({ open, onClose, dentist, portfolio, t, isRtl }) {
  const { mutateAsync: updateDentist, isPending } = useUpdateDentistByAdmin();
  const [name, setName] = useState(dentist?.name || '');
  const [email, setEmail] = useState(dentist?.email || '');
  const [phone, setPhone] = useState(dentist?.phone || '');
  const [specialty, setSpecialty] = useState(dentist?.specialty || '');
  const [slug, setSlug] = useState(portfolio?.slug || '');
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError(t('dentistProfile.editModal.nameRequired'));
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFormError(t('dentistProfile.editModal.emailInvalid'));
      return;
    }

    try {
      await updateDentist({
        id: dentist._id,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        specialty: specialty.trim(),
        ...(portfolio ? { slug: slug.trim() } : {}),
      });
      toast.success(t('dentistProfile.editModal.successToast'));
      onClose();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || t('dentistProfile.editModal.errorToast');
      setFormError(msg);
      toast.error(msg);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('dentistProfile.editModal.title')}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="p-3 rounded-xl bg-error/10 border border-error/25 text-xs font-semibold text-error flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-base-content/75 mb-1">
            {t('dentistProfile.editModal.nameLabel')}
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="input input-bordered input-sm h-10 w-full rounded-xl bg-base-100"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-base-content/75 mb-1">
              {t('dentistProfile.editModal.emailLabel')}
            </label>
            <input
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="input input-bordered input-sm h-10 w-full rounded-xl bg-base-100"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-base-content/75 mb-1">
              {t('dentistProfile.editModal.phoneLabel')}
            </label>
            <input
              type="text"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input input-bordered input-sm h-10 w-full rounded-xl bg-base-100 tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-base-content/75 mb-1">
            {t('dentistProfile.editModal.specialtyLabel')}
          </label>
          <input
            type="text"
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            placeholder={t('dentistProfile.editModal.specialtyPlaceholder')}
            className="input input-bordered input-sm h-10 w-full rounded-xl bg-base-100"
          />
        </div>

        {portfolio && (
          <div>
            <label className="block text-xs font-bold text-base-content/75 mb-1">
              {t('dentistProfile.editModal.slugLabel')}
            </label>
            <div className="flex items-center rounded-xl border border-base-content/20 bg-base-100 overflow-hidden" dir="ltr">
              <span className="px-3 text-xs font-mono text-base-content/50 bg-base-200/70 h-10 flex items-center border-e border-neutral-light shrink-0">
                /portfolio/
              </span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))}
                className="input input-sm h-10 w-full border-0 focus:outline-none bg-transparent font-mono text-xs"
              />
            </div>
            <p className={`text-[11px] text-base-content/50 mt-1 ${isRtl ? 'text-right' : ''}`}>
              {t('dentistProfile.editModal.slugHint')}
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="btn btn-sm btn-ghost rounded-xl"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="btn btn-sm btn-primary rounded-xl gap-1.5"
          >
            {isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            <span>{t('dentistProfile.editModal.saveBtn')}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ── Page ─────────────────────────────────────── */
export default function AdminDentistProfile() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const isRtl = i18n.dir() === 'rtl';
  const locale = i18n.language === 'ar' ? 'ar-EG' : 'en-EG';
  const currency = t('common:currency');
  const fmt = (n) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(n || 0);

  const { id } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, error } = useDentistProfile(id);
  const { mutate: resetPassword, isPending: isResetting } = useResetDentistPassword();
  const { mutate: impersonate, isPending: isImpersonating } = useImpersonateDentist();
  const { mutate: togglePortfolio, isPending: isTogglingPortfolio } = useTogglePortfolioStatus();
  const { mutateAsync: toggleAccountStatus, isPending: isTogglingStatus } = useToggleDentistStatus();
  const { mutateAsync: deleteCascade, isPending: isDeletingAccount } = useDeleteDentistCascade();
  const setAuth = useAuthStore((s) => s.setAuth);
  const queryClient = useQueryClient();

  // Reset Password Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [tempPassword, setTempPassword] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [resetError, setResetError] = useState('');

  // Super-Admin Modals State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isStatusConfirmOpen, setIsStatusConfirmOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const initiateReset = () => {
    setTempPassword(null);
    setResetError('');
    setIsModalOpen(true);
  };

  const confirmReset = () => {
    resetPassword(id, {
      onSuccess: (res) => {
        setTempPassword(res.temporaryPassword);
      },
      onError: (err) => {
        setResetError(err?.response?.data?.message || err.message);
      },
    });
  };

  const copyToClipboard = () => {
    if (tempPassword) {
      navigator.clipboard.writeText(tempPassword);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  const handleShadowAccess = () => {
    impersonate(id, {
      onSuccess: (res) => {
        setAuth(res, res.accessToken, true);
        clearUserQueryCache(queryClient);
        navigate('/dashboard');
      },
    });
  };

  const handleTogglePortfolio = () => {
    togglePortfolio(id);
  };

  const handleConfirmToggleStatus = async () => {
    try {
      const res = await toggleAccountStatus(id);
      toast.success(
        res?.status === 'suspended' ? t('toast.dentistSuspended') : t('toast.dentistActivated')
      );
      setIsStatusConfirmOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || t('common:errors.generic'));
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (deleteConfirmText.trim() !== 'DELETE') return;
    try {
      await deleteCascade(id);
      toast.success(t('dentistProfile.dangerZone.deletedToast'));
      setIsDeleteOpen(false);
      navigate('/admin/dentists', { replace: true });
    } catch (err) {
      toast.error(err?.response?.data?.message || t('dentistProfile.dangerZone.deleteErrorToast'));
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-5 pb-8">
        <button type="button" onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm text-primary hover:underline">
          <ArrowLeft size={16} className="rtl:rotate-180" /> {t('common:actions.back')}
        </button>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <Card key={i} className="p-4 animate-pulse">
              <div className="h-4 bg-base-100 rounded w-20 mb-2" />
              <div className="h-6 bg-base-100 rounded w-28" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle size={48} className="text-error mb-4" />
        <h2 className="text-xl font-bold text-base-content mb-2">{t('dentistProfile.failedToLoad')}</h2>
        <p className="text-sm text-base-content/60 max-w-md">
          {error?.response?.data?.message || error?.message || t('common:errors.generic')}
        </p>
        <button type="button" onClick={() => navigate(-1)} className="mt-4 flex items-center gap-1 text-sm text-primary hover:underline">
          <ArrowLeft size={16} className="rtl:rotate-180" /> {t('common:actions.goBack')}
        </button>
      </div>
    );
  }

  const { dentist, stats, patientCount, earningsByClinic, treatmentBreakdown, portfolio, planSummary } = data;
  const isSuspended = dentist.status === 'suspended';

  return (
    <div className="space-y-5 sm:space-y-6 pb-8">
      {/* ── Back + Header ── */}
      <div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-sm text-primary hover:underline mb-3 cursor-pointer"
        >
          <ArrowLeft size={16} className="rtl:rotate-180" /> {t('dentistProfile.backToDentists')}
        </button>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold shrink-0 ${
              isSuspended ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary'
            }`}>
              {dentist.name?.[0]?.toUpperCase() || '?'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-base-content truncate">{dentist.name}</h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  isSuspended ? 'bg-error/10 text-error' : 'bg-success/10 text-success'
                }`}>
                  {isSuspended ? t('dentists.suspended') : t('dentists.active')}
                </span>
                {dentist.specialty && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-base-200 border border-neutral-light text-base-content/75">
                    {dentist.specialty}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-base-content/60 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                <span dir="ltr">{dentist.email}</span>
                <span>·</span>
                <span dir="ltr" className="tabular-nums">{dentist.phone || t('dentistProfile.noPhone')}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {portfolio && (
              <a
                href={`/portfolio/${portfolio.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-ghost gap-1.5 border border-neutral-light rounded-xl"
                title={t('dentistProfile.viewPortfolioTitle')}
              >
                <ExternalLink size={14} />
                {t('dentistProfile.viewPortfolio')}
              </a>
            )}
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              className="btn btn-sm btn-outline border-neutral-light rounded-xl gap-1.5"
            >
              <Pencil size={14} />
              {t('dentistProfile.editProfileBtn')}
            </button>
            <button
              type="button"
              onClick={() => setIsStatusConfirmOpen(true)}
              className={`btn btn-sm rounded-xl gap-1.5 border-0 ${
                isSuspended
                  ? 'bg-success/15 text-success hover:bg-success hover:text-white'
                  : 'bg-error/10 text-error hover:bg-error hover:text-white'
              }`}
            >
              {isSuspended ? <CheckCircle size={14} /> : <Ban size={14} />}
              {isSuspended ? t('dentistProfile.activate') : t('dentistProfile.suspend')}
            </button>
            <button
              type="button"
              onClick={handleShadowAccess}
              disabled={isImpersonating || isSuspended}
              className="btn btn-sm btn-primary rounded-xl gap-1.5"
              title={t('dentistProfile.shadowAccessTitle')}
            >
              {isImpersonating ? <span className="loading loading-spinner loading-xs" /> : <Users size={14} />}
              {t('dentistProfile.shadowAccess')}
            </button>
            <button
              type="button"
              onClick={initiateReset}
              disabled={isSuspended}
              className="btn btn-sm btn-outline border-neutral-light rounded-xl text-base-content/80 hover:bg-warning/10 hover:text-warning hover:border-warning/30 gap-1.5"
              title={t('dentistProfile.resetPasswordTitle')}
            >
              <Key size={14} />
              {t('dentistProfile.resetPassword')}
            </button>
          </div>
        </div>
      </div>

      {/* ── KPI Row ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        <KPI icon={DollarSign} label={t('dentistProfile.revenue')} value={`${fmt(stats.totalRevenue)} ${currency}`} color="primary" isRtl={isRtl} />
        <KPI icon={TrendingUp} label={t('dentistProfile.collected')} value={`${fmt(stats.totalPaid)} ${currency}`} color="success" isRtl={isRtl} />
        <KPI icon={Wallet} label={t('dentistProfile.dentistCut')} value={`${fmt(stats.totalDentistCut)} ${currency}`} color="info" isRtl={isRtl} />
        <KPI icon={Users} label={t('dentistProfile.patients')} value={patientCount} color="secondary" isRtl={isRtl} />
        <KPI icon={CalendarDays} label={t('dentistProfile.sessions')} value={stats.sessionCount} color="accent" isRtl={isRtl} />
      </div>

      {/* ── Subscription & Billing Management ── */}
      <AdminSubscriptionCard
        key={`${dentist._id}-${dentist.subscription?.plan || 'starter'}-${dentist.subscription?.status || 'active'}-${dentist.subscription?.billingCycle || 'monthly'}-${dentist.subscription?.currentPeriodEnd || ''}-${dentist.subscription?.manualReference || ''}`}
        dentist={dentist}
        planSummary={planSummary}
        t={t}
        locale={locale}
      />

      {/* ── Portfolio Control ── */}
      <div>
        <Card className="p-5 border-s-4 border-primary">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-base-content flex items-center gap-2">
                  <Briefcase size={18} className="text-primary shrink-0" />
                  <span>{t('dentistProfile.portfolioModerationTitle')}</span>
                </h2>
                {portfolio?.slug && (
                  <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-base-200 border border-neutral-light text-base-content/70" dir="ltr">
                    /portfolio/{portfolio.slug}
                  </span>
                )}
                {data.portfolio && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/25 text-amber-700 dark:text-amber-300 tabular-nums">
                    <Briefcase size={12} className="shrink-0" />
                    <span>
                      {t('dentistProfile.portfolioCasesBadge', {
                        count:
                          data?.portfolio?.portfolioCaseCount ??
                          data?.stats?.portfolioCaseCount ??
                          data?.usage?.publishedCases ??
                          0,
                      })}
                    </span>
                  </span>
                )}
              </div>
              <p className="text-sm text-base-content/60">
                {t('dentistProfile.portfolioModerationDesc')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {data.portfolio ? (
                <>
                  <div className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    data.portfolio.isSuspended
                      ? 'bg-error/10 text-error border-error/20'
                      : data.portfolio.isPublished
                        ? 'bg-success/10 text-success border-success/20'
                        : 'bg-base-200 text-base-content/60 border-neutral-light'
                  }`}>
                    {data.portfolio.isSuspended
                      ? t('dentistProfile.statusSuspendedByAdmin')
                      : data.portfolio.isPublished
                        ? t('dentistProfile.statusPubliclyVisible')
                        : t('dentistProfile.statusDraftMode')}
                  </div>
                  <button
                    type="button"
                    onClick={handleTogglePortfolio}
                    disabled={isTogglingPortfolio}
                    className={`btn btn-sm ${data.portfolio.isSuspended ? 'btn-success' : 'btn-error'} min-w-[140px] rounded-xl`}
                  >
                    {isTogglingPortfolio ? (
                      <span className="loading loading-spinner loading-xs" />
                    ) : data.portfolio.isSuspended ? (
                      t('dentistProfile.unsuspendPortfolio')
                    ) : (
                      t('dentistProfile.suspendPortfolio')
                    )}
                  </button>
                </>
              ) : (
                <span className={`text-xs font-medium text-base-content/40 ${isRtl ? '' : 'italic'}`}>
                  {t('dentistProfile.noPortfolioCreated')}
                </span>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* ── Two-Column: Treatment Breakdown + Clinics ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Treatment Category Pie */}
        <div>
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Stethoscope size={18} className="text-primary" />
              <h2 className="text-base font-bold text-base-content">{t('dentistProfile.treatmentCategories')}</h2>
            </div>
            {treatmentBreakdown.length === 0 ? (
              <p className="text-sm text-base-content/50 text-center py-8">{t('dentistProfile.noSessionsYet')}</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={treatmentBreakdown}
                      dataKey="count"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      innerRadius={40}
                    >
                      {treatmentBreakdown.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={(props) => <ChartTooltip {...props} t={t} fmt={fmt} currency={currency} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>

        {/* Earnings by Clinic */}
        <div>
          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-4 border-b border-neutral-light flex items-center gap-2">
              <Building2 size={18} className="text-primary" />
              <h2 className="text-base font-bold text-base-content">{t('dentistProfile.earningsByClinic')}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="table w-full">
                <thead>
                  <tr className="border-b border-neutral-light bg-base-200/60">
                    <th className={`text-xs font-semibold text-base-content/70 px-4 py-2.5 ${isRtl ? '' : 'uppercase'}`}>{t('dentistProfile.colClinic')}</th>
                    <th className={`text-xs font-semibold text-base-content/70 px-4 py-2.5 text-end ${isRtl ? '' : 'uppercase'}`}>{t('dentistProfile.revenue')}</th>
                    <th className={`text-xs font-semibold text-base-content/70 px-4 py-2.5 text-end ${isRtl ? '' : 'uppercase'}`}>{t('dentistProfile.colCut')}</th>
                    <th className={`text-xs font-semibold text-base-content/70 px-4 py-2.5 text-center ${isRtl ? '' : 'uppercase'}`}>{t('dentistProfile.sessions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-light">
                  {earningsByClinic.length === 0 ? (
                    <tr><td colSpan={4} className="text-center py-8 text-base-content/50 text-sm">{t('dentistProfile.noClinics')}</td></tr>
                  ) : (
                    earningsByClinic.map((c, i) => (
                      <tr key={i} className="hover:bg-base-100/60 transition-colors">
                        <td className="px-4 py-2.5 text-sm font-medium text-base-content">{c.clinicName}</td>
                        <td className="px-4 py-2.5 text-sm text-end text-base-content tabular-nums">{fmt(c.totalRevenue)} {currency}</td>
                        <td className="px-4 py-2.5 text-sm text-end text-success tabular-nums">{fmt(c.totalDentistCut)} {currency}</td>
                        <td className="px-4 py-2.5 text-center">
                          <span className="inline-flex items-center justify-center min-w-[24px] px-2 py-0.5 rounded-full text-xs font-semibold bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400 tabular-nums">
                            {c.sessionCount}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>

      {/* ── Danger Zone (Permanent Cascade Delete) ── */}
      <Card className="p-5 border border-error/35 bg-error/[0.03]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-error flex items-center gap-2">
              <Trash2 size={18} className="shrink-0" />
              <span>{t('dentistProfile.dangerZone.title')}</span>
            </h2>
            <p className="text-xs sm:text-sm text-base-content/70">
              {t('dentistProfile.dangerZone.desc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText('');
              setIsDeleteOpen(true);
            }}
            className="btn btn-sm btn-error text-white rounded-xl gap-1.5 shrink-0"
          >
            <Trash2 size={14} />
            <span>{t('dentistProfile.dangerZone.deleteBtn')}</span>
          </button>
        </div>
      </Card>

      {/* ── Edit Dentist Modal ── */}
      <EditDentistModal
        key={`${dentist._id}-${dentist.name}-${dentist.email}-${dentist.phone || ''}-${dentist.specialty || ''}-${portfolio?.slug || ''}-${isEditOpen}`}
        open={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        dentist={dentist}
        portfolio={portfolio}
        t={t}
        isRtl={isRtl}
      />

      {/* ── Suspend / Activate Confirmation Modal ── */}
      <Modal
        open={isStatusConfirmOpen}
        onClose={() => setIsStatusConfirmOpen(false)}
        title={isSuspended ? t('dentistProfile.activate') : t('dentistProfile.suspend')}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-base-content/80">
            {isSuspended ? t('dentistProfile.confirmActivate') : t('dentistProfile.confirmSuspend')}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsStatusConfirmOpen(false)}
              disabled={isTogglingStatus}
              className="btn btn-sm btn-ghost rounded-xl"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              onClick={handleConfirmToggleStatus}
              disabled={isTogglingStatus}
              className={`btn btn-sm rounded-xl text-white ${isSuspended ? 'btn-success' : 'btn-error'}`}
            >
              {isTogglingStatus && <Loader2 size={14} className="animate-spin" />}
              <span>{isSuspended ? t('dentists.activateBtn') : t('dentists.suspendBtn')}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Permanent Delete Confirmation Modal ── */}
      <Modal
        open={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title={t('dentistProfile.dangerZone.modalTitle')}
        size="md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-error/10 border border-error/25 text-xs sm:text-sm text-error font-medium">
            {t('dentistProfile.dangerZone.modalWarning', { name: dentist.name })}
          </div>
          <div>
            <label className="block text-xs font-bold text-base-content/75 mb-1.5">
              {t('dentistProfile.dangerZone.typeConfirmLabel')}
            </label>
            <input
              type="text"
              dir="ltr"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="input input-bordered input-sm h-10 w-full rounded-xl bg-base-100 font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isDeletingAccount}
              className="btn btn-sm btn-ghost rounded-xl"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              onClick={handleConfirmPermanentDelete}
              disabled={deleteConfirmText.trim() !== 'DELETE' || isDeletingAccount}
              className="btn btn-sm btn-error text-white rounded-xl gap-1.5"
            >
              {isDeletingAccount ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              <span>{t('dentistProfile.dangerZone.confirmDeleteBtn')}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Reset Password Modal ── */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('dentistProfile.resetPassword')}
        size="md"
      >
        <div className="space-y-4">
          {!tempPassword ? (
            <>
              {resetError && (
                <div className="p-3 rounded-lg bg-error/10 border border-error/20 flex flex-col items-center justify-center gap-2 text-center">
                  <AlertCircle size={24} className="text-error" />
                  <p className="text-sm font-semibold text-error text-balance">{resetError}</p>
                </div>
              )}

              <div className="bg-warning/10 border border-warning/20 p-4 rounded-lg">
                <h3 className="font-bold text-warning flex items-center gap-2 mb-2">
                  <AlertCircle size={18} />
                  {t('dentistProfile.resetWarningTitle')}
                </h3>
                <p className="text-sm text-base-content/80 text-balance leading-relaxed">
                  {t('dentistProfile.resetWarningBody1', { name: dentist.name })}
                  <br /><br />
                  {t('dentistProfile.resetWarningBody2')}
                </p>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-ghost"
                  disabled={isResetting}
                >
                  {t('common:actions.cancel')}
                </button>
                <button
                  type="button"
                  onClick={confirmReset}
                  className="btn btn-error"
                  disabled={isResetting}
                >
                  {isResetting ? <span className="loading loading-spinner loading-sm" /> : t('dentistProfile.confirmResetBtn')}
                </button>
              </div>
            </>
          ) : (
            <div className="text-center space-y-4 py-4">
              <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center mx-auto mb-4">
                <Check className="text-success w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-base-content">{t('dentistProfile.resetSuccessTitle')}</h3>
              <p className="text-sm text-base-content/70 text-balance">
                {t('dentistProfile.resetSuccessDesc')}
              </p>

              <div className="mt-6 flex flex-col items-center gap-3">
                <span className={`text-xs font-bold text-base-content/50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('dentistProfile.temporaryPassword')}</span>
                <div className="flex z-10 items-center justify-between w-full max-w-sm bg-base-300 border border-neutral-light rounded-lg overflow-hidden group" dir="ltr">
                  <code className="text-lg flex-1 px-4 py-3 font-mono text-center tracking-wider font-semibold text-primary">
                    {tempPassword}
                  </code>
                  <button
                    type="button"
                    onClick={copyToClipboard}
                    className={`flex items-center gap-2 px-4 py-4 h-full border-s border-neutral-light transition-colors ${
                      isCopied ? 'bg-success/20 text-success' : 'hover:bg-base-200 text-base-content/70 hover:text-base-content'
                    }`}
                  >
                    {isCopied ? <Check size={18} /> : <Copy size={18} />}
                  </button>
                </div>
                {isCopied && (
                  <p className="text-xs font-semibold text-success">
                    {t('dentistProfile.copiedToClipboard')}
                  </p>
                )}
              </div>

              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-primary w-full"
                >
                  {t('common:actions.done')}
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

function AdminSubscriptionCard({ dentist, planSummary, t, locale }) {
  const { mutateAsync: updateSub, isPending } = useUpdateDentistSubscription();

  const sub = dentist?.subscription || {};
  const effectivePlan = planSummary?.effectivePlan || sub.plan || 'starter';
  const rawStatus = sub.status || 'active';
  const isPendingReq = rawStatus === 'pending_verification';
  const isLifetimeSub = Boolean(sub.isLifetime || sub.isFoundingMember);

  const validTimedCycles = ['monthly', 'quarterly', 'semiannual', 'annual'];
  const initialPlan =
    isPendingReq && (sub.requestedPlan === 'pro' || sub.requestedPlan === 'elite')
      ? sub.requestedPlan
      : sub.plan === 'elite'
        ? 'elite'
        : 'pro';
  const initialCycle =
    isPendingReq && validTimedCycles.includes(sub.requestedCycle)
      ? sub.requestedCycle
      : validTimedCycles.includes(sub.billingCycle)
        ? sub.billingCycle
        : 'monthly';

  const initialDurationMode =
    !isPendingReq && (sub.billingCycle === 'lifetime' || sub.isLifetime) ? 'lifetime' : 'preset';

  const [mountNowMs] = useState(() => Date.now());
  const tomorrowYmd = shiftLocalDate(toLocalDateString(new Date(mountNowMs)), 1);

  const [selectedPlan, setSelectedPlan] = useState(initialPlan);
  const [durationMode, setDurationMode] = useState(initialDurationMode);
  const [selectedCycle, setSelectedCycle] = useState(initialCycle);
  const [customDays, setCustomDays] = useState('30');
  const [customEndDate, setCustomEndDate] = useState(
    shiftLocalDate(toLocalDateString(new Date(mountNowMs)), 30)
  );
  const [renewalMode, setRenewalMode] = useState('stack');
  const [selectedProvider, setSelectedProvider] = useState(
    sub.provider && sub.provider !== 'none' ? sub.provider : 'manual_instapay'
  );
  const [referenceInput, setReferenceInput] = useState(sub.manualReference || '');
  const [notesInput, setNotesInput] = useState(sub.notes || '');
  const [foundingFlag, setFoundingFlag] = useState(Boolean(sub.isFoundingMember));

  // Themed confirmation modal state (replaces window.confirm)
  const [confirmAction, setConfirmAction] = useState(null); // null | 'revoke' | 'reject_request'

  const formatDate = (val) => {
    if (!val) return t('subscription.profileCard.notApplicable');
    try {
      return new Date(val).toLocaleDateString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return String(val);
    }
  };

  const hasActiveStackableWindow = Boolean(
    !isLifetimeSub &&
      sub.currentPeriodEnd &&
      new Date(sub.currentPeriodEnd).getTime() > mountNowMs &&
      sub.plan === selectedPlan &&
      ['active', 'pending_verification'].includes(rawStatus)
  );

  const previewSummary = useMemo(() => {
    const planLabel = t(`subscription.plans.${selectedPlan}`);
    if (durationMode === 'lifetime') {
      return {
        planLabel,
        expiryLabel: t('subscription.profileCard.lifetimeNeverExpires'),
        daysLabel: t('subscription.cycleShort.lifetime'),
        isValid: true,
      };
    }

    const now = new Date(mountNowMs);
    if (durationMode === 'end_date') {
      const m = String(customEndDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) {
        return {
          planLabel,
          expiryLabel: t('subscription.profileCard.invalidDate'),
          daysLabel: '—',
          isValid: false,
        };
      }
      const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999);
      if (target.getTime() <= now.getTime()) {
        return {
          planLabel,
          expiryLabel: t('subscription.profileCard.dateMustBeFuture'),
          daysLabel: '—',
          isValid: false,
        };
      }
      const totalDays = Math.max(1, Math.ceil((target.getTime() - now.getTime()) / DAY_MS));
      return {
        planLabel,
        expiryLabel: target.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' }),
        daysLabel: t('subscription.profileCard.previewDaysCount', { count: totalDays }),
        isValid: true,
      };
    }

    const addedDays =
      durationMode === 'custom_days'
        ? Math.max(1, Number(customDays) || 0)
        : CYCLE_OPTIONS.find((c) => c.id === selectedCycle)?.days || 30;

    if (durationMode === 'custom_days' && (!Number.isFinite(Number(customDays)) || Number(customDays) <= 0)) {
      return {
        planLabel,
        expiryLabel: t('subscription.profileCard.invalidDays'),
        daysLabel: '—',
        isValid: false,
      };
    }

    const baseDate =
      renewalMode === 'stack' && hasActiveStackableWindow
        ? new Date(sub.currentPeriodEnd)
        : now;
    const endDate = new Date(baseDate.getTime() + addedDays * DAY_MS);
    const totalDaysFromToday = Math.max(1, Math.ceil((endDate.getTime() - now.getTime()) / DAY_MS));

    return {
      planLabel,
      expiryLabel: endDate.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' }),
      daysLabel: t('subscription.profileCard.previewDaysCount', { count: totalDaysFromToday }),
      isValid: true,
    };
  }, [
    selectedPlan,
    durationMode,
    selectedCycle,
    customDays,
    customEndDate,
    renewalMode,
    hasActiveStackableWindow,
    sub.currentPeriodEnd,
    mountNowMs,
    locale,
    t,
  ]);

  const handleApprovePending = async () => {
    if (isPending) return;
    const reqPlan = sub.requestedPlan === 'elite' ? 'elite' : 'pro';
    const reqCycle = validTimedCycles.includes(sub.requestedCycle) ? sub.requestedCycle : 'annual';
    const reqProvider = sub.provider && sub.provider !== 'none' ? sub.provider : 'manual_instapay';
    try {
      await updateSub({
        id: dentist._id,
        plan: reqPlan,
        billingCycle: reqCycle,
        status: 'active',
        isLifetime: false,
        renewalMode: 'stack',
        provider: reqProvider,
        manualReference: sub.manualReference || '',
        notes: notesInput.trim() || sub.notes || '',
      });
      toast.success(
        t('subscription.profileCard.activatedToast', {
          plan: t(`subscription.plans.${reqPlan}`),
          cycle: t(`subscription.cycleShort.${reqCycle}`),
        })
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || t('subscription.profileCard.updateErrorToast'));
    }
  };

  const handleActivateExtend = async (e) => {
    e.preventDefault();
    if (isPending || !previewSummary.isValid) return;
    const isLife = durationMode === 'lifetime';

    const payload = {
      id: dentist._id,
      plan: selectedPlan,
      billingCycle: isLife ? 'lifetime' : selectedCycle,
      status: 'active',
      isLifetime: isLife,
      isFoundingMember: isLife ? true : foundingFlag,
      renewalMode,
      provider: selectedProvider,
      manualReference: referenceInput.trim(),
      notes: notesInput.trim(),
    };

    if (!isLife) {
      if (durationMode === 'custom_days') {
        payload.durationDays = Number(customDays);
      } else if (durationMode === 'end_date') {
        payload.customEndDate = customEndDate;
      }
    }

    try {
      await updateSub(payload);
      const cycleLabel = isLife
        ? t('subscription.cycleShort.lifetime')
        : durationMode === 'custom_days'
          ? t('subscription.profileCard.previewDaysCount', { count: Number(customDays) })
          : durationMode === 'end_date'
            ? previewSummary.expiryLabel
            : t(`subscription.cycleShort.${selectedCycle}`);
      toast.success(
        t('subscription.profileCard.activatedToast', {
          plan: t(`subscription.plans.${selectedPlan}`),
          cycle: cycleLabel,
        })
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || t('subscription.profileCard.updateErrorToast'));
    }
  };

  const handleConfirmAction = async () => {
    if (isPending || !confirmAction) return;
    try {
      if (confirmAction === 'reject_request') {
        await updateSub({
          id: dentist._id,
          action: 'reject_request',
          notes: notesInput.trim(),
        });
        toast.success(t('subscription.profileCard.rejectedToast'));
      } else if (confirmAction === 'revoke') {
        await updateSub({
          id: dentist._id,
          action: 'revoke',
          notes: notesInput.trim(),
        });
        toast.success(t('subscription.profileCard.revokedToast'));
      }
      setConfirmAction(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || t('subscription.profileCard.updateErrorToast'));
    }
  };

  const periodDisplay = isLifetimeSub
    ? t('subscription.profileCard.lifetimeNeverExpires')
    : sub.currentPeriodStart || sub.currentPeriodEnd
      ? `${formatDate(sub.currentPeriodStart)} – ${formatDate(sub.currentPeriodEnd)}`
      : t('subscription.profileCard.notApplicable');

  const canRevoke = !(sub.plan === 'starter' && !isLifetimeSub && rawStatus === 'active');

  return (
    <div id="subscription">
      <Card
        className={`p-5 sm:p-6 border-s-4 space-y-5 transition-colors duration-200 ${
          isPendingReq ? 'border-s-amber-500' : 'border-s-primary'
        }`}
      >
        {/* Card Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-base-content flex items-center gap-2">
              {effectivePlan === 'elite' ? (
                <Gem size={18} className="text-amber-500 shrink-0" />
              ) : (
                <Crown size={18} className="text-primary shrink-0" />
              )}
              <span>{t('subscription.profileCard.title')}</span>
            </h2>
            <p className="text-xs sm:text-sm text-base-content/60">
              {t('subscription.profileCard.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(sub.isFoundingMember || isLifetimeSub) && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold">
                <Award size={12} className="shrink-0" />
                {sub.isFoundingMember
                  ? t('subscription.badges.foundingLifetime')
                  : t('subscription.badges.lifetime')}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/25 text-xs font-bold">
              {rawStatus === 'pending_verification' ? (
                <Clock size={12} className="shrink-0" />
              ) : (
                <CheckCircle2 size={12} className="shrink-0" />
              )}
              <span>
                {t(`subscription.plans.${effectivePlan}`)} · {t(`subscription.statuses.${rawStatus}`)}
              </span>
            </span>
          </div>
        </div>

        {/* Pending Verification Fast-Approve / Reject Banner */}
        {isPendingReq && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all duration-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Clock size={18} />
              </div>
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-black text-amber-900 dark:text-amber-200">
                  {t('subscription.profileCard.pendingBannerTitle')}
                </p>
                <p className="text-xs font-semibold text-base-content/80">
                  {t('subscription.profileCard.pendingBannerDesc', {
                    plan: t(`subscription.plans.${sub.requestedPlan || 'pro'}`),
                    cycle: t(`subscription.cycleShort.${sub.requestedCycle || 'annual'}`),
                    currency: sub.requestedCurrency || 'EGP',
                  })}
                  {sub.provider && sub.provider !== 'none'
                    ? ` · ${t(`subscription.providers.${sub.provider}`)}`
                    : ''}
                </p>
                {sub.manualReference && (
                  <p className="text-xs font-mono font-bold text-base-content/75 tabular-nums" dir="ltr">
                    {t('subscription.profileCard.reference')}: {sub.manualReference}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setConfirmAction('reject_request')}
                className="btn btn-sm bg-error/12 hover:bg-error text-error hover:text-white border border-error/25 rounded-xl gap-1.5 font-bold text-xs cursor-pointer"
              >
                <XCircle size={15} />
                <span>{t('subscription.profileCard.rejectPendingBtn')}</span>
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleApprovePending}
                className="btn btn-sm bg-emerald-600 hover:bg-emerald-700 text-white border-0 rounded-xl gap-2 font-bold text-xs sm:text-sm shadow-md transition-all duration-200 disabled:opacity-60 cursor-pointer"
              >
                {isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={16} />}
                <span>
                  {isPending
                    ? t('subscription.profileCard.approvingBtn')
                    : t('subscription.profileCard.approvePendingBtn')}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Current Subscription Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-base-100 border border-neutral-light rounded-2xl p-4 text-xs">
          <div>
            <p className="text-base-content/50 font-semibold">{t('subscription.profileCard.effectivePlan')}</p>
            <p className="font-bold text-base-content mt-0.5">{t(`subscription.plans.${effectivePlan}`)}</p>
          </div>
          <div>
            <p className="text-base-content/50 font-semibold">{t('subscription.profileCard.rawStatus')}</p>
            <p className="font-bold text-base-content mt-0.5">{t(`subscription.statuses.${rawStatus}`)}</p>
          </div>
          <div>
            <p className="text-base-content/50 font-semibold">{t('subscription.profileCard.billingCycle')}</p>
            <p className="font-bold text-base-content mt-0.5">
              {t(`subscription.cycleShort.${sub.billingCycle || 'monthly'}`)}
            </p>
          </div>
          <div>
            <p className="text-base-content/50 font-semibold">{t('subscription.profileCard.periodWindow')}</p>
            <p className="font-bold text-base-content mt-0.5 tabular-nums">{periodDisplay}</p>
          </div>
          <div>
            <p className="text-base-content/50 font-semibold">{t('subscription.profileCard.provider')}</p>
            <p className="font-bold text-base-content mt-0.5">
              {t(`subscription.providers.${sub.provider || 'none'}`)}
            </p>
          </div>
          <div>
            <p className="text-base-content/50 font-semibold">{t('subscription.profileCard.reference')}</p>
            <p className="font-mono font-bold text-base-content mt-0.5 truncate tabular-nums" dir="ltr">
              {sub.manualReference || t('subscription.profileCard.notApplicable')}
            </p>
          </div>
        </div>

        {/* Manual Activation / Custom Duration / Lifetime Form */}
        <form onSubmit={handleActivateExtend} className="space-y-4 pt-3 border-t border-neutral-light/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-base-content">
              {t('subscription.profileCard.formTitle')}
            </h3>
            <div className="inline-flex rounded-xl bg-base-100 border border-neutral-light p-1 gap-1">
              {['pro', 'elite'].map((planKey) => (
                <button
                  key={planKey}
                  type="button"
                  onClick={() => setSelectedPlan(planKey)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    selectedPlan === planKey
                      ? planKey === 'elite'
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'bg-primary text-white shadow-sm'
                      : 'text-base-content/70 hover:text-base-content'
                  }`}
                >
                  {planKey === 'elite' ? <Gem size={12} /> : <Crown size={12} />}
                  <span>{t(`subscription.plans.${planKey}`)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Duration Mode Selector Tabs */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-base-content/70">
              {t('subscription.profileCard.durationModeLabel')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'preset', icon: Layers, label: t('subscription.profileCard.modePreset') },
                { id: 'custom_days', icon: Clock, label: t('subscription.profileCard.modeCustomDays') },
                { id: 'end_date', icon: Calendar, label: t('subscription.profileCard.modeEndDate') },
                { id: 'lifetime', icon: Award, label: t('subscription.profileCard.modeLifetime') },
              ].map((m) => {
                const ModeIcon = m.icon;
                const active = durationMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDurationMode(m.id)}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-primary/12 text-primary border-primary/40 shadow-xs'
                        : 'bg-base-100 text-base-content/70 border-neutral-light hover:border-primary/30'
                    }`}
                  >
                    <ModeIcon size={14} className="shrink-0" />
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Duration Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {durationMode === 'preset' && (
              <div>
                <label className="block text-xs font-bold text-base-content/70 mb-1">
                  {t('subscription.profileCard.cycleLabel')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {CYCLE_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCycle(c.id)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold text-start transition-all cursor-pointer tabular-nums ${
                        selectedCycle === c.id
                          ? 'bg-primary text-primary-content border-primary'
                          : 'bg-base-100 text-base-content/75 border-neutral-light hover:border-primary/40'
                      }`}
                    >
                      {t(`subscription.cycles.${c.id}`)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {durationMode === 'custom_days' && (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-base-content/70">
                  {t('subscription.profileCard.customDaysLabel')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  dir="ltr"
                  value={customDays}
                  onChange={(e) => setCustomDays(e.target.value)}
                  className="input input-bordered input-sm h-10 w-full rounded-xl bg-base-100 tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CUSTOM_DAYS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setCustomDays(String(d))}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold tabular-nums cursor-pointer ${
                        Number(customDays) === d
                          ? 'bg-primary text-white border-primary'
                          : 'bg-base-100 text-base-content/70 border-neutral-light hover:border-primary/40'
                      }`}
                    >
                      +{d}d
                    </button>
                  ))}
                </div>
              </div>
            )}

            {durationMode === 'end_date' && (
              <div>
                <label className="block text-xs font-bold text-base-content/70 mb-1">
                  {t('subscription.profileCard.endDateLabel')}
                </label>
                <input
                  type="date"
                  dir="ltr"
                  min={tomorrowYmd}
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="input input-bordered input-sm h-10 w-full rounded-xl bg-base-100 tabular-nums"
                />
              </div>
            )}

            {durationMode === 'lifetime' && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3">
                <Award size={20} className="text-amber-600 dark:text-amber-400 shrink-0" />
                <div className="text-xs">
                  <p className="font-bold text-base-content">{t('subscription.profileCard.lifetimeGrantNoteTitle')}</p>
                  <p className="text-base-content/70">{t('subscription.profileCard.lifetimeGrantNoteDesc')}</p>
                </div>
              </div>
            )}

            {/* Payment Method */}
            <div>
              <label className="block text-xs font-bold text-base-content/70 mb-1">
                {t('subscription.profileCard.providerLabel')}
              </label>
              <select
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value)}
                className="select select-bordered select-sm h-10 w-full rounded-xl bg-base-100"
              >
                <option value="manual_instapay">{t('subscription.providers.manual_instapay')}</option>
                <option value="manual_wallet">{t('subscription.providers.manual_wallet')}</option>
                <option value="admin_grant">{t('subscription.providers.admin_grant')}</option>
              </select>
            </div>
          </div>

          {/* Stack vs Reset Toggle (when extending an active same-tier window) */}
          {durationMode !== 'lifetime' && durationMode !== 'end_date' && hasActiveStackableWindow && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-base-100 border border-neutral-light">
              <div className="text-xs">
                <p className="font-bold text-base-content">{t('subscription.profileCard.renewalModeTitle')}</p>
                <p className="text-base-content/60">
                  {t('subscription.profileCard.currentExpiryHint', {
                    date: formatDate(sub.currentPeriodEnd),
                  })}
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-base-200 p-1 gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setRenewalMode('stack')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    renewalMode === 'stack'
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-base-content/70 hover:text-base-content'
                  }`}
                >
                  {t('subscription.profileCard.stackBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => setRenewalMode('reset')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    renewalMode === 'reset'
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-base-content/70 hover:text-base-content'
                  }`}
                >
                  {t('subscription.profileCard.resetBtn')}
                </button>
              </div>
            </div>
          )}

          {/* Reference & Admin Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-base-content/70 mb-1">
                {t('subscription.profileCard.referenceLabel')}
              </label>
              <input
                type="text"
                dir="ltr"
                value={referenceInput}
                onChange={(e) => setReferenceInput(e.target.value)}
                placeholder={t('subscription.profileCard.referencePlaceholder')}
                maxLength={120}
                className="input input-bordered input-sm h-10 w-full rounded-xl bg-base-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-base-content/70 mb-1">
                {t('subscription.profileCard.notesLabel')}
              </label>
              <input
                type="text"
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder={t('subscription.profileCard.notesPlaceholder')}
                maxLength={500}
                className="input input-bordered input-sm h-10 w-full rounded-xl bg-base-100"
              />
            </div>
          </div>

          {/* Live Expiration Preview Box */}
          <div className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            previewSummary.isValid
              ? 'bg-primary/[0.05] border-primary/25'
              : 'bg-error/10 border-error/30'
          }`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles size={16} className={previewSummary.isValid ? 'text-primary shrink-0' : 'text-error shrink-0'} />
              <div className="min-w-0">
                <p className="font-bold text-base-content/70">
                  {t('subscription.profileCard.livePreviewLabel')}
                </p>
                <p className="font-black text-base-content mt-0.5">
                  {previewSummary.planLabel} · <span className="tabular-nums">{previewSummary.expiryLabel}</span>
                </p>
              </div>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 tabular-nums ${
              previewSummary.isValid ? 'bg-primary/15 text-primary' : 'bg-error/15 text-error'
            }`}>
              {previewSummary.daysLabel}
            </span>
          </div>

          {/* Bottom Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-base-content/80 cursor-pointer">
              <input
                type="checkbox"
                checked={durationMode === 'lifetime' || foundingFlag}
                onChange={(e) => setFoundingFlag(e.target.checked)}
                disabled={durationMode === 'lifetime'}
                className="checkbox checkbox-sm checkbox-primary"
              />
              <span>{t('subscription.profileCard.foundingToggleLabel')}</span>
            </label>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={!canRevoke || isPending}
                onClick={() => setConfirmAction('revoke')}
                className="btn btn-sm bg-error/10 text-error hover:bg-error hover:text-white border-0 rounded-xl gap-1.5 transition-all duration-200 disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw size={14} />
                <span>{t('subscription.profileCard.revokeBtn')}</span>
              </button>

              <button
                type="submit"
                disabled={isPending || !previewSummary.isValid}
                className="btn btn-sm btn-primary text-primary-content border-0 rounded-xl gap-1.5 shadow-sm transition-all duration-200 disabled:opacity-60 cursor-pointer"
              >
                {isPending ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={15} />}
                <span>{t('subscription.profileCard.activateExtendBtn')}</span>
              </button>
            </div>
          </div>
        </form>
      </Card>

      {/* Themed Confirm Modal for Revoke / Reject Request */}
      <Modal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={
          confirmAction === 'reject_request'
            ? t('subscription.profileCard.rejectPendingBtn')
            : t('subscription.profileCard.revokeBtn')
        }
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-base-content/80 leading-relaxed">
            {confirmAction === 'reject_request'
              ? t('subscription.profileCard.rejectConfirm', { name: dentist.name })
              : t('subscription.profileCard.revokeConfirm', { name: dentist.name })}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              disabled={isPending}
              className="btn btn-sm btn-ghost rounded-xl"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              onClick={handleConfirmAction}
              disabled={isPending}
              className="btn btn-sm btn-error text-white rounded-xl gap-1.5"
            >
              {isPending && <Loader2 size={14} className="animate-spin" />}
              <span>
                {confirmAction === 'reject_request'
                  ? t('subscription.profileCard.confirmRejectBtn')
                  : t('subscription.profileCard.confirmRevokeBtn')}
              </span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
