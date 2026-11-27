import { useParams, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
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
  useTogglePortfolioStatus
} from '../../hooks/useAdmin';
import { useAuthStore } from '../../store/authStore';
import { clearUserQueryCache } from '../../api/queryClient';
import Card from '../../components/Card';
import Modal from '../../components/Modal';

const PIE_COLORS = [
  '#0A66C2', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
  '#EC4899', '#14B8A6', '#F97316', '#6366F1',
];

const KPI = ({ icon: Icon, label, value, color = 'primary', isRtl = false }) => (
  <Card className="p-4">
    <div className="flex items-center gap-3">
      <div className={`w-9 h-9 rounded-lg bg-${color}/10 flex items-center justify-center`}>
        <Icon size={18} className={`text-${color}`} />
      </div>
      <div className="min-w-0">
        <p className={`text-xs text-base-content/60 font-semibold ${isRtl ? '' : 'uppercase tracking-wider'}`}>{label}</p>
        <p className="text-lg font-bold text-base-content truncate">{value}</p>
      </div>
    </div>
  </Card>
);

/* ── Custom Tooltip ──────────────────────────── */
const ChartTooltip = ({ active, payload, t, fmt, currency }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div className="bg-base-200 border border-neutral-light rounded-lg p-3 shadow-md text-xs">
      <p className="font-semibold text-base-content">{d.name}</p>
      <p className="text-base-content/70">
        {t('dentistProfile.sessionsCount', { count: d.value, amount: fmt(d.payload.revenue), currency })}
      </p>
    </div>
  );
};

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
  const setAuth = useAuthStore((s) => s.setAuth);
  const queryClient = useQueryClient();

  // Reset Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [tempPassword, setTempPassword] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [resetError, setResetError] = useState('');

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
      }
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
        // Switch session to this user, but flag it as shadow mode
        setAuth(res, res.accessToken, true);
        clearUserQueryCache(queryClient);
        navigate('/dashboard');
      }
    });
  };

  const handleTogglePortfolio = () => {
    togglePortfolio(id);
  };

  if (isLoading) {
    return (
      <div className="space-y-5 pb-8">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm text-primary hover:underline">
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
        <button onClick={() => navigate(-1)} className="mt-4 flex items-center gap-1 text-sm text-primary hover:underline">
          <ArrowLeft size={16} className="rtl:rotate-180" /> {t('common:actions.goBack')}
        </button>
      </div>
    );
  }

  const { dentist, stats, patientCount, clinics, earningsByClinic, treatmentBreakdown, portfolio } = data;

  return (
    <div className="space-y-5 sm:space-y-6 pb-8">
      {/* ── Back + Header ── */}
      <div>
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-sm text-primary hover:underline mb-3"
        >
          <ArrowLeft size={16} className="rtl:rotate-180" /> {t('dentistProfile.backToDentists')}
        </button>
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xl font-bold shrink-0">
            {dentist.name?.[0]?.toUpperCase() || '?'}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-base-content">{dentist.name}</h1>
            <p className="text-xs sm:text-sm text-base-content/60">{dentist.email} · {dentist.phone || t('dentistProfile.noPhone')}</p>
          </div>
          <div className="ms-auto flex flex-wrap items-center gap-3">
            {portfolio && (
              <a
                href={`/portfolio/${portfolio.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-ghost gap-2 border-neutral-light"
                title={t('dentistProfile.viewPortfolioTitle')}
              >
                <ExternalLink size={14} />
                {t('dentistProfile.viewPortfolio')}
              </a>
            )}
            <button
              onClick={handleShadowAccess}
              disabled={isImpersonating || dentist.status === 'suspended'}
              className="btn btn-sm btn-primary gap-2"
              title={t('dentistProfile.shadowAccessTitle')}
            >
              {isImpersonating ? <span className="loading loading-spinner loading-xs" /> : <Users size={14} />}
              {t('dentistProfile.shadowAccess')}
            </button>
            <button
              onClick={initiateReset}
              disabled={dentist.status === 'suspended'}
              className="btn btn-sm btn-outline border-neutral-light text-base-content/80 hover:bg-warning/10 hover:text-warning hover:border-warning/30"
              title={t('dentistProfile.resetPasswordTitle')}
            >
              <Key size={14} />
              {t('dentistProfile.resetPassword')}
            </button>
            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
              dentist.status === 'suspended'
                ? 'bg-error/10 text-error'
                : 'bg-success/10 text-success'
            }`}>
              {dentist.status === 'suspended' ? t('dentists.suspended') : t('dentists.active')}
            </span>
          </div>
        </div>
      </div>

      {/* ── KPI Row ── */}
      <motion.div
        className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <KPI icon={DollarSign} label={t('dentistProfile.revenue')} value={`${fmt(stats.totalRevenue)} ${currency}`} color="primary" isRtl={isRtl} />
        <KPI icon={TrendingUp} label={t('dentistProfile.collected')} value={`${fmt(stats.totalPaid)} ${currency}`} color="success" isRtl={isRtl} />
        <KPI icon={Wallet} label={t('dentistProfile.dentistCut')} value={`${fmt(stats.totalDentistCut)} ${currency}`} color="info" isRtl={isRtl} />
        <KPI icon={Users} label={t('dentistProfile.patients')} value={patientCount} color="secondary" isRtl={isRtl} />
        <KPI icon={CalendarDays} label={t('dentistProfile.sessions')} value={stats.sessionCount} color="accent" isRtl={isRtl} />
      </motion.div>

      {/* ── Portfolio Control ── */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
        <Card className="p-5 border-s-4 border-primary">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-base-content flex items-center gap-2">
                <Briefcase size={18} className="text-primary" />
                {t('dentistProfile.portfolioModerationTitle')}
              </h2>
              <p className="text-sm text-base-content/60">
                {t('dentistProfile.portfolioModerationDesc')}
              </p>
            </div>
            <div className="flex items-center gap-3">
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
                    onClick={handleTogglePortfolio}
                    disabled={isTogglingPortfolio}
                    className={`btn btn-sm ${data.portfolio.isSuspended ? 'btn-success' : 'btn-error'} min-w-[140px]`}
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
                <span className={`text-xs font-medium text-base-content/40 ${isRtl ? '' : 'italic'}`}>{t('dentistProfile.noPortfolioCreated')}</span>
              )}
            </div>
          </div>
        </Card>
      </motion.div>

      {/* ── Two-Column: Treatment Breakdown + Clinics ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Treatment Category Pie */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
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
        </motion.div>

        {/* Earnings by Clinic */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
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
                        <td className="px-4 py-2.5 text-sm text-end text-base-content">{fmt(c.totalRevenue)} {currency}</td>
                        <td className="px-4 py-2.5 text-sm text-end text-success">{fmt(c.totalDentistCut)} {currency}</td>
                        <td className="px-4 py-2.5 text-center">
                          <span className="inline-flex items-center justify-center min-w-[24px] px-2 py-0.5 rounded-full text-xs font-semibold bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400">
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
        </motion.div>
      </div>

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
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-ghost"
                  disabled={isResetting}
                >
                  {t('common:actions.cancel')}
                </button>
                <button 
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
                    onClick={copyToClipboard}
                    className={`flex items-center gap-2 px-4 py-4 h-full border-l border-neutral-light transition-colors ${
                      isCopied ? 'bg-success/20 text-success' : 'hover:bg-base-200 text-base-content/70 hover:text-base-content'
                    }`}
                  >
                    {isCopied ? <Check size={18} /> : <Copy size={18} />}
                  </button>
                </div>
                {isCopied && (
                  <p className="text-xs font-semibold text-success animate-fade-in">
                    {t('dentistProfile.copiedToClipboard')}
                  </p>
                )}
              </div>

              <div className="mt-8">
                <button 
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
