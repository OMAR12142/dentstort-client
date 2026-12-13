import { useNavigate, useSearchParams } from 'react-router-dom';
import { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Search,
  Users,
  ShieldCheck,
  Ban,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
  Crown,
  Gem,
  Award,
  Layers,
  Clock,
  AlertCircle,
  ExternalLink,
  Briefcase,
} from 'lucide-react';
import { useAdminDentists, useAdminStats, useToggleDentistStatus } from '../../hooks/useAdmin';
import Card from '../../components/Card';
import { TableRowSkeleton } from '../../components/Skeleton';

const FILTER_OPTIONS = [
  { id: 'all', labelKey: 'subscription.filters.all' },
  { id: 'pending_verification', labelKey: 'subscription.filters.pending_verification' },
  { id: 'pro', labelKey: 'subscription.filters.pro' },
  { id: 'elite', labelKey: 'subscription.filters.elite' },
  { id: 'lifetime', labelKey: 'subscription.filters.lifetime' },
  { id: 'starter', labelKey: 'subscription.filters.starter' },
  { id: 'expired', labelKey: 'subscription.filters.expired' },
  { id: 'suspended', labelKey: 'subscription.filters.suspended' },
];

export default function AdminUsers() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const isRtl = i18n.dir() === 'rtl';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlFilter = searchParams.get('filter');
  const activeFilter = FILTER_OPTIONS.some((f) => f.id === urlFilter) ? urlFilter : 'all';

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const queryFilters = useMemo(() => {
    const base = {
      search: debouncedSearch,
      page,
      limit,
    };
    if (activeFilter !== 'all') {
      base.filter = activeFilter;
    }
    return base;
  }, [debouncedSearch, page, limit, activeFilter]);

  const { data, isLoading, isFetching, isError, error } = useAdminDentists(queryFilters);
  const { data: statsData } = useAdminStats();
  const { mutate: toggleStatus, isPending: isToggling } = useToggleDentistStatus();

  const [togglingId, setTogglingId] = useState(null);

  const pendingCount = statsData?.pendingSubscriptions ?? 0;
  const expiredCount = statsData?.expiredCount ?? 0;
  const suspendedCount = statsData?.suspendedCount ?? 0;

  const dentists = data?.dentists || [];
  const totalDentists = data?.totalDentists ?? 0;
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const safePage = Math.min(page, totalPages);

  const handleSelectFilter = (nextFilter) => {
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (nextFilter === 'all') {
      nextParams.delete('filter');
    } else {
      nextParams.set('filter', nextFilter);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleSearchChange = (e) => {
    setPage(1);
    setSearch(e.target.value);
  };

  const handleToggle = (id) => {
    setTogglingId(id);
    toggleStatus(id, {
      onSettled: () => setTogglingId(null),
    });
  };

  const handlePrevPage = () => setPage((p) => Math.max(1, p - 1));
  const handleNextPage = () => setPage((p) => Math.min(totalPages, p + 1));

  const renderSubscriptionBadge = (dentist) => {
    const sub = dentist.subscription || {};
    const summary = dentist.planSummary || {};
    const effectivePlan = summary.effectivePlan || sub.plan || 'starter';
    const isPending = sub.status === 'pending_verification';
    const isLifetime = Boolean(sub.isLifetime || sub.isFoundingMember);
    const isExpired =
      !isPending &&
      !isLifetime &&
      (['expired', 'past_due'].includes(sub.status) ||
        ['expired', 'past_due'].includes(summary.status) ||
        Boolean(summary.isDowngraded));

    if (isPending) {
      const reqPlanLabel = t(`subscription.plans.${sub.requestedPlan || 'pro'}`);
      const reqCycleLabel = t(`subscription.cycleShort.${sub.requestedCycle || 'annual'}`);
      return (
        <div className="flex flex-col items-start gap-1">
          <button
            type="button"
            onClick={() => navigate(`/admin/dentists/${dentist._id}#subscription`)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35 text-[11px] font-extrabold hover:bg-amber-500/25 transition-colors cursor-pointer"
          >
            <Clock size={11} className="shrink-0" />
            <span>
              {t('subscription.badges.pendingPrefix')}: {reqPlanLabel} · {reqCycleLabel}
            </span>
          </button>
          {sub.manualReference && (
            <span className="text-[10px] font-mono font-bold text-base-content/55 px-1 truncate max-w-[180px] tabular-nums" dir="ltr">
              {sub.manualReference}
            </span>
          )}
        </div>
      );
    }

    if (isLifetime) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold whitespace-nowrap">
          <Award size={11} className="shrink-0" />
          <span>
            {sub.isFoundingMember
              ? t('subscription.badges.foundingLifetime')
              : t('subscription.badges.lifetime')}
          </span>
        </span>
      );
    }

    if (isExpired) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error/10 text-error border border-error/25 text-[11px] font-bold whitespace-nowrap">
          <AlertCircle size={11} className="shrink-0" />
          <span>{t(`subscription.statuses.${sub.status || 'expired'}`)}</span>
        </span>
      );
    }

    if (effectivePlan === 'elite') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25 text-[11px] font-bold whitespace-nowrap">
          <Gem size={11} className="shrink-0" />
          <span>
            {t('subscription.plans.elite')} · {t('subscription.statuses.active')}
          </span>
        </span>
      );
    }

    if (effectivePlan === 'pro') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/12 text-primary border border-primary/25 text-[11px] font-bold whitespace-nowrap">
          <Crown size={11} className="shrink-0" />
          <span>
            {t('subscription.plans.pro')} · {t('subscription.statuses.active')}
          </span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-base-100 text-base-content/65 border border-neutral-light text-[11px] font-semibold whitespace-nowrap">
        <Layers size={11} className="shrink-0" />
        <span>{t('subscription.plans.starter')}</span>
      </span>
    );
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-1.5 h-6 bg-primary rounded-full" />
            <h1 className={`text-xl sm:text-2xl font-black text-base-content ${isRtl ? '' : 'uppercase tracking-tight italic'}`}>
              {t('dentists.registryTitle')}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-base-content/55 font-medium ms-4 mt-0.5">
            {t('dentists.registrySubtitle')}
          </p>
        </div>

        <div className={`flex items-center gap-2 px-3 py-1.5 bg-primary/5 border border-primary/20 rounded-full text-[10px] font-black text-primary self-start tabular-nums ${isRtl ? '' : 'uppercase tracking-widest'}`}>
          <Users size={12} />
          {t('dentists.activeProfessionals', { count: totalDentists })}
        </div>
      </div>

      {/* ── Subscription Filter Pills ── */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_OPTIONS.map((opt) => {
          const isSelected = activeFilter === opt.id;
          const isPendingTab = opt.id === 'pending_verification';
          const countForTab =
            opt.id === 'pending_verification'
              ? pendingCount
              : opt.id === 'expired'
                ? expiredCount
                : opt.id === 'suspended'
                  ? suspendedCount
                  : 0;
          const showBadgeCount = countForTab > 0;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelectFilter(opt.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all duration-200 ease-out cursor-pointer ${
                isSelected
                  ? isPendingTab
                    ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                    : opt.id === 'suspended'
                      ? 'bg-error text-white border-error shadow-sm'
                      : 'bg-primary text-primary-content border-primary shadow-sm'
                  : isPendingTab && showBadgeCount
                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35 hover:bg-amber-500/20'
                    : 'bg-base-200 text-base-content/75 border-neutral-light hover:border-primary/40 hover:text-base-content'
              }`}
            >
              <span>{t(opt.labelKey)}</span>
              {showBadgeCount && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none tabular-nums ${
                    isSelected
                      ? 'bg-white/25 text-white'
                      : isPendingTab
                        ? 'bg-amber-500 text-white'
                        : 'bg-base-300 text-base-content/75'
                  }`}
                >
                  {countForTab}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Unified Search & Info Bar ── */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        <div className="relative flex-1 max-w-md group">
          <Search
            size={16}
            className="absolute start-3 top-1/2 -translate-y-1/2 text-base-content/35 transition-colors group-focus-within:text-primary pointer-events-none"
          />
          <input
            type="text"
            placeholder={t('dentists.searchPlaceholder')}
            value={search}
            onChange={handleSearchChange}
            className="input input-sm w-full ps-10 pe-10 py-5 bg-base-200/50 border-neutral-light/50 text-sm font-medium focus:border-primary focus:ring-0 focus:outline-none rounded-xl transition-all"
          />
          {isFetching && (
            <div className="absolute end-3.5 top-1/2 -translate-y-1/2">
              <span className="loading loading-spinner loading-xs opacity-40" />
            </div>
          )}
        </div>

        <div className={`flex items-center gap-2 text-[10px] font-black text-base-content/40 px-1 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
          <Filter size={12} />
          {debouncedSearch || activeFilter !== 'all' ? t('dentists.filteredView') : t('dentists.globalView')}
        </div>
      </div>

      {/* ── Error state ── */}
      {isError && (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-base-200/30 rounded-3xl border border-dashed border-error/20">
          <ShieldCheck size={48} className="text-error opacity-25 mb-4" />
          <h2 className={`text-lg font-black text-base-content mb-2 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
            {t('dentists.syncFailed')}
          </h2>
          <p className="text-xs font-medium text-base-content/55 max-w-sm">
            {error?.response?.data?.message || error?.message || t('dentists.syncErrorDesc')}
          </p>
        </div>
      )}

      {/* ── Mobile Stacked Cards (< md) ── */}
      {!isError && (
        <div className="md:hidden space-y-3">
          {isLoading ? (
            [...Array(4)].map((_, i) => (
              <Card key={i} className="p-4 animate-pulse space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-base-300" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-4 bg-base-300 rounded w-36" />
                    <div className="h-3 bg-base-300 rounded w-48" />
                  </div>
                </div>
              </Card>
            ))
          ) : dentists.length === 0 ? (
            <Card className="p-10 text-center text-base-content/45">
              <Users size={40} className="mx-auto mb-3 opacity-20" />
              <p className={`text-sm font-black ${isRtl ? '' : 'uppercase tracking-widest italic'}`}>
                {debouncedSearch || activeFilter !== 'all' ? t('dentists.zeroMatches') : t('dentists.noDentists')}
              </p>
            </Card>
          ) : (
            dentists.map((dentist) => {
              const isSuspended = dentist.status === 'suspended';
              const isThisToggling = togglingId === dentist._id;

              return (
                <Card
                  key={dentist._id}
                  className={`p-4 space-y-3 border-neutral-light/60 ${
                    isSuspended ? 'bg-error/[0.03] border-error/25' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/dentists/${dentist._id}`)}
                      className="flex items-center gap-3 text-start min-w-0 flex-1 cursor-pointer"
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-black shrink-0 ${
                        isSuspended ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary'
                      }`}>
                        {dentist.name?.[0]?.toUpperCase() || '?'}
                      </div>
                      <div className="min-w-0">
                        <p className={`text-sm font-black truncate ${
                          isSuspended ? 'text-base-content/50 line-through' : 'text-base-content'
                        }`}>
                          {dentist.name}
                        </p>
                        <p className="text-[11px] font-medium text-base-content/60 truncate" dir="ltr">
                          {dentist.email}
                        </p>
                        {dentist.phone && (
                          <p className="text-[11px] font-semibold text-base-content/45 tabular-nums" dir="ltr">
                            {dentist.phone}
                          </p>
                        )}
                      </div>
                    </button>

                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${
                      isSuspended ? 'bg-error/10 text-error' : 'bg-success/10 text-success'
                    }`}>
                      {isSuspended ? <Ban size={10} /> : <CheckCircle size={10} />}
                      {isSuspended ? t('dentists.suspended') : t('dentists.active')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-neutral-light/50">
                    <div>{renderSubscriptionBadge(dentist)}</div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-base-content/65 tabular-nums">
                      <span>{dentist.patientCount ?? 0} {t('dentists.totalPatients')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{dentist.sessionCount ?? 0} {t('dentists.totalSessions')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <Briefcase size={11} className="shrink-0" />
                        <span>{dentist.portfolioCaseCount ?? 0} {t('dentists.totalPortfolioCases')}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/dentists/${dentist._id}`)}
                      className="btn btn-xs btn-ghost border border-neutral-light rounded-lg gap-1 flex-1"
                    >
                      <ExternalLink size={12} />
                      {t('dentists.viewProfile')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggle(dentist._id)}
                      disabled={isToggling}
                      className={`btn btn-xs rounded-lg font-black border-0 flex-1 ${
                        isSuspended
                          ? 'bg-success/15 text-success hover:bg-success hover:text-white'
                          : 'bg-error/10 text-error hover:bg-error hover:text-white'
                      } ${isThisToggling ? 'loading' : ''}`}
                    >
                      {isSuspended ? t('dentists.activateBtn') : t('dentists.suspendBtn')}
                    </button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* ── Desktop Data Table (md+) ── */}
      {!isError && (
        <div className="hidden md:block">
          <Card className="p-0 overflow-hidden border-neutral-light/50 bg-base-100/50 backdrop-blur-sm">
            <div className="overflow-x-auto min-w-0">
              <table className="table w-full">
                {/* ── Table Head ── */}
                <thead>
                  <tr className="border-b border-neutral-light/50 bg-base-200/40">
                    <th className={`text-[10px] font-black text-base-content/45 px-6 py-4 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('dentists.colProfessional')}
                    </th>
                    <th className={`text-[10px] font-black text-base-content/45 px-6 py-4 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('dentists.colContact')}
                    </th>
                    <th className={`text-[10px] font-black text-base-content/45 px-4 py-4 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('subscription.colSubscription')}
                    </th>
                    <th className={`text-[10px] font-black text-base-content/45 px-6 py-4 text-center ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('dentists.colMetrics')}
                    </th>
                    <th className={`text-[10px] font-black text-base-content/45 px-6 py-4 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('dentists.colStatus')}
                    </th>
                    <th className={`text-[10px] font-black text-base-content/45 px-6 py-4 text-center ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('dentists.colGovernance')}
                    </th>
                  </tr>
                </thead>

                {/* ── Table Body ── */}
                <tbody className="divide-y divide-neutral-light/30">
                  {isLoading ? (
                    <TableRowSkeleton rows={limit} cols={6} />
                  ) : dentists.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-24 text-base-content/35">
                        <Users size={48} className="mx-auto mb-4 opacity-15" />
                        <p className={`text-sm font-black ${isRtl ? '' : 'uppercase tracking-widest italic'}`}>
                          {debouncedSearch || activeFilter !== 'all' ? t('dentists.zeroMatches') : t('dentists.noDentists')}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    dentists.map((dentist) => {
                      const isSuspended = dentist.status === 'suspended';
                      const isThisToggling = togglingId === dentist._id;

                      return (
                        <tr
                          key={dentist._id}
                          className={`group transition-all ${
                            isSuspended ? 'bg-error/[0.02] grayscale-[0.4]' : 'hover:bg-base-200/30'
                          }`}
                        >
                          {/* Professional */}
                          <td className="px-6 py-4">
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/dentists/${dentist._id}`)}
                              className="flex items-center gap-4 text-start focus:outline-none cursor-pointer"
                            >
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-black shrink-0 transition-all ${
                                isSuspended ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary group-hover:scale-105'
                              }`}>
                                {dentist.name?.[0]?.toUpperCase() || '?'}
                              </div>
                              <div className="min-w-0">
                                <p className={`text-sm font-black transition-colors ${isRtl ? '' : 'uppercase tracking-tight'} ${
                                  isSuspended ? 'text-base-content/40 line-through' : 'text-base-content group-hover:text-primary'
                                }`}>
                                  {dentist.name}
                                </p>
                              </div>
                            </button>
                          </td>

                          {/* Contact */}
                          <td className="px-6 py-4">
                            <p className={`text-xs font-medium ${isSuspended ? 'text-base-content/35' : 'text-base-content/70'}`} dir="ltr">
                              {dentist.email}
                            </p>
                            <p className="text-[11px] font-semibold text-base-content/45 mt-0.5 tabular-nums" dir="ltr">
                              {dentist.phone || t('dentists.noPhoneIndexed')}
                            </p>
                          </td>

                          {/* Subscription */}
                          <td className="px-4 py-4">
                            {renderSubscriptionBadge(dentist)}
                          </td>

                          {/* Metrics */}
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-center gap-3 tabular-nums">
                              <div className="flex flex-col items-center">
                                <span className={`text-xs font-black ${isSuspended ? 'text-base-content/30' : 'text-sky-600'}`}>
                                  {dentist.patientCount ?? 0}
                                </span>
                                <span className={`text-[9px] font-black opacity-45 ${isRtl ? '' : 'uppercase tracking-tighter italic'}`}>{t('dentists.totalPatients')}</span>
                              </div>
                              <div className="w-px h-4 bg-neutral-light/50" />
                              <div className="flex flex-col items-center">
                                <span className={`text-xs font-black ${isSuspended ? 'text-base-content/30' : 'text-primary'}`}>
                                  {dentist.sessionCount ?? 0}
                                </span>
                                <span className={`text-[9px] font-black opacity-45 ${isRtl ? '' : 'uppercase tracking-tighter italic'}`}>{t('dentists.totalSessions')}</span>
                              </div>
                              <div className="w-px h-4 bg-neutral-light/50" />
                              <div className="flex flex-col items-center">
                                <span className={`text-xs font-black inline-flex items-center gap-1 ${isSuspended ? 'text-base-content/30' : 'text-amber-600 dark:text-amber-400'}`}>
                                  <Briefcase size={11} className="shrink-0" />
                                  <span>{dentist.portfolioCaseCount ?? 0}</span>
                                </span>
                                <span className={`text-[9px] font-black opacity-45 whitespace-nowrap ${isRtl ? '' : 'uppercase tracking-tighter italic'}`}>{t('dentists.totalPortfolioCases')}</span>
                              </div>
                            </div>
                          </td>

                          {/* Status */}
                          <td className="px-6 py-4">
                            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black ${isRtl ? '' : 'uppercase tracking-widest'} ${
                              isSuspended ? 'bg-error/10 text-error' : 'bg-success/10 text-success'
                            }`}>
                              {isSuspended ? <Ban size={10} /> : <CheckCircle size={10} />}
                              {isSuspended ? t('dentists.suspended') : t('dentists.active')}
                            </div>
                          </td>

                          {/* Governance (Actions) */}
                          <td className="px-6 py-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggle(dentist._id)}
                              disabled={isToggling}
                              className={`btn btn-xs rounded-lg font-black transition-all cursor-pointer ${isRtl ? '' : 'uppercase tracking-tighter'} ${
                                isSuspended
                                  ? 'bg-success/10 text-success hover:bg-success hover:text-white border-0'
                                  : 'bg-error/5 text-error hover:bg-error hover:text-white border-0'
                              } ${isThisToggling ? 'loading' : ''}`}
                            >
                              {isSuspended ? t('dentists.activateBtn') : t('dentists.suspendBtn')}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ── Pagination Footer ── */}
      {!isError && totalDentists > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 rounded-2xl border border-neutral-light/50 bg-base-200/30 gap-4">
          <div className={`text-[10px] font-black text-base-content/50 tabular-nums ${isRtl ? '' : 'uppercase tracking-widest'}`}>
            {t('dentists.showingPrefix')} <span className="text-base-content font-black">{dentists.length}</span> {t('dentists.ofPrefix')} <span className="text-base-content font-black">{totalDentists}</span> {t('dentists.totalResults')}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevPage}
              disabled={safePage === 1 || isFetching}
              className="btn btn-square btn-ghost btn-xs disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft size={16} className="rtl:rotate-180" />
            </button>
            <div className="flex items-center bg-base-100 rounded-lg border border-neutral-light/50 p-0.5 tabular-nums">
              {[...Array(totalPages)].map((_, i) => {
                const p = i + 1;
                if (totalPages > 5 && p > 1 && p < totalPages && Math.abs(p - safePage) > 1) {
                  if (p === 2 || p === totalPages - 1) return <span key={p} className="px-1 opacity-30 text-[10px]">...</span>;
                  return null;
                }
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    className={`w-7 h-7 rounded-md text-[10px] font-black transition-all cursor-pointer ${
                      safePage === p ? 'bg-primary text-white shadow-sm' : 'hover:bg-base-200 text-base-content/60'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleNextPage}
              disabled={safePage === totalPages || isFetching}
              className="btn btn-square btn-ghost btn-xs disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight size={16} className="rtl:rotate-180" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
