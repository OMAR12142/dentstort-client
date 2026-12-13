import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Grid3x3,
  List,
  FileText,
  AlertCircle,
  AlertTriangle,
  Pencil,
  Building2,
  Info,
  X,
  CalendarDays,
  Phone,
  Trash2,
  ArrowUpDown,
  RotateCcw,
  Stethoscope,
  Wallet,
  ArrowUpRight,
} from 'lucide-react';
import { usePatients, useDeletePatient } from '../hooks/usePatients';
import { useClinics } from '../hooks/useClinics';
import { usePlan } from '../hooks/usePlan';
import { useMySubscription } from '../hooks/useSubscription';
import { PlanLockPill, QuotaMeterPill } from '../components/subscription/PlanTeaserGate';
import PageHeader from '../components/common/PageHeader';
import { calculateAge } from '../utils/dateUtils';
import PatientsListSkeleton from '../components/skeletons/PatientsListSkeleton';
import ErrorState from '../components/common/ErrorState';
import Badge from '../components/Badge';
import Card from '../components/Card';
import Modal from '../components/Modal';
import PatientModal from '../components/PatientModal';
import PatientDetailsModal from '../components/PatientDetailsModal';
import LogSessionModal from '../components/LogSessionModal';
import WhatsAppIcon from '../components/WhatsAppIcon';
import MobileFAB from '../components/MobileFAB';
import BulkImportModal from '../components/BulkImportModal';

const getStatusColor = (status) => {
  switch (status) {
    case 'Completed':
      return 'bg-success/12 text-success border border-success/25';
    case 'On-Hold':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25';
    case 'Dropped':
      return 'bg-base-content/10 text-base-content/70 border border-base-content/20';
    case 'Active':
    default:
      return 'bg-primary/12 text-primary border border-primary/25';
  }
};

const STATUS_TABS = [
  { value: 'All Patients', labelKey: 'status.allPatients' },
  { value: 'Active', labelKey: 'status.active' },
  { value: 'On-Hold', labelKey: 'status.onHold' },
  { value: 'Completed', labelKey: 'status.completed' },
  { value: 'Dropped', labelKey: 'status.dropped' },
];

