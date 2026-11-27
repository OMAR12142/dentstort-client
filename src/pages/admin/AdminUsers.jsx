import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { 
  Search, 
  Users, 
  ShieldCheck, 
  Ban, 
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Filter
} from 'lucide-react';
import { useAdminDentists, useToggleDentistStatus } from '../../hooks/useAdmin';
import Card from '../../components/Card';
import { TableRowSkeleton } from '../../components/Skeleton';

export default function AdminUsers() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const isRtl = i18n.dir() === 'rtl';
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  // Reset to page 1 when search changes
  useEffect(() => {
    setPage(1);
  }, [search]);

  const { data, isLoading, isFetching, isError, error } = useAdminDentists({ search, page, limit });
  const { mutate: toggleStatus, isPending: isToggling } = useToggleDentistStatus();

  const [togglingId, setTogglingId] = useState(null);

  const dentists = data?.dentists || [];
  const totalDentists = data?.totalDentists || 0;
  const totalPages = data?.totalPages || 1;

  const handleToggle = (id) => {
    setTogglingId(id);
    toggleStatus(id, {
      onSettled: () => setTogglingId(null),
    });
  };

  const handlePrevPage = () => setPage((p) => Math.max(1, p - 1));
  const handleNextPage = () => setPage((p) => Math.min(totalPages, p + 1));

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
          <p className="text-xs sm:text-sm text-base-content/50 font-medium ms-4 mt-0.5">
            {t('dentists.registrySubtitle')}
          </p>
        </div>

        <div className={`flex items-center gap-2 px-3 py-1.5 bg-primary/5 border border-primary/20 rounded-full text-[10px] font-black text-primary self-start ${isRtl ? '' : 'uppercase tracking-widest'}`}>
          <Users size={12} />
          {t('dentists.activeProfessionals', { count: totalDentists })}
        </div>
      </div>

      {/* ── Unified Search & Info Bar ── */}
      <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center">
        <div className="relative flex-1 max-w-md group">
          <Search
            size={16}
            className="absolute start-3 top-1/2 -translate-y-1/2 text-base-content/30 transition-colors group-focus-within:text-primary pointer-events-none"
          />
          <input
            type="text"
            placeholder={t('dentists.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input input-sm w-full ps-10 pe-4 py-5 bg-base-200/50 border-neutral-light/50 text-sm font-medium focus:border-primary focus:ring-0 focus:outline-none rounded-xl transition-all"
          />
          {isFetching && (
            <div className="absolute end-4 top-1/2 -translate-y-1/2">
              <span className="loading loading-spinner loading-xs opacity-20" />
            </div>
          )}
        </div>

        <div className={`flex items-center gap-4 text-[10px] font-black text-base-content/30 px-2 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
          <Filter size={12} />
          {search ? t('dentists.filteredView') : t('dentists.globalView')}
        </div>
      </div>

      {/* ── Error state ── */}
      {isError && (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-base-200/30 rounded-3xl border border-dashed border-error/20">
          <ShieldCheck size={48} className="text-error opacity-20 mb-4" />
          <h2 className={`text-lg font-black text-base-content mb-2 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
            {t('dentists.syncFailed')}
          </h2>
          <p className="text-xs font-medium text-base-content/50 max-w-sm">
            {error?.response?.data?.message || error?.message || t('dentists.syncErrorDesc')}
          </p>
        </div>
      )}

      {/* ── Data Table ── */}
      {!isError && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card className="p-0 overflow-hidden border-neutral-light/50 bg-base-100/50 backdrop-blur-sm">
            <div className="overflow-x-auto min-w-0">
              <table className="table w-full">
                {/* ── Table Head ── */}
                <thead>
                  <tr className="border-b border-neutral-light/50 bg-base-200/40">
                    <th className={`text-[10px] font-black text-base-content/40 px-6 py-4 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('dentists.colProfessional')}
                    </th>
                    <th className={`text-[10px] font-black text-base-content/40 px-6 py-4 hidden sm:table-cell ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('dentists.colContact')}
                    </th>
                    <th className={`text-[10px] font-black text-base-content/40 px-6 py-4 text-center ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('dentists.colMetrics')}
                    </th>
                    <th className={`text-[10px] font-black text-base-content/40 px-6 py-4 hidden md:table-cell ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('dentists.colStatus')}
                    </th>
                    <th className={`text-[10px] font-black text-base-content/40 px-6 py-4 text-center ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
                      {t('dentists.colGovernance')}
                    </th>
                  </tr>
                </thead>

                {/* ── Table Body ── */}
                <tbody className="divide-y divide-neutral-light/30">
                  {isLoading ? (
                    <TableRowSkeleton rows={limit} cols={5} />
                  ) : dentists.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-24 text-base-content/30">
                        <Users size={48} className="mx-auto mb-4 opacity-10" />
                        <p className={`text-sm font-black ${isRtl ? '' : 'uppercase tracking-widest italic'}`}>
                          {search ? t('dentists.zeroMatches') : t('dentists.noDentists')}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    dentists.map((dentist, idx) => {
                      const isSuspended = dentist.status === 'suspended';
                      const isThisToggling = togglingId === dentist._id;

                      return (
                        <motion.tr
                          key={dentist._id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: idx * 0.05 }}
                          className={`group transition-all ${
                            isSuspended ? 'bg-error/[0.02] grayscale-[0.4]' : 'hover:bg-base-200/30'
                          }`}
                        >
                          {/* Professional */}
                          <td className="px-6 py-4">
                            <button 
                              onClick={() => navigate(`/admin/dentists/${dentist._id}`)}
                              className="flex items-center gap-4 text-start focus:outline-none"
                            >
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-black transition-all ${
                                isSuspended ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary group-hover:scale-110'
                              }`}>
                                {dentist.name?.[0]?.toUpperCase() || '?'}
                              </div>
                              <div className="min-w-0">
                                <p className={`text-sm font-black transition-colors ${isRtl ? '' : 'uppercase tracking-tight'} ${
                                  isSuspended ? 'text-base-content/40 line-through' : 'text-base-content group-hover:text-primary'
                                }`}>
                                  {dentist.name}
                                </p>
                                <p className="text-[10px] font-bold text-base-content/30 block sm:hidden">
                                  {dentist.email}
                                </p>
                              </div>
                            </button>
                          </td>

                          {/* Contact */}
                          <td className="px-6 py-4 hidden sm:table-cell">
                            <p className={`text-xs font-medium ${isSuspended ? 'text-base-content/30' : 'text-base-content/60'}`}>
                              {dentist.email}
                            </p>
                            <p className="text-[10px] font-bold text-base-content/30 mt-0.5">
                              {dentist.phone || t('dentists.noPhoneIndexed')}
                            </p>
                          </td>

                          {/* Metrics */}
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-center gap-3">
                              <div className="flex flex-col items-center">
                                <span className={`text-xs font-black ${isSuspended ? 'text-base-content/30' : 'text-sky-600'}`}>
                                  {dentist.patientCount ?? 0}
                                </span>
                                <span className={`text-[8px] font-black opacity-30 ${isRtl ? '' : 'uppercase tracking-tighter italic'}`}>{t('dentists.totalPatients')}</span>
                              </div>
                              <div className="w-px h-4 bg-neutral-light/50" />
                              <div className="flex flex-col items-center">
                                <span className={`text-xs font-black ${isSuspended ? 'text-base-content/30' : 'text-primary'}`}>
                                  {dentist.sessionCount ?? 0}
                                </span>
                                <span className={`text-[8px] font-black opacity-30 ${isRtl ? '' : 'uppercase tracking-tighter italic'}`}>{t('dentists.totalSessions')}</span>
                              </div>
                            </div>
                          </td>

                          {/* Status */}
                          <td className="px-6 py-4 hidden md:table-cell">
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
                              onClick={() => handleToggle(dentist._id)}
                              disabled={isToggling}
                              className={`btn btn-xs rounded-lg font-black transition-all ${isRtl ? '' : 'uppercase tracking-tighter'} ${
                                isSuspended
                                  ? 'bg-success/10 text-success hover:bg-success hover:text-white border-0'
                                  : 'bg-error/5 text-error hover:bg-error hover:text-white border-0'
                              } ${isThisToggling ? 'loading' : ''}`}
                            >
                              {isSuspended ? t('dentists.activateBtn') : t('dentists.suspendBtn')}
                            </button>
                          </td>
                        </motion.tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* ── Premium Pagination Footer ── */}
            <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 border-t border-neutral-light/50 bg-base-200/20 gap-4">
              <div className={`text-[10px] font-black text-base-content/40 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                {t('dentists.showingPrefix')} <span className="text-base-content font-black">{dentists.length}</span> {t('dentists.ofPrefix')} <span className="text-base-content font-black">{totalDentists}</span> {t('dentists.totalResults')}
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={handlePrevPage}
                  disabled={page === 1 || isFetching}
                  className="btn btn-square btn-ghost btn-xs disabled:opacity-30"
                >
                  <ChevronLeft size={16} className="rtl:rotate-180" />
                </button>
                <div className="flex items-center bg-base-100 rounded-lg border border-neutral-light/50 p-0.5">
                  {[...Array(totalPages)].map((_, i) => {
                    const p = i + 1;
                    // Only show first, last, and around current page for massive sets
                    if (totalPages > 5 && p > 1 && p < totalPages && Math.abs(p - page) > 1) {
                      if (p === 2 || p === totalPages - 1) return <span key={p} className="px-1 opacity-30 text-[10px]">...</span>;
                      return null;
                    }
                    return (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`w-7 h-7 rounded-md text-[10px] font-black transition-all ${
                          page === p ? 'bg-primary text-white shadow-sm' : 'hover:bg-base-200 text-base-content/60'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={handleNextPage}
                  disabled={page === totalPages || isFetching}
                  className="btn btn-square btn-ghost btn-xs disabled:opacity-30"
                >
                  <ChevronRight size={16} className="rtl:rotate-180" />
                </button>
              </div>
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  );
}

