import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Grid3x3,
  List,
  FileText,
  Filter,
  AlertCircle,
  MessageCircle,
  Pencil,
  Building2,
  Info,
  X,
  CalendarDays,
  Phone,
  Calendar,
  Trash2,
  Clock,
  ArrowUpDown,
} from 'lucide-react';
import { usePatients, useDeletePatient } from '../hooks/usePatients';
import { useClinics } from '../hooks/useClinics';
import PageHeader from '../components/common/PageHeader';
import { calculateAge } from '../utils/dateUtils';
import PatientsListSkeleton from '../components/skeletons/PatientsListSkeleton';
import ErrorState from '../components/common/ErrorState';
import Badge from '../components/Badge';
import Card from '../components/Card';
import PatientModal from '../components/PatientModal';
import PatientDetailsModal from '../components/PatientDetailsModal';
import WhatsAppIcon from '../components/WhatsAppIcon';
import MobileFAB from '../components/MobileFAB';
import BulkImportModal from '../components/BulkImportModal';

const getStatusColor = (status) => {
  switch (status) {
    case 'Completed': return 'bg-success/10 text-success border border-success/20';
    case 'On-Hold': return 'bg-warning/10 text-warning-content border border-warning/20';
    case 'Dropped': return 'bg-secondary/10 text-secondary border border-secondary/20';
    case 'Active':
    default: return 'bg-info/10 text-info border border-info/20';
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
  const { t, i18n } = useTranslation(['patients', 'common']);
  const isRtl = i18n.language?.startsWith('ar');
  const dateLocale = isRtl ? 'ar-EG' : 'en-US';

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
  const [showAdd, setShowAdd] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [viewingPatient, setViewingPatient] = useState(null);
  const [viewMode, setViewMode] = useState('card');
  const [sortBy, setSortBy] = useState('newest');
  const [statusFilter, setStatusFilter] = useState('All Patients');
  const [clinicFilter, setClinicFilter] = useState('');
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showDateFilter, setShowDateFilter] = useState(false);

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

  // Reset to page 1 when filters change
  const hasFilters = Boolean(search || statusFilter !== 'All Patients' || clinicFilter || dateFrom || dateTo);
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, clinicFilter, dateFrom, dateTo]);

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

  const { data, isLoading, isError, error, refetch } = usePatients({ 
    page, 
    limit, 
    clinic_id: clinicFilter,
    search: search.trim(),
    status: statusFilter,
    sortBy: backendSortBy,
    dateFrom,
    dateTo
  });
  const { mutate: deletePatient, isPending: isDeleting } = useDeletePatient();
  const patients = data?.patients || [];
  const totalPages = data?.totalPages || 1;
  const totalPatients = data?.totalPatients || 0;

  const handleDeletePatient = (e, patient) => {
    e.preventDefault();
    e.stopPropagation();
    if (window.confirm(t('deleteConfirm', { name: patient.name }))) {
      deletePatient(patient._id);
    }
  };

  // Redundant client-side filtering removed. 
  // We now use serverside search and filtering for accuracy across the entire DB.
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
      />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 w-full">
        {/* Text Search */}
        <label className="input input-bordered rounded-lg flex items-center gap-2 bg-base-200 w-full border-neutral-light">
          <Search size={16} className="text-base-content/50 shrink-0" />
          <input
            placeholder={t('searchPlaceholder')}
            className="grow w-full min-w-0"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => setSearch('')} className="text-base-content/50 hover:text-base-content transition-colors shrink-0">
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
              onChange={(e) => setDateFrom(e.target.value)}
              className="input input-sm input-bordered w-full rounded-lg bg-base-100"
            />
          </div>
          <div className="flex-1 min-w-0">
            <label className="text-xs font-semibold text-base-content/60 mb-1 block">{t('filters.to')}</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              min={dateFrom || undefined}
              className="input input-sm input-bordered w-full rounded-lg bg-base-100"
            />
          </div>
          {(dateFrom || dateTo) && (
            <button
              onClick={() => { setDateFrom(''); setDateTo(''); }}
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
                onChange={(e) => setClinicFilter(e.target.value)}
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
                onChange={(e) => setSortBy(e.target.value)}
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
                onClick={() => setViewMode('table')}
                className={`btn btn-sm join-item border-none ${viewMode === 'table' ? 'bg-base-100 shadow-sm text-primary' : 'btn-ghost text-secondary hover:bg-transparent'
                  }`}
                title={t('actions.tableView')}
              >
                <List size={16} />
              </button>
              <button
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
                onClick={() => setShowImportModal(true)}
                className="btn bg-base-100 text-base-content border-neutral-light/50 hover:bg-base-200 gap-2 rounded-lg px-4 shadow-sm font-semibold flex-1 sm:flex-none"
              >
                <FileText size={18} />
                <span className="hidden sm:inline">{t('actions.import')}</span>
              </button>
              <button
                onClick={() => setShowAdd(true)}
                className="btn btn-primary text-white border-0 gap-2 rounded-lg px-6 flex-1 sm:flex-none shadow-sm font-semibold"
              >
                <Plus size={20} />
                <span>{t('actions.addPatient')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Smart Filtering Tabs - بدون تمرير أفقي، الأزرار تلف للداخل */}
      <div className="flex flex-wrap items-center gap-2 pb-2 mb-2 border-b border-neutral-light">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setStatusFilter(tab.value)}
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
            {search ? t('tryAdjustingSearch') : t('noPatientsDesc')}
          </p>
          {!search && (
            <button onClick={() => setShowAdd(true)} className="btn btn-sm rounded-lg text-white border-0 bg-primary">
              <Plus size={16} /> {t('actions.addPatient')}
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
                    <motion.tr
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
                      <td className="px-4 py-3 text-base-content/70">
                        {p.dateOfBirth || p.age != null ? `${p.dateOfBirth ? calculateAge(p.dateOfBirth) : p.age} ${t('yrs')}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-base-content/70 text-sm">
                        {p.phone || p.phone2 ? (
                          <div className="flex flex-col gap-1 items-start">
                            {p.phone && <code className="bg-base-100 px-2 py-0.5 rounded text-xs break-all text-base-content">{p.phone}</code>}
                            {p.phone2 && <code className="bg-base-100 px-2 py-0.5 rounded text-[10px] break-all text-secondary">{p.phone2}</code>}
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
                            <span className="text-xs bg-base-100 px-2 py-0.5 rounded-full text-base-content/60">
                              +{(p.medical_history || []).length - 2}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-base-content/60 text-xs whitespace-nowrap">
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
                            onClick={(e) => { e.stopPropagation(); setEditingPatient(p); }}
                            className="p-1.5 text-base-content/40 hover:text-primary hover:bg-primary/10 rounded-lg transition-all duration-200"
                            title={t('actions.editPatient')}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            onClick={(e) => handleDeletePatient(e, p)}
                            disabled={isDeleting}
                            className="p-1.5 text-base-content/40 hover:text-error hover:bg-error/10 rounded-lg transition-all duration-200"
                            title={t('actions.deletePatient')}
                          >
                            <Trash2 size={16} />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); setViewingPatient(p); }}
                            className="p-1.5 text-base-content/40 hover:text-sky-500 hover:bg-sky-500/10 rounded-lg transition-all duration-200"
                            title={t('actions.quickInfo')}
                          >
                            <Info size={16} />
                          </button>
                          <Link to={`/patients/${p._id}`} className="btn btn-xs btn-ghost rounded-lg">{t('actions.profile')}</Link>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6 w-full">
          {filtered.map((p, i) => (
            <motion.div
              key={p._id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              className="w-full"
            >
              <Card className="hover:border-primary/50 transition-all duration-300 group h-full flex flex-col p-0 overflow-hidden border-neutral-light/30">
                <div className="flex flex-1">
                  {/* Status Vertical Bar */}
                  <div className={`w-1.5 ${getStatusColor(p.status).split(' ')[0].replace('/10', '')} shrink-0 opacity-80`} />

                  <div className="flex-1 p-5 flex flex-col">
                    {/* Header Section */}
                    <div className="flex items-start justify-between mb-4 gap-4">
                      <div className="flex-1 min-w-0">
                        <Link to={`/patients/${p._id}`} className="block group-hover:text-primary transition-colors min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1.5 min-w-0">
                            <h3 className="font-bold text-lg text-base-content tracking-tight leading-tight break-words min-w-0 flex-1">{p.name}</h3>
                            <span className={`px-2 py-0.5 text-[9px] font-black rounded-md whitespace-nowrap shrink-0 ring-1 ring-inset ring-current/20 ${isRtl ? '' : 'uppercase tracking-wider'} ${getStatusColor(p.status)}`}>
                              {translateStatus(p.status)}
                            </span>
                          </div>
                        </Link>
                        <div className="flex flex-col gap-1.5 mt-2">
                          <div className="flex items-center gap-1.5 text-xs text-base-content/50 group-hover:text-base-content/70 transition-colors">
                            <Phone size={12} className="shrink-0" />
                            <span className="font-semibold">{p.phone || t('noPhone')}</span>
                            {p.phone2 && <span className="opacity-50 text-[10px]">• {p.phone2}</span>}
                          </div>
                          {p.createdAt && (
                            <div className="flex items-center gap-1.5 text-xs text-base-content/40 transition-colors">
                              <Clock size={12} className="shrink-0" />
                              <span>{t('joinedOn', { date: new Date(p.createdAt).toLocaleDateString(dateLocale, { year: 'numeric', month: 'short', day: 'numeric' }) })}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Meta Grid */}
                    <div className="grid grid-cols-2 gap-3 mb-5 p-3 rounded-xl bg-base-100/40 border border-neutral-light/20">
                      <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-success/10 shadow-[0_1px_3px_rgba(0,0,0,0.02)] border border-success/20 transition-all hover:scale-[1.02]">
                        <Calendar className="text-success mb-1" size={16} />
                        <p className={`text-[9px] text-success/70 font-black ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('details.age')}</p>
                        <p className="font-black text-[15px] sm:text-sm text-success tracking-tight mt-0.5">
                          {p.dateOfBirth || p.age != null ? `${p.dateOfBirth ? calculateAge(p.dateOfBirth) : p.age}` : '--'} <span className={`text-[9px] font-bold opacity-60 ${isRtl ? '' : 'uppercase tracking-wide'}`}>{t('yrs')}</span>
                        </p>
                      </div>

                      {p.clinic_id?.name ? (
                        <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-primary/5 dark:bg-primary/10 shadow-[0_1px_3px_rgba(0,0,0,0.02)] border border-primary/10 dark:border-primary/20 transition-all hover:scale-[1.02]">
                          <Building2 className="text-primary mb-1" size={16} />
                          <p className={`text-[9px] text-primary/70 font-black ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('details.clinic')}</p>
                          <p className="font-black text-[15px] sm:text-sm text-primary text-center truncate w-full px-1 tracking-tight mt-0.5">
                            {p.clinic_id.name}
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-base-100/60 shadow-[0_1px_3px_rgba(0,0,0,0.02)] border border-neutral-light/20 transition-all hover:scale-[1.02]">
                          <Building2 className="text-base-content/30 mb-1" size={16} />
                          <p className={`text-[9px] text-base-content/40 font-black ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('details.clinic')}</p>
                          <p className="font-black text-[15px] sm:text-sm text-base-content/40 tracking-tight mt-0.5">--</p>
                        </div>
                      )}
                    </div>

                    {/* Actions Row */}
                    <div className="flex gap-2 w-full mt-auto">
                      {p.phone && (
                        <a
                          href={getWhatsAppLink(p.phone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-10 h-10 flex items-center justify-center rounded-xl bg-base-200/50 hover:bg-[#25D366]/10 text-base-content/40 hover:text-[#25D366] border border-neutral-light/50 hover:border-[#25D366]/30 transition-all active:scale-90"
                          title={t('actions.chatOnWhatsapp')}
                        >
                          <WhatsAppIcon size={18} />
                        </a>
                      )}
                      <button
                        onClick={() => setViewingPatient(p)}
                        className="w-10 h-10 flex items-center justify-center rounded-xl bg-base-200/50 hover:bg-sky-500/10 text-base-content/40 hover:text-sky-500 border border-neutral-light/50 hover:border-sky-500/30 transition-all active:scale-90"
                        title={t('actions.quickView')}
                      >
                        <Info size={18} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setEditingPatient(p); }}
                        className="w-10 h-10 flex items-center justify-center rounded-xl bg-base-200/50 hover:bg-primary/10 text-base-content/40 hover:text-primary border border-neutral-light/50 hover:border-primary/30 transition-all active:scale-90"
                        title={t('actions.editDetails')}
                      >
                        <Pencil size={18} />
                      </button>
                      <button
                        onClick={(e) => handleDeletePatient(e, p)}
                        disabled={isDeleting}
                        className="w-10 h-10 flex items-center justify-center rounded-xl bg-base-200/50 hover:bg-error/10 text-base-content/40 hover:text-error border border-neutral-light/50 hover:border-error/30 transition-all active:scale-90"
                        title={t('actions.deletePatient')}
                      >
                        <Trash2 size={18} />
                      </button>
                      <Link
                        to={`/patients/${p._id}`}
                        className="flex-1 h-10 flex items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-focus text-white font-bold text-xs transition-all active:scale-95 px-3"
                      >
                        <FileText size={16} />
                        <span>{t('actions.profile')}</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Pagination - Only show when no filters are active */}
      {!hasFilters && totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-4 w-full">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="btn btn-sm btn-ghost rounded-lg"
          >
            <ChevronLeft size={16} className="rtl:rotate-180" />
          </button>

          <div className="flex flex-wrap gap-1 justify-center">
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .slice(Math.max(0, page - 2), Math.min(totalPages, page + 1))
              .map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`btn btn-sm rounded-lg min-w-[40px] font-medium transition-all ${p === page ? 'bg-primary text-white border-primary' : 'btn-ghost hover:bg-base-100'
                    }`}
                >
                  {p}
                </button>
              ))}
          </div>

          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="btn btn-sm btn-ghost rounded-lg"
          >
            <ChevronRight size={16} className="rtl:rotate-180" />
          </button>

          <span className="text-xs text-base-content/60 whitespace-nowrap">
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
      
      <MobileFAB 
        icon={Plus} 
        onClick={() => setShowAdd(true)} 
        label={t('actions.addPatient')} 
        colorClass="bg-primary text-white shadow-primary/20"
      />
    </div>
  );
}