export default function PatientsPage() {
  const { t, i18n } = useTranslation(['patients', 'common', 'subscription']);
  const isRtl = i18n.language?.startsWith('ar');
  const dateLocale = isRtl ? 'ar-EG' : 'en-US';
  const { can, getLimit, openUpgradeModal } = usePlan();
  const canBulkImport = can('allowBulkImport');
  const maxPatients = getLimit('maxPatients');

  const translateStatus = (status) => {
    switch (status) {
      case 'Completed': return t('status.completed');
      case 'On-Hold': return t('status.onHold');
      case 'Dropped': return t('status.dropped');
      case 'Active':
      default: return t('status.active');
    }
  };

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [viewingPatient, setViewingPatient] = useState(null);
  const [loggingSessionPatient, setLoggingSessionPatient] = useState(null);
  const [confirmDeletePatient, setConfirmDeletePatient] = useState(null);
  const [viewMode, setViewMode] = useState('card');
  const [sortBy, setSortBy] = useState('newest');
  const [statusFilter, setStatusFilter] = useState('All Patients');
  const [clinicFilter, setClinicFilter] = useState('');
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data: subData } = useMySubscription(Boolean(maxPatients !== null));
  const { data: clinicsData } = useClinics();
  const clinics = Array.isArray(clinicsData) ? clinicsData : clinicsData?.clinics || [];

  const getWhatsAppLink = (phone) => {
    if (!phone) return null;
    let cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.startsWith('01')) {
      cleanPhone = '2' + cleanPhone;
    }
    return `https://api.whatsapp.com/send/?phone=${cleanPhone}`;
  };

  const hasFilters = Boolean(
    debouncedSearch || statusFilter !== 'All Patients' || clinicFilter || dateFrom || dateTo
  );

  // Debounce search input cleanly (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile && viewMode === 'table') {
        setViewMode('card');
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [viewMode]);

  const limit = viewMode === 'card' ? (isMobile ? 8 : 12) : 10;
  
  // Sort mapping for backend
  const backendSortBy = useMemo(() => {
    if (sortBy === 'newest') return '';
    if (sortBy === 'name') return 'name';
    if (sortBy === 'age') return 'age_low';
    return '';
  }, [sortBy]);

  const { data, isLoading, isFetching, isError, error, refetch } = usePatients({ 
    page, 
    limit, 
    clinic_id: clinicFilter,
    search: debouncedSearch,
    status: statusFilter,
    sortBy: backendSortBy,
    dateFrom,
    dateTo
  });
  const { mutate: deletePatient, isPending: isDeleting } = useDeletePatient();
  const patients = data?.patients || [];
  const totalPages = Math.max(1, data?.totalPages || 1);
  const totalPatients = data?.totalPatients || 0;
  const activePatientCount =
    subData?.usage?.activePatients ?? (!hasFilters ? totalPatients : 0);

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('All Patients');
    setClinicFilter('');
    setDateFrom('');
    setDateTo('');
    setSortBy('newest');
    setPage(1);
  };

  const handleOpenAddPatient = () => {
    if (maxPatients !== null && activePatientCount >= maxPatients) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'maxPatients',
        quotaInfo: { current: activePatientCount, limit: maxPatients },
      });
      return;
    }
    setShowAdd(true);
  };

  const handleRequestDelete = (e, patient) => {
    e.preventDefault();
    e.stopPropagation();
    setConfirmDeletePatient(patient);
  };

  const handleConfirmDelete = () => {
    if (!confirmDeletePatient?._id) return;
    const isLastOnPage = patients.length === 1 && page > 1;
    deletePatient(confirmDeletePatient._id, {
      onSuccess: () => {
        setConfirmDeletePatient(null);
        if (isLastOnPage) {
          setPage((prev) => Math.max(1, prev - 1));
        }
      },
    });
  };

  const filtered = patients;

  const stats = useMemo(() => ({
    total: totalPatients,
  }), [totalPatients]);

  if (isLoading) return <PatientsListSkeleton />;
  if (isError) return <ErrorState error={error} refetch={refetch} />;

  return (
    <div className="flex flex-col gap-6 w-full overflow-x-hidden pb-4">
      {/* Header */}
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        badgeText={t('totalPatientsBadge', { count: stats.total })}
        actionComponent={
          maxPatients !== null ? (
            <QuotaMeterPill
              label={t('subscription:gates.quotaPatients', {
                current: activePatientCount,
                limit: maxPatients,
              })}
              current={activePatientCount}
              limit={maxPatients}
              featureKey="maxPatients"
              requiredPlan="pro"
            />
          ) : null
        }
      />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 w-full">
        {/* Text Search */}
        <label className="input input-bordered rounded-xl flex items-center gap-2 bg-base-200 w-full border-neutral-light focus-within:border-primary transition-colors">
          <Search size={16} className="text-base-content/50 shrink-0" />
          <input
            placeholder={t('searchPlaceholder')}
            className="grow w-full min-w-0"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          {isFetching && !isLoading && (
            <span className="loading loading-spinner loading-xs text-primary shrink-0" />
          )}
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setDebouncedSearch('');
                setPage(1);
              }}
              className="text-base-content/50 hover:text-base-content transition-colors shrink-0"
            >
              <X size={16} />
            </button>
          )}
        </label>

        {/* Date Filter — always visible */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 p-4 bg-base-200 rounded-xl border border-neutral-light">
          <div className="flex items-center gap-1.5 text-base-content/60 shrink-0 self-center sm:self-end sm:pb-2">
            <CalendarDays size={16} />
            <span className="text-xs font-semibold">{t('filters.date')}</span>
          </div>
          <div className="flex-1 min-w-0">
            <label className="text-xs font-semibold text-base-content/60 mb-1 block">{t('filters.from')}</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="input input-sm input-bordered w-full rounded-lg bg-base-100"
            />
          </div>
          <div className="flex-1 min-w-0">
            <label className="text-xs font-semibold text-base-content/60 mb-1 block">{t('filters.to')}</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              min={dateFrom || undefined}
              className="input input-sm input-bordered w-full rounded-lg bg-base-100"
            />
          </div>
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
                setPage(1);
              }}
              className="btn btn-sm btn-ghost text-error rounded-lg gap-1 shrink-0"
            >
              <X size={14} />
              {t('common:actions.clear')}
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-stretch gap-3 w-full">
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            {/* Clinic filter dropdown */}
            <div className="relative flex items-center w-full sm:w-auto min-w-[160px]">
              <div className={`absolute inset-y-0 start-0 ps-3 flex items-center pointer-events-none transition-colors ${clinicFilter ? 'text-primary' : 'text-base-content/40'}`}>
                <Building2 size={16} />
              </div>
              <select
                value={clinicFilter}
                onChange={(e) => {
                  setClinicFilter(e.target.value);
                  setPage(1);
                }}
                className={`select select-sm h-10 select-bordered rounded-xl bg-base-100/50 hover:bg-base-200/50 border-neutral-light/50 ps-10 pe-8 w-full font-semibold focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all shadow-sm appearance-none cursor-pointer ${clinicFilter ? 'border-primary text-primary bg-primary/5' : 'text-base-content/70'
                  }`}
              >
                <option value="">{t('filters.allClinics')}</option>
                {clinics.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Sort filter */}
            <div className="relative flex items-center w-full sm:w-auto min-w-[190px]">
              <div className="absolute inset-y-0 start-0 ps-3 flex items-center pointer-events-none text-base-content/40">
                <ArrowUpDown size={16} />
              </div>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="select select-sm h-10 select-bordered rounded-xl bg-base-100/50 hover:bg-base-200/50 border-neutral-light/50 ps-10 pe-8 w-full font-semibold focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all shadow-sm appearance-none cursor-pointer text-base-content/70"
              >
                <option value="newest">{t('sort.newest')}</option>
                <option value="name">{t('sort.name')}</option>
                <option value="age">{t('sort.age')}</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            <div className="join bg-base-200/50 p-1 rounded-lg border border-neutral-light hidden md:flex">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`btn btn-sm join-item border-none ${viewMode === 'table' ? 'bg-base-100 shadow-sm text-primary' : 'btn-ghost text-secondary hover:bg-transparent'
                  }`}
                title={t('actions.tableView')}
              >
                <List size={16} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('card')}
                className={`btn btn-sm join-item border-none ${viewMode === 'card' ? 'bg-base-100 shadow-sm text-primary' : 'btn-ghost text-secondary hover:bg-transparent'
                  }`}
                title={t('actions.cardView')}
              >
                <Grid3x3 size={16} />
              </button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  if (!canBulkImport) {
                    openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowBulkImport' });
                    return;
                  }
                  setShowImportModal(true);
                }}
                className="btn bg-base-100 text-base-content border-neutral-light/50 hover:bg-base-200 gap-2 rounded-lg px-4 shadow-sm font-semibold flex-1 sm:flex-none"
              >
                <FileText size={18} />
                <span className="hidden sm:inline">{t('actions.import')}</span>
                {!canBulkImport && <PlanLockPill requiredPlan="pro" />}
              </button>
              <button
                type="button"
                onClick={handleOpenAddPatient}
                className="btn btn-primary text-white border-0 gap-2 rounded-lg px-6 flex-1 sm:flex-none shadow-sm font-semibold"
              >
                <Plus size={20} />
                <span>{t('actions.addPatient')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Smart Filtering Tabs */}
      <div className="flex flex-wrap items-center gap-2 pb-2 mb-2 border-b border-neutral-light">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => {
              setStatusFilter(tab.value);
              setPage(1);
            }}
            className={`px-4 py-2 text-sm whitespace-nowrap border-b-2 transition-all ${statusFilter === tab.value
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-secondary hover:bg-base-200'
              }`}
          >
            {t(tab.labelKey)}
          </button>
        ))}
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <Card className="text-center py-12 w-full">
          <AlertCircle size={48} className="mx-auto mb-4 text-base-content/30" />
          <p className="text-lg font-medium text-base-content mb-2">{t('noPatients')}</p>
          <p className="text-sm text-base-content/60 mb-6">
            {hasFilters ? t('tryAdjustingSearch') : t('noPatientsDesc')}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn btn-sm btn-outline border-neutral-light rounded-lg gap-1.5"
            >
              <RotateCcw size={15} />
              <span>{t('actions.resetFilters')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenAddPatient}
              className="btn btn-sm rounded-lg text-white border-0 bg-primary gap-1.5"
            >
              <Plus size={16} />
              <span>{t('actions.addPatient')}</span>
            </button>
          )}
        </Card>
      ) : viewMode === 'table' ? (
        <div className="w-full overflow-x-auto pb-4">
          <div className="min-w-[640px]">
            <Card className="!p-0">
              <table className="table w-full table-sm">
                <thead>
                  <tr className={`text-xs text-base-content/70 ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                    <th className="font-semibold px-4 py-3">{t('table.patientName')}</th>
                    <th className="font-semibold px-4 py-3">{t('table.age')}</th>
                    <th className="font-semibold px-4 py-3">{t('table.phone')}</th>
                    <th className="font-semibold px-4 py-3">{t('fields.medicalHistory')}</th>
                    <th className="font-semibold px-4 py-3">{t('table.addedOn')}</th>
                    <th className="font-semibold text-center px-4 py-3 w-20">{t('table.action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p, i) => (
                    <Motion.tr
                      key={p._id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className="hover:bg-base-100 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link to={`/patients/${p._id}`} className="font-semibold text-base-content hover:text-primary transition-colors break-words line-clamp-2 max-w-[150px] sm:max-w-none">
                            {p.name}
                          </Link>
                          <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full whitespace-nowrap shrink-0 ${getStatusColor(p.status)}`}>
                            {translateStatus(p.status)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-base-content/70 tabular-nums">
                        {p.dateOfBirth || p.age != null ? `${p.dateOfBirth ? calculateAge(p.dateOfBirth) : p.age} ${t('yrs')}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-base-content/70 text-sm">
                        {p.phone || p.phone2 ? (
                          <div className="flex flex-col gap-1 items-start" dir="ltr">
                            {p.phone && <code className="bg-base-100 px-2 py-0.5 rounded text-xs tabular-nums break-all text-base-content">{p.phone}</code>}
                            {p.phone2 && <code className="bg-base-100 px-2 py-0.5 rounded text-[10px] tabular-nums break-all text-secondary">{p.phone2}</code>}
                          </div>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(p.medical_history || []).length > 0 ? (
                            (p.medical_history || []).slice(0, 2).map((h) => <Badge key={h} label={h} size="sm" />)
                          ) : (
                            <span className="text-xs text-base-content/50">{t('table.noHistory')}</span>
                          )}
                          {(p.medical_history || []).length > 2 && (
                            <span className="text-xs bg-base-100 px-2 py-0.5 rounded-full text-base-content/60 tabular-nums">
                              +{(p.medical_history || []).length - 2}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-base-content/60 text-xs whitespace-nowrap tabular-nums">
                        {p.createdAt ? new Date(p.createdAt).toLocaleDateString(dateLocale, { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {p.phone && (
                            <a
                              href={getWhatsAppLink(p.phone)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-base-content/40 hover:text-[#25D366] hover:bg-[#25D366]/10 rounded-lg transition-all duration-200"
                              title={t('actions.chatOnWhatsapp')}
                            >
                              <WhatsAppIcon size={18} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setEditingPatient(p); }}
                            className="p-1.5 text-base-content/40 hover:text-primary hover:bg-primary/10 rounded-lg transition-all duration-200"
                            title={t('actions.editPatient')}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleRequestDelete(e, p)}
                            disabled={isDeleting}
                            className="p-1.5 text-base-content/40 hover:text-error hover:bg-error/10 rounded-lg transition-all duration-200"
                            title={t('actions.deletePatient')}
                          >
                            <Trash2 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setViewingPatient(p); }}
                            className="p-1.5 text-base-content/40 hover:text-sky-500 hover:bg-sky-500/10 rounded-lg transition-all duration-200"
                            title={t('actions.quickInfo')}
                          >
                            <Info size={16} />
                          </button>
                          <Link to={`/patients/${p._id}`} className="btn btn-xs btn-ghost rounded-lg">{t('actions.profile')}</Link>
                        </div>
                      </td>
                    </Motion.tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </div>
      ) : (
        <Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-5 w-full">
          {filtered.map((p, i) => {
            const ageVal = p.dateOfBirth ? calculateAge(p.dateOfBirth) : p.age;
            const sessionsCount = p.sessionsCount ?? 0;
            const totalCost = p.totalCost ?? 0;
            const remainingBalance = p.remainingBalance ?? 0;
            const monogram = p.name?.trim()?.[0]?.toUpperCase() || '?';

            return (
              <Motion.div
                key={p._id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.25) }}
                className="w-full"
              >
                <div className="bg-base-200 border border-neutral-light hover:border-primary/40 rounded-2xl p-4 sm:p-5 flex flex-col gap-4 h-full transition-all duration-200 shadow-sm hover:shadow-md">
                  {/* 1. Header Strip */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <Link
                        to={`/patients/${p._id}`}
                        className="w-10 h-10 rounded-xl bg-primary/12 text-primary border border-primary/20 font-bold text-base flex items-center justify-center shrink-0 hover:bg-primary/20 transition-colors"
                      >
                        {monogram}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/patients/${p._id}`}
                          className="font-bold text-base text-base-content hover:text-primary transition-colors leading-snug break-words line-clamp-2 block"
                        >
                          {p.name}
                        </Link>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold rounded-full whitespace-nowrap ${getStatusColor(p.status)}`}
                          >
                            {translateStatus(p.status)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Compact Quick Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewingPatient(p)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-base-content/50 hover:text-sky-500 hover:bg-sky-500/10 transition-colors"
                        title={t('actions.quickView')}
                      >
                        <Info size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingPatient(p);
                        }}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-base-content/50 hover:text-primary hover:bg-primary/10 transition-colors"
                        title={t('actions.editDetails')}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleRequestDelete(e, p)}
                        disabled={isDeleting}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-base-content/50 hover:text-error hover:bg-error/10 transition-colors"
                        title={t('actions.deletePatient')}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* 2. Compact Metadata Row */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-base-content/70">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Phone size={12} className="text-primary/70 shrink-0" />
                      {p.phone ? (
                        <span dir="ltr" className="font-semibold tabular-nums text-base-content/85">
                          {p.phone}
                        </span>
                      ) : (
                        <span className="text-base-content/45">{t('noPhone')}</span>
                      )}
                    </span>
                    <span className="text-base-content/25">•</span>
                    <span className="inline-flex items-center gap-1 min-w-0 max-w-[160px]">
                      <Building2 size={12} className="text-base-content/45 shrink-0" />
                      <span className="truncate font-medium">
                        {p.clinic_id?.name || t('unknownClinic')}
                      </span>
                    </span>
                    {ageVal != null && (
                      <>
                        <span className="text-base-content/25">•</span>
                        <span className="tabular-nums font-medium">
                          {ageVal} {t('yrs')}
                        </span>
                      </>
                    )}
                  </div>

                  {/* 3. Clinical & Financial Summary Strip */}
                  <div className="bg-base-100 border border-neutral-light rounded-xl px-3.5 py-2.5 grid grid-cols-2 gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Stethoscope size={15} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-base-content/55 truncate">
                          {t('card.sessions')}
                        </p>
                        <p className="text-sm font-bold text-base-content tabular-nums">
                          {sessionsCount.toLocaleString(dateLocale)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 min-w-0 border-s border-neutral-light ps-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          remainingBalance > 0
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-success/12 text-success'
                        }`}
                      >
                        <Wallet size={15} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-base-content/55 truncate">
                          {t('card.balance')}
                        </p>
                        {remainingBalance > 0 ? (
                          <p className="text-xs sm:text-sm font-bold text-amber-600 dark:text-amber-400 tabular-nums truncate">
                            {remainingBalance.toLocaleString(dateLocale)} {t('common:currency')}
                          </p>
                        ) : totalCost > 0 ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-success/12 text-success">
                            {t('card.paid')}
                          </span>
                        ) : (
                          <p className="text-xs font-semibold text-base-content/45 tabular-nums">
                            0 {t('common:currency')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 4. Clean Action Footer */}
                  <div className="flex items-center gap-2 w-full mt-auto pt-0.5">
                    {p.phone && (
                      <a
                        href={getWhatsAppLink(p.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 w-9 shrink-0 flex items-center justify-center rounded-xl bg-base-100 hover:bg-[#25D366]/10 text-base-content/55 hover:text-[#25D366] border border-neutral-light hover:border-[#25D366]/30 transition-colors"
                        title={t('actions.chatOnWhatsapp')}
                      >
                        <WhatsAppIcon size={17} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setLoggingSessionPatient(p)}
                      className="h-9 px-3 flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-base-100 hover:bg-primary/10 text-primary border border-primary/25 font-bold text-xs transition-colors whitespace-nowrap"
                    >
                      <Plus size={14} />
                      <span>{t('actions.addSessionShort')}</span>
                    </button>
                    <Link
                      to={`/patients/${p._id}`}
                      className="h-9 px-3 flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs transition-colors whitespace-nowrap"
                    >
                      <span>{t('actions.viewProfile')}</span>
                      <ArrowUpRight size={14} className="shrink-0 rtl:-scale-x-100" />
                    </Link>
                  </div>
                </div>
              </Motion.div>
            );
          })}
        </Motion.div>
      )}

      {/* Pagination — works for both unfiltered & filtered results */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-4 w-full">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="btn btn-sm btn-ghost rounded-lg"
          >
            <ChevronLeft size={16} className="rtl:rotate-180" />
          </button>

          <div className="flex flex-wrap gap-1 justify-center tabular-nums">
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .slice(
                Math.max(0, Math.min(page - 3, totalPages - 5)),
                Math.min(totalPages, Math.max(5, page + 2))
              )
              .map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`btn btn-sm rounded-lg min-w-[40px] font-medium transition-all ${p === page ? 'bg-primary text-white border-primary' : 'btn-ghost hover:bg-base-100'
                    }`}
                >
                  {p}
                </button>
              ))}
          </div>

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="btn btn-sm btn-ghost rounded-lg"
          >
            <ChevronRight size={16} className="rtl:rotate-180" />
          </button>

          <span className="text-xs text-base-content/60 whitespace-nowrap tabular-nums">
            {t('pageOf', { page, total: totalPages })}
          </span>
        </div>
      )}

      {/* Add Patient */}
      <PatientModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        patientToEdit={null}
      />
      {/* Bulk Import Modal */}
      <BulkImportModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
      />
      {/* Edit Patient */}
      <PatientModal
        open={!!editingPatient}
        onClose={() => setEditingPatient(null)}
        patientToEdit={editingPatient}
      />
      {/* Quick Info Modal */}
      <PatientDetailsModal
        open={!!viewingPatient}
        onClose={() => setViewingPatient(null)}
        patient={viewingPatient}
      />
      {/* Quick Log Session Modal */}
      <LogSessionModal
        open={Boolean(loggingSessionPatient)}
        onClose={() => setLoggingSessionPatient(null)}
        initialPatientId={loggingSessionPatient?._id}
        initialClinicId={
          loggingSessionPatient?.clinic_id?._id || loggingSessionPatient?.clinic_id || ''
        }
      />
      {/* Delete Confirmation Modal (Replaces window.confirm) */}
      <Modal
        open={Boolean(confirmDeletePatient)}
        onClose={() => setConfirmDeletePatient(null)}
        title={t('deleteModalTitle')}
        size="sm"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-error/10 border border-error/20">
            <AlertTriangle size={20} className="text-error shrink-0 mt-0.5" />
            <p className="text-sm text-base-content/85 leading-relaxed">
              {t('deleteConfirm', { name: confirmDeletePatient?.name || '' })}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setConfirmDeletePatient(null)}
              disabled={isDeleting}
              className="btn btn-ghost border border-neutral-light rounded-xl flex-1"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="btn btn-error text-white border-0 rounded-xl flex-1"
            >
              {isDeleting ? (
                <span className="loading loading-spinner loading-sm" />
              ) : (
                t('actions.delete')
              )}
            </button>
          </div>
        </div>
      </Modal>

      <MobileFAB
        icon={Plus}
        onClick={handleOpenAddPatient}
        label={t('actions.addPatient')}
        colorClass="bg-primary text-white shadow-primary/20"
      />
    </div>
  );
}