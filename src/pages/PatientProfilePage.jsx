import { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  CalendarDays,
  CalendarPlus,
  Building2,
  AlertTriangle,
  Clock,
  Plus,
  Pencil,
  Trash2,
  MapPin,
  Briefcase,
  Pill,
  ListChecks,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Phone,
  CreditCard,
  Wallet,
  Receipt,
  Activity,
  ShieldCheck,
  StickyNote,
  Send,
  Percent,
  Sparkles,
  CheckCircle2,
  Stethoscope,
} from 'lucide-react';
import { usePatient, useUpdatePatient, useDeletePatient } from '../hooks/usePatients';
import { useSessions, useDeleteSession } from '../hooks/useSessions';
import { usePatientAppointments, useCreateAppointment } from '../hooks/useAppointments';
import { usePlan } from '../hooks/usePlan';
import { useMySubscription } from '../hooks/useSubscription';
import { QuotaMeterPill } from '../components/subscription/PlanTeaserGate';
import ProfileSkeleton from '../components/skeletons/ProfileSkeleton';
import ErrorState from '../components/common/ErrorState';
import Modal from '../components/Modal';
import Badge from '../components/Badge';
import Card from '../components/Card';
import PatientModal from '../components/PatientModal';
import LogSessionModal from '../components/LogSessionModal';
import AppointmentModal from '../components/AppointmentModal';
import ImageLightboxModal from '../components/ImageLightboxModal';
import WhatsAppIcon from '../components/WhatsAppIcon';
import { calculateAge, toLocalDateString, parseLocalDate } from '../utils/dateUtils';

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

const getApptStatusColor = (status) => {
  switch (status) {
    case 'confirmed':
      return 'bg-success/12 text-success border border-success/25';
    case 'completed':
      return 'bg-primary/12 text-primary border border-primary/25';
    case 'scheduled':
    default:
      return 'bg-info/12 text-info border border-info/25';
  }
};

const getWhatsAppLink = (phone) => {
  if (!phone) return null;
  let cleanPhone = phone.replace(/\D/g, '');
  if (!cleanPhone) return null;
  if (cleanPhone.startsWith('01')) {
    cleanPhone = '2' + cleanPhone;
  }
  return `https://api.whatsapp.com/send/?phone=${cleanPhone}`;
};

// ── Helper Components ─────────────────────────
const ExpandableText = ({ text, limit = 200 }) => {
  const { t } = useTranslation('patients');
  const [isExpanded, setIsExpanded] = useState(false);
  const shouldShowButton = text.length > limit;

  if (!shouldShowButton) {
    return (
      <p className="text-sm text-base-content/75 leading-relaxed [overflow-wrap:anywhere] break-words whitespace-pre-wrap">
        {text}
      </p>
    );
  }

  return (
    <div className="space-y-1 min-w-0 w-full overflow-hidden">
      <p
        className={`text-sm text-base-content/75 leading-relaxed [overflow-wrap:anywhere] break-words whitespace-pre-wrap ${
          !isExpanded ? 'line-clamp-3' : ''
        }`}
      >
        {text}
      </p>
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="text-xs font-bold text-primary hover:underline transition-all"
      >
        {isExpanded ? t('actions.showLess') : t('actions.readFullDetails')}
      </button>
    </div>
  );
};

const InfoBlock = ({
  icon: IconComp,
  label,
  value,
  colorClass = 'text-primary',
  isRtl = false,
  dir,
  tabularNums = false,
}) => {
  if (!value) return null;
  const IconElement = IconComp;
  return (
    <div className="flex items-center gap-3 bg-base-100/60 p-3 rounded-xl border border-neutral-light/40 min-w-0">
      <div className={`w-8 h-8 rounded-lg ${colorClass} bg-current/10 flex items-center justify-center shrink-0`}>
        <IconElement size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-[10px] font-bold text-base-content/50 ${isRtl ? '' : 'uppercase tracking-wider'}`}>
          {label}
        </p>
        <p
          dir={dir}
          className={`text-sm font-semibold text-base-content [overflow-wrap:anywhere] break-words leading-tight ${
            tabularNums ? 'tabular-nums' : ''
          } ${dir === 'ltr' && isRtl ? 'text-end' : ''}`}
        >
          {value}
        </p>
      </div>
    </div>
  );
};

export default function PatientProfilePage() {
  const { t, i18n } = useTranslation(['patients', 'sessions', 'appointments', 'common']);
  const isRtl = i18n.language?.startsWith('ar');
  const dateLocale = isRtl ? 'ar-EG' : 'en-US';

  const translateStatus = (status) => {
    switch (status) {
      case 'Completed':
        return t('status.completed');
      case 'On-Hold':
        return t('status.onHold');
      case 'Dropped':
        return t('status.dropped');
      case 'Active':
      default:
        return t('status.active');
    }
  };

  const { id } = useParams();
  const navigate = useNavigate();
  const { getLimit, openUpgradeModal } = usePlan();
  const maxSessions = getLimit('maxSessions');
  const maxActiveAppointments = getLimit('maxActiveAppointments');
  const { data: subData } = useMySubscription(
    Boolean(maxSessions !== null || maxActiveAppointments !== null)
  );
  const totalSessionsUsed = subData?.usage?.totalSessions ?? 0;
  const activeAppointmentsCount = subData?.usage?.activeAppointments ?? 0;

  const { data: patient, isLoading: loadP, isError: isErrorP, error: errorP, refetch: refetchP } = usePatient(id);
  const { mutate: updatePatient, isPending: isUpdating } = useUpdatePatient();
  const { mutate: deletePatient, isPending: isDeletingPatient } = useDeletePatient();
  const { data: patientAppointments = [], isLoading: loadApts } = usePatientAppointments(id);
  const createAppointmentMutation = useCreateAppointment();

  const [activeSectionTab, setActiveSectionTab] = useState('sessions'); // 'sessions' | 'overview'
  const [showEditPatient, setShowEditPatient] = useState(false);
  const [showLogSession, setShowLogSession] = useState(false);
  const [sessionToEdit, setSessionToEdit] = useState(null);
  const [sessionPrefill, setSessionPrefill] = useState(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [aptConflictError, setAptConflictError] = useState('');
  const [lightbox, setLightbox] = useState({ isOpen: false, images: [], index: 0 });
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [noteInput, setNoteInput] = useState('');
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const limit = 10;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage]);

  const { data: sessionsData, isLoading: loadS, isError: isErrorS, error: errorS, refetch: refetchS } = useSessions(
    id,
    currentPage,
    limit
  );
  const { mutate: deleteSession, isPending: isDeleting } = useDeleteSession();

  const sessions = useMemo(() => sessionsData?.sessions || [], [sessionsData?.sessions]);
  const totalPages = sessionsData?.pages || 1;
  const totalPatientSessions = sessionsData?.total ?? sessions.length;

  const financialSummary = useMemo(() => {
    const stats = sessionsData?.financialSummary || { total_cost: 0, total_paid: 0, total_cut: 0 };
    return {
      ...stats,
      remaining_balance: Math.max(0, (stats.total_cost || 0) - (stats.total_paid || 0)),
    };
  }, [sessionsData?.financialSummary]);

  const handleOpenLogSession = (prefill = null) => {
    if (maxSessions !== null && subData?.usage && totalSessionsUsed >= maxSessions) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'maxSessions',
        quotaInfo: { current: totalSessionsUsed, limit: maxSessions },
      });
      return;
    }
    setSessionToEdit(null);
    setSessionPrefill(prefill);
    setShowLogSession(true);
  };

  const handleOpenScheduleAppointment = () => {
    if (
      maxActiveAppointments !== null &&
      subData?.usage &&
      activeAppointmentsCount >= maxActiveAppointments
    ) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'maxActiveAppointments',
        quotaInfo: { current: activeAppointmentsCount, limit: maxActiveAppointments },
      });
      return;
    }
    setAptConflictError('');
    setShowScheduleModal(true);
  };

  const handleCreateAppointment = (data) => {
    setAptConflictError('');
    createAppointmentMutation.mutate(data, {
      onSuccess: () => {
        toast.success(t('appointments:toast.created'));
        setAptConflictError('');
        setShowScheduleModal(false);
      },
      onError: (err) => {
        const msg = err?.response?.data?.message || t('appointments:toast.bookError');
        if (err?.response?.status === 409) {
          setAptConflictError(msg);
        } else if (err?.response?.status !== 403) {
          toast.error(msg);
        }
      },
    });
  };

  const handleEditSession = (session) => {
    setSessionPrefill(null);
    setSessionToEdit(session);
    setShowLogSession(true);
  };

  const handleDeleteSessionClick = (sessionId) => {
    setConfirmDialog({
      type: 'session',
      targetId: sessionId,
      message: t('deleteSessionConfirm'),
    });
  };

  const handleCloseSessionModal = () => {
    setShowLogSession(false);
    setSessionToEdit(null);
    setSessionPrefill(null);
  };

  const handleStatusUpdate = (newStatus) => {
    updatePatient(
      { id: patient._id, data: { status: newStatus } },
      {
        onSuccess: () => {
          toast.success(
            newStatus === 'Completed'
              ? t('messages.patientCompleted')
              : t('messages.statusUpdated', { status: translateStatus(newStatus) })
          );
        },
        onError: (err) => {
          toast.error(err?.response?.data?.message || err?.message || t('toast.updateError'));
        },
      }
    );
  };

  const handleDeletePatientClick = () => {
    setConfirmDialog({
      type: 'patient',
      targetId: patient._id,
      message: t('deletePatientPermanentConfirm'),
    });
  };

  const handleAddNote = () => {
    if (!noteInput.trim()) return;
    const newNote = { text: noteInput.trim(), createdAt: new Date() };
    const updatedNotes = [newNote, ...(patient.notes || [])];

    updatePatient(
      { id: patient._id, data: { notes: updatedNotes } },
      {
        onSuccess: () => {
          setNoteInput('');
          toast.success(t('toast.noteAdded'));
        },
        onError: (err) => {
          toast.error(err?.response?.data?.message || err?.message || t('toast.updateError'));
        },
      }
    );
  };

  const handleDeleteNote = (noteId) => {
    setConfirmDialog({
      type: 'note',
      targetId: noteId,
      message: t('deleteNoteConfirm'),
    });
  };

  const handleConfirmAction = () => {
    if (!confirmDialog) return;
    if (confirmDialog.type === 'session') {
      deleteSession(confirmDialog.targetId, {
        onSuccess: () => setConfirmDialog(null),
      });
    } else if (confirmDialog.type === 'patient') {
      deletePatient(confirmDialog.targetId, {
        onSuccess: () => {
          setConfirmDialog(null);
          navigate('/patients');
        },
      });
    } else if (confirmDialog.type === 'note') {
      const updatedNotes = (patient.notes || []).filter((n) => n._id !== confirmDialog.targetId);
      updatePatient(
        { id: patient._id, data: { notes: updatedNotes } },
        {
          onSuccess: () => {
            setConfirmDialog(null);
            toast.success(t('toast.noteDeleted'));
          },
          onError: (err) => {
            toast.error(err?.response?.data?.message || err?.message || t('toast.updateError'));
          },
        }
      );
    }
  };

  const handleStartEdit = (note) => {
    setEditingNoteId(note._id);
    setEditingText(note.text);
  };

  const handleCancelEdit = () => {
    setEditingNoteId(null);
    setEditingText('');
  };

  const handleUpdateNote = (noteId) => {
    if (!editingText.trim()) return;
    const updatedNotes = (patient.notes || []).map((n) =>
      n._id === noteId ? { ...n, text: editingText.trim() } : n
    );

    updatePatient(
      { id: patient._id, data: { notes: updatedNotes } },
      {
        onSuccess: () => {
          setEditingNoteId(null);
          setEditingText('');
        },
      }
    );
  };

  const handlePublishToPortfolio = (session) => {
    const categories = Array.isArray(session.treatment_category)
      ? session.treatment_category
      : session.treatment_category
        ? [session.treatment_category]
        : [];
    navigate('/portfolio/manage', {
      state: {
        prefillCase: {
          images: session.media_urls || [],
          treatmentTypes: categories,
          description: session.treatment_details || '',
        },
      },
    });
  };

  if (loadP || loadS) return <ProfileSkeleton />;

  if (isErrorP || isErrorS) {
    const error = errorP || errorS;
    const refetch = () => {
      refetchP();
      refetchS();
    };
    return <ErrorState error={error} refetch={refetch} />;
  }

  if (!patient) {
    return <div className="text-center py-20 text-base-content/70">{t('patientNotFound')}</div>;
  }

  const warnings = (patient.medical_history || []).filter((h) =>
    /allergy|diabetic|heart|hypertension/i.test(h)
  );
  const whatsappUrl = getWhatsAppLink(patient.phone);
  const effectiveCommission =
    patient.commission_percentage ?? patient.clinic_id?.default_commission_percentage ?? null;
  const patientAge = patient.dateOfBirth ? calculateAge(patient.dateOfBirth) : patient.age;
  const monogram = patient.name?.trim()?.[0]?.toUpperCase() || '?';

  return (
    <div className="space-y-5 max-w-full overflow-x-hidden px-0.5 pb-6">
      {/* Top Navigation & Quota Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/patients')}
          className="flex items-center gap-1.5 text-sm font-medium text-base-content/70 hover:text-primary transition-colors cursor-pointer"
          title={t('actions.backToPatients')}
        >
          <ArrowLeft size={18} className="rtl:rotate-180" />
          <span>{t('actions.backToPatients')}</span>
        </button>

        {maxSessions !== null && (
          <QuotaMeterPill
            label={t('sessions:gates.sessionsQuota', {
              current: totalSessionsUsed,
              limit: maxSessions,
            })}
            current={totalSessionsUsed}
            limit={maxSessions}
            featureKey="maxSessions"
            requiredPlan="pro"
          />
        )}
      </div>

      {/* Pinned Patient Hero Card */}
      <Card className="border border-neutral-light p-4 sm:p-6">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-5">
            {/* Identity Block */}
            <div className="flex items-start gap-3.5 sm:gap-4 min-w-0 flex-1">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-primary/12 text-primary border border-primary/20 font-black text-xl flex items-center justify-center shrink-0">
                {monogram}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5 mb-2">
                  <h1 className="text-2xl sm:text-3xl font-black text-base-content tracking-tight [overflow-wrap:anywhere] break-words leading-tight">
                    {patient.name}
                  </h1>
                  <span
                    className={`px-2.5 py-1 text-[10px] font-bold rounded-full whitespace-nowrap shrink-0 ${getStatusColor(
                      patient.status
                    )}`}
                  >
                    {translateStatus(patient.status)}
                  </span>
                </div>

                {/* Compact Metadata Badges */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-base-content/70">
                  {patient.clinic_id?.name && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-primary bg-primary/10 border border-primary/20 py-1 px-2.5 rounded-lg">
                      <Building2 size={12} className="shrink-0" />
                      <span>{patient.clinic_id.name}</span>
                    </span>
                  )}

                  {effectiveCommission !== null && (
                    <span className="inline-flex items-center gap-1 font-bold text-base-content/80 bg-base-100 border border-neutral-light py-1 px-2.5 rounded-lg tabular-nums">
                      <Percent size={12} className="text-primary shrink-0" />
                      <span>{effectiveCommission}%</span>
                    </span>
                  )}

                  {patient.phone && (
                    <span className="inline-flex items-center gap-1.5 bg-base-100 border border-neutral-light py-1 px-2.5 rounded-lg">
                      <Phone size={12} className="text-primary/70 shrink-0" />
                      <span dir="ltr" className="font-semibold tabular-nums">
                        {patient.phone}
                      </span>
                    </span>
                  )}

                  {patientAge != null && (
                    <span className="inline-flex items-center gap-1 bg-base-100 border border-neutral-light py-1 px-2.5 rounded-lg tabular-nums font-medium">
                      <CalendarDays size={12} className="text-base-content/50 shrink-0" />
                      <span>
                        {patientAge} {t('yrs')}
                      </span>
                    </span>
                  )}

                  {patient.createdAt && (
                    <span className="inline-flex items-center gap-1 text-base-content/55 py-1 px-2 rounded-lg tabular-nums">
                      <Clock size={12} className="shrink-0" />
                      <span>
                        {t('joinedOn', {
                          date: new Date(patient.createdAt).toLocaleDateString(dateLocale, {
                            year: 'numeric',
                            month: 'short',
                          }),
                        })}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Chairside Actions Cluster */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full xl:w-auto">
              {/* Quick Action Buttons Row */}
              <div className="flex flex-wrap items-center gap-2">
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-11 px-3 rounded-xl bg-base-100 hover:bg-[#25D366]/10 text-base-content/70 hover:text-[#25D366] border border-neutral-light hover:border-[#25D366]/30 transition-colors flex items-center justify-center gap-1.5"
                    title={t('actions.chatOnWhatsapp')}
                  >
                    <WhatsAppIcon size={18} />
                    <span className="text-xs font-semibold sm:hidden">{t('actions.whatsappShort')}</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setShowEditPatient(true)}
                  className="h-11 px-3 rounded-xl bg-base-100 hover:bg-primary/10 text-base-content/75 hover:text-primary border border-neutral-light hover:border-primary/30 transition-colors flex items-center justify-center gap-1.5"
                  title={t('actions.editPatient')}
                >
                  <Pencil size={16} />
                  <span className="text-xs font-semibold sm:hidden">{t('actions.edit')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenScheduleAppointment}
                  className="h-11 px-3 rounded-xl bg-base-100 hover:bg-primary/10 text-base-content/75 hover:text-primary border border-neutral-light hover:border-primary/30 transition-colors flex items-center justify-center gap-1.5"
                  title={t('actions.scheduleAppointment')}
                >
                  <CalendarPlus size={17} />
                  <span className="text-xs font-semibold sm:hidden">{t('actions.scheduleShort')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowNotesModal(true)}
                  className="relative h-11 px-3 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/25 transition-colors flex items-center justify-center gap-1.5"
                  title={t('sections.patientNotes')}
                >
                  <StickyNote size={17} />
                  <span className="text-xs font-semibold sm:hidden">{t('details.notes')}</span>
                  {patient.notes?.length > 0 && (
                    <span className="w-5 h-5 flex items-center justify-center bg-amber-600 text-white text-[10px] font-black rounded-full tabular-nums">
                      {patient.notes.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDeletePatientClick}
                  disabled={isDeletingPatient}
                  className="h-11 px-3 bg-base-100 hover:bg-error/10 text-error border border-neutral-light hover:border-error/30 rounded-xl transition-colors flex items-center justify-center gap-1.5"
                  title={t('actions.deletePatient')}
                >
                  <Trash2 size={17} />
                </button>
              </div>

              {/* Status Select & Primary Log Session CTA */}
              <div className="flex flex-col sm:flex-row items-stretch gap-2.5 flex-1 sm:flex-none">
                <div className="relative min-w-[155px]">
                  <div className="absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none text-base-content/50 z-20">
                    {isUpdating ? <span className="loading loading-spinner loading-xs" /> : <ListChecks size={16} />}
                  </div>
                  <select
                    value={patient.status || 'Active'}
                    onChange={(e) => handleStatusUpdate(e.target.value)}
                    disabled={isUpdating}
                    className={`select select-sm w-full ps-9 pe-8 rounded-xl font-bold text-xs appearance-none cursor-pointer transition-all h-11 border ${getStatusColor(
                      patient.status
                    )}`}
                  >
                    <option value="Active">{t('status.activeCase')}</option>
                    <option value="On-Hold">{t('status.onHold')}</option>
                    <option value="Completed">{t('status.completedCase')}</option>
                    <option value="Dropped">{t('status.dropped')}</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenLogSession(null)}
                  className="btn h-11 min-h-0 bg-primary hover:bg-primary/90 text-white border-0 rounded-xl px-5 font-bold text-xs gap-2 shadow-sm shadow-primary/20 whitespace-nowrap"
                >
                  <Plus size={18} strokeWidth={2.5} className="shrink-0" />
                  <span>{t('actions.addSession')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4-Card Financial KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-neutral-light">
            <div className="bg-info/10 p-3 sm:p-3.5 rounded-2xl border border-info/20 flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-info/15 text-info flex items-center justify-center shrink-0">
                <Receipt size={18} />
              </div>
              <div className="min-w-0">
                <p className={`text-[10px] font-bold text-info/80 mb-0.5 ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                  {t('finance.totalCost')}
                </p>
                <p className="text-sm sm:text-base font-black text-info leading-none tabular-nums truncate">
                  {t('common:currency')} {financialSummary.total_cost.toLocaleString(dateLocale)}
                </p>
              </div>
            </div>

            <div className="bg-success/10 p-3 sm:p-3.5 rounded-2xl border border-success/20 flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-success/15 text-success flex items-center justify-center shrink-0">
                <CreditCard size={18} />
              </div>
              <div className="min-w-0">
                <p className={`text-[10px] font-bold text-success/80 mb-0.5 ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                  {t('finance.totalPaid')}
                </p>
                <p className="text-sm sm:text-base font-black text-success leading-none tabular-nums truncate">
                  {t('common:currency')} {financialSummary.total_paid.toLocaleString(dateLocale)}
                </p>
              </div>
            </div>

            <div
              className={`p-3 sm:p-3.5 rounded-2xl border flex items-center justify-between gap-2 min-w-0 ${
                financialSummary.remaining_balance > 0
                  ? 'bg-error/10 border-error/25'
                  : 'bg-success/10 border-success/20'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    financialSummary.remaining_balance > 0
                      ? 'bg-error/15 text-error'
                      : 'bg-success/15 text-success'
                  }`}
                >
                  {financialSummary.remaining_balance > 0 ? <Wallet size={18} /> : <CheckCircle2 size={18} />}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-[10px] font-bold mb-0.5 ${isRtl ? '' : 'uppercase tracking-wider'} ${
                      financialSummary.remaining_balance > 0 ? 'text-error/80' : 'text-success/80'
                    }`}
                  >
                    {t('finance.balance')}
                  </p>
                  {financialSummary.remaining_balance > 0 ? (
                    <p className="text-sm sm:text-base font-black text-error leading-none tabular-nums truncate">
                      {t('common:currency')} {financialSummary.remaining_balance.toLocaleString(dateLocale)}
                    </p>
                  ) : (
                    <p className="text-sm font-black text-success leading-none">{t('card.paid')}</p>
                  )}
                </div>
              </div>

              {financialSummary.remaining_balance > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    handleOpenLogSession({
                      initialTotalCost: '0',
                      initialAmountPaid: String(financialSummary.remaining_balance),
                      initialCategories: ['General'],
                      initialTreatmentDetails: t('paymentSettlementNote', {
                        amount: financialSummary.remaining_balance.toLocaleString(dateLocale),
                        currency: t('common:currency'),
                      }),
                    })
                  }
                  className="btn btn-xs bg-error hover:bg-error/90 text-white border-0 rounded-lg font-bold shrink-0 px-2.5"
                >
                  {t('actions.logPayment')}
                </button>
              )}
            </div>

            <div className="bg-primary/10 p-3 sm:p-3.5 rounded-2xl border border-primary/20 flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <Activity size={18} />
              </div>
              <div className="min-w-0">
                <p className={`text-[10px] font-bold text-primary/80 mb-0.5 ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                  {t('finance.dentistCut')}
                </p>
                <p className="text-sm sm:text-base font-black text-primary leading-none tabular-nums truncate">
                  {t('common:currency')} {financialSummary.total_cut.toLocaleString(dateLocale)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Mobile-First Segmented Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex w-full sm:w-auto p-1 rounded-xl bg-base-200 border border-neutral-light gap-1">
          <button
            type="button"
            onClick={() => setActiveSectionTab('sessions')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeSectionTab === 'sessions'
                ? 'bg-primary text-white shadow-sm'
                : 'text-base-content/70 hover:text-base-content hover:bg-base-100/60'
            }`}
          >
            <Stethoscope size={15} />
            <span>{t('tabs.sessionsTimeline')}</span>
            <span
              className={`px-1.5 py-0.5 text-[10px] font-black rounded-full tabular-nums ${
                activeSectionTab === 'sessions'
                  ? 'bg-white/20 text-white'
                  : 'bg-primary/12 text-primary'
              }`}
            >
              {totalPatientSessions}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSectionTab('overview')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeSectionTab === 'overview'
                ? 'bg-primary text-white shadow-sm'
                : 'text-base-content/70 hover:text-base-content hover:bg-base-100/60'
            }`}
          >
            <ListChecks size={15} />
            <span>{t('tabs.medicalAndAppointments')}</span>
            {patientAppointments.length > 0 && (
              <span
                className={`px-1.5 py-0.5 text-[10px] font-black rounded-full tabular-nums ${
                  activeSectionTab === 'overview'
                    ? 'bg-white/20 text-white'
                    : 'bg-primary/12 text-primary'
                }`}
              >
                {patientAppointments.length}
              </span>
            )}
            {warnings.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* TAB 1: Sessions Timeline */}
      {activeSectionTab === 'sessions' && (
        <div className="space-y-4">
          {sessions.length === 0 ? (
            <Card className="text-center py-12 space-y-4">
              <Clock size={40} className="mx-auto text-base-content/30" />
              <p className="text-base-content/70">{t('noSessions')}</p>
              <button
                type="button"
                onClick={() => handleOpenLogSession(null)}
                className="btn btn-sm bg-primary hover:bg-primary/90 text-white border-0 rounded-xl gap-1.5"
              >
                <Plus size={16} />
                <span>{t('actions.addSession')}</span>
              </button>
            </Card>
          ) : (
            <div className="space-y-4 sm:space-y-5">
              {sessions.map((s, i) => {
                const categories = Array.isArray(s.treatment_category)
                  ? s.treatment_category
                  : s.treatment_category
                    ? [s.treatment_category]
                    : [];
                const sessionBalance = s.remaining_balance || 0;

                return (
                  <Motion.div
                    key={s._id}
                    initial={{ opacity: 0, x: isRtl ? 12 : -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(i * 0.05, 0.25) }}
                    className="relative flex gap-3 sm:gap-4"
                  >
                    {/* Timeline dot & line */}
                    <div className="flex flex-col items-center mt-6">
                      <div className="w-3 h-3 rounded-full bg-primary border-2 border-base-200 z-10 shrink-0" />
                      {i !== sessions.length - 1 && (
                        <div className="w-0.5 bg-primary/20 flex-1 mt-2" />
                      )}
                    </div>

                    <Card className="flex-1 min-w-0">
                      {/* Header */}
                      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="flex items-center gap-1.5 text-sm font-bold text-base-content tabular-nums">
                            <CalendarDays size={15} className="text-primary shrink-0" />
                            {new Date(s.date).toLocaleDateString(dateLocale, {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                          {s.clinic_id && (
                            <span className="flex items-center gap-1 text-xs font-semibold text-primary bg-primary/10 px-2.5 py-0.5 rounded-full truncate max-w-[170px]">
                              <Building2 size={12} className="shrink-0" />
                              {typeof s.clinic_id === 'object' ? s.clinic_id.name : t('details.clinicFallback')}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {s.media_urls?.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handlePublishToPortfolio(s)}
                              className="btn btn-xs bg-primary/10 hover:bg-primary/20 text-primary border border-primary/25 rounded-lg gap-1 font-bold"
                              title={t('actions.publishToPortfolio')}
                            >
                              <Sparkles size={12} />
                              <span className="hidden sm:inline">{t('actions.publishToPortfolio')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleEditSession(s)}
                            className="p-1.5 text-base-content/45 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                            title={t('actions.editSession')}
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSessionClick(s._id)}
                            disabled={isDeleting}
                            className="p-1.5 text-base-content/45 hover:text-error hover:bg-error/10 rounded-lg transition-colors disabled:opacity-50"
                            title={t('actions.deleteSession')}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>

                      {/* Localized Treatment Category Badges */}
                      {categories.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {categories.map((cat) => (
                            <span
                              key={cat}
                              className="inline-flex items-center px-2.5 py-0.5 text-xs font-bold rounded-lg bg-primary/10 text-primary border border-primary/20"
                            >
                              {t(`sessions:defaultCategories.${cat}`, cat)}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Treatment Details */}
                      {s.treatment_details && (
                        <div className="bg-base-100/60 rounded-xl p-3.5 sm:p-4 border border-neutral-light/40 mb-4 min-w-0">
                          <h3
                            className={`text-xs text-primary font-black mb-1.5 flex items-center gap-2 ${
                              isRtl ? '' : 'uppercase tracking-widest'
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block" />
                            <span>{t('treatmentDetails')}</span>
                          </h3>
                          <div className="min-w-0 overflow-hidden">
                            <ExpandableText text={s.treatment_details} limit={250} />
                          </div>
                        </div>
                      )}

                      {/* Session Financials */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
                        <div className="bg-base-100/80 rounded-xl p-2 text-center border border-neutral-light/30">
                          <p
                            className={`text-[10px] font-bold text-base-content/55 mb-0.5 ${
                              isRtl ? '' : 'uppercase tracking-wider'
                            }`}
                          >
                            {t('finance.cost')}
                          </p>
                          <p className="text-[13px] font-black text-base-content truncate tabular-nums">
                            {(s.total_cost || 0).toLocaleString(dateLocale)}{' '}
                            <span className="text-[10px] font-normal opacity-50">{t('common:currency')}</span>
                          </p>
                        </div>

                        <div className="bg-success/10 rounded-xl p-2 text-center border border-success/25">
                          <p
                            className={`text-[10px] font-bold text-success/80 mb-0.5 ${
                              isRtl ? '' : 'uppercase tracking-wider'
                            }`}
                          >
                            {t('finance.paid')}
                          </p>
                          <p className="text-[13px] font-black text-success truncate tabular-nums">
                            {(s.amount_paid || 0).toLocaleString(dateLocale)}{' '}
                            <span className="text-[10px] font-normal opacity-50">{t('common:currency')}</span>
                          </p>
                        </div>

                        <div
                          className={`rounded-xl p-2 text-center border ${
                            sessionBalance > 0
                              ? 'bg-amber-500/10 border-amber-500/25'
                              : 'bg-success/10 border-success/25'
                          }`}
                        >
                          <p
                            className={`text-[10px] font-bold mb-0.5 ${isRtl ? '' : 'uppercase tracking-wider'} ${
                              sessionBalance > 0
                                ? 'text-amber-700/80 dark:text-amber-300/80'
                                : 'text-success/80'
                            }`}
                          >
                            {t('finance.balanceShort')}
                          </p>
                          {sessionBalance > 0 ? (
                            <p className="text-[13px] font-black text-amber-700 dark:text-amber-300 truncate tabular-nums">
                              {sessionBalance.toLocaleString(dateLocale)}{' '}
                              <span className="text-[10px] font-normal opacity-50">{t('common:currency')}</span>
                            </p>
                          ) : (
                            <p className="text-[13px] font-black text-success">{t('card.paid')}</p>
                          )}
                        </div>

                        <div className="bg-primary/10 rounded-xl p-2 text-center border border-primary/25">
                          <p
                            className={`text-[10px] font-bold text-primary/80 mb-0.5 ${
                              isRtl ? '' : 'uppercase tracking-wider'
                            }`}
                          >
                            {t('finance.cut')}
                          </p>
                          <p className="text-[13px] font-black text-primary truncate tabular-nums">
                            {(s.dentist_cut || 0).toLocaleString(dateLocale)}{' '}
                            <span className="text-[10px] font-normal opacity-50">{t('common:currency')}</span>
                          </p>
                        </div>
                      </div>

                      {/* Next Appointment */}
                      {s.next_appointment && (
                        <p className="text-xs text-primary bg-primary/8 px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 mb-3 border border-primary/15 tabular-nums">
                          <Clock size={13} />
                          <span>
                            {t('nextAppointment')}:{' '}
                            {new Date(s.next_appointment).toLocaleDateString(dateLocale, {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </p>
                      )}

                      {/* Media thumbnails */}
                      {s.media_urls?.length > 0 && (
                        <div className="flex items-center justify-between gap-3 mt-3 flex-wrap border-t border-neutral-light pt-3.5">
                          <div className="flex gap-2.5 flex-wrap">
                            {s.media_urls.map((url, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setLightbox({ isOpen: true, images: s.media_urls, index: idx })}
                                className="w-20 sm:w-24 h-20 sm:h-24 rounded-xl overflow-hidden border border-neutral-light hover:ring-2 hover:ring-primary transition-all focus:outline-none shadow-sm relative group"
                              >
                                <img
                                  src={url}
                                  alt={t('sessionMediaAlt', { index: idx + 1 })}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </Card>
                  </Motion.div>
                );
              })}

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex justify-center items-center gap-3 mt-6 pb-6">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="btn btn-sm bg-base-200 hover:bg-base-300 border-neutral-light text-base-content disabled:opacity-30 rounded-xl gap-1"
                  >
                    <ChevronLeft size={15} className="rtl:rotate-180" />
                    <span>{t('common:actions.previous')}</span>
                  </button>
                  <span className="text-xs sm:text-sm font-bold text-base-content/65 tabular-nums">
                    {t('pageOf', { page: currentPage, total: totalPages })}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="btn btn-sm bg-base-200 hover:bg-base-300 border-neutral-light text-base-content disabled:opacity-30 rounded-xl gap-1"
                  >
                    <span>{t('common:actions.next')}</span>
                    <ChevronRight size={15} className="rtl:rotate-180" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Medical Info, Upcoming Appointments & Treatment Plan */}
      {activeSectionTab === 'overview' && (
        <div className="space-y-5">
          {/* Clinical Details Grid */}
          <Card className="border border-neutral-light p-4 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-base-content">{t('details.personalInfo')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <InfoBlock
                icon={Phone}
                label={t('fields.primaryPhone')}
                value={patient.phone}
                colorClass="text-primary"
                isRtl={isRtl}
                dir="ltr"
                tabularNums
              />
              <InfoBlock
                icon={Phone}
                label={t('details.secondaryShort')}
                value={patient.phone2}
                colorClass="text-secondary"
                isRtl={isRtl}
                dir="ltr"
                tabularNums
              />
              <InfoBlock
                icon={CalendarDays}
                label={t('details.age')}
                value={patientAge != null ? `${patientAge} ${t('yrs')}` : null}
                colorClass="text-primary"
                isRtl={isRtl}
                tabularNums
              />
              <InfoBlock
                icon={Briefcase}
                label={t('details.job')}
                value={patient.job}
                colorClass="text-primary"
                isRtl={isRtl}
              />
              <InfoBlock
                icon={ShieldCheck}
                label={t('details.insurance')}
                value={
                  patient.insuranceCompany === 'Private' || !patient.insuranceCompany
                    ? t('common:labels.private')
                    : patient.insuranceCompany
                }
                colorClass="text-primary"
                isRtl={isRtl}
              />
              <InfoBlock
                icon={Percent}
                label={t('details.commission')}
                value={effectiveCommission !== null ? `${effectiveCommission}%` : null}
                colorClass="text-primary"
                isRtl={isRtl}
                tabularNums
              />
              <InfoBlock
                icon={Pill}
                label={t('details.medHistoryShort')}
                value={patient.medical_history?.length > 0 ? patient.medical_history.join(', ') : t('table.none')}
                colorClass="text-warning"
                isRtl={isRtl}
              />
            </div>

            {(patient.address || warnings.length > 0) && (
              <div className="flex flex-col lg:flex-row gap-3 pt-2">
                {patient.address && (
                  <div className="flex-1 w-full bg-base-100/60 p-4 rounded-xl border border-neutral-light/40 flex items-center gap-3 min-w-0 overflow-hidden">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <MapPin size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-[10px] font-black text-primary ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                        {t('details.address')}
                      </p>
                      <p className="text-sm font-semibold text-base-content [overflow-wrap:anywhere] break-words leading-snug">
                        {patient.address}
                      </p>
                    </div>
                  </div>
                )}

                {warnings.length > 0 && (
                  <div className="flex-1 min-w-0 w-full bg-amber-500/10 p-4 rounded-xl border border-amber-500/30 flex items-center gap-3 overflow-hidden">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <AlertTriangle size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[10px] font-bold text-amber-700 dark:text-amber-300 ${
                          isRtl ? '' : 'uppercase tracking-wider'
                        }`}
                      >
                        {t('fields.medicalAlert')}
                      </p>
                      <p
                        className={`text-sm font-black text-amber-700 dark:text-amber-300 [overflow-wrap:anywhere] break-words leading-snug ${
                          isRtl ? '' : 'uppercase'
                        }`}
                      >
                        {warnings.join(', ')}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Upcoming Appointments Card */}
          <Card className="border border-neutral-light p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                  <CalendarDays size={18} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-base-content">
                    {t('appointments:upcomingAppointments')}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={handleOpenScheduleAppointment}
                className="btn btn-sm bg-primary hover:bg-primary/90 text-white border-0 rounded-xl gap-1.5 font-bold"
              >
                <CalendarPlus size={15} />
                <span>{t('actions.scheduleAppointment')}</span>
              </button>
            </div>

            {loadApts ? (
              <div className="py-6 text-center text-sm text-base-content/50">
                <span className="loading loading-spinner loading-sm text-primary" />
              </div>
            ) : patientAppointments.length === 0 ? (
              <div className="py-6 px-4 rounded-xl bg-base-100/60 border border-dashed border-neutral-light text-center space-y-2">
                <p className="text-sm text-base-content/60">{t('appointments:noAppointments')}</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {patientAppointments.map((apt) => {
                  const dateStr = toLocalDateString(apt.date);
                  const displayDate = parseLocalDate(apt.date).toLocaleDateString(dateLocale, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  });
                  return (
                    <Link
                      key={apt._id}
                      to={`/appointments/day/${dateStr}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-base-100 border border-neutral-light hover:border-primary/40 transition-colors"
                    >
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <span className="text-sm font-bold text-base-content tabular-nums">
                          {displayDate}
                        </span>
                        <span
                          dir="ltr"
                          className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-lg tabular-nums"
                        >
                          {apt.startTime} – {apt.endTime}
                        </span>
                        {apt.clinic_id?.name && (
                          <span className="inline-flex items-center gap-1 text-xs text-base-content/70">
                            <Building2 size={12} className="shrink-0" />
                            <span>{apt.clinic_id.name}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {apt.type && (
                          <span className="text-xs font-medium text-base-content/65">
                            {t(`appointments:types.${apt.type}`, apt.type)}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${getApptStatusColor(
                            apt.status
                          )}`}
                        >
                          {t(`appointments:statuses.${apt.status || 'scheduled'}`, apt.status)}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Treatment Plan Summary → Links to sub-page */}
          <Link to={`/patients/${patient._id}/treatment-plan`} className="block group">
            <Card className="p-4 sm:p-5 hover:border-primary/40 transition-colors cursor-pointer">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/12 flex items-center justify-center shrink-0">
                  <ListChecks size={20} className="text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-base-content">{t('sections.treatmentPlan')}</h2>
                    {(patient.treatment_plan?.length || 0) > 0 && (
                      <span className="px-2 py-0.5 text-xs font-black bg-primary/12 text-primary rounded-full tabular-nums">
                        {patient.treatment_plan.filter((i) => i.isCompleted).length}/
                        {patient.treatment_plan.length}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-base-content/55 mt-0.5">
                    {!patient.treatment_plan?.length
                      ? t('treatmentPlanSummary.noStepsYet')
                      : t('treatmentPlanSummary.stepsProgress', {
                          completed: patient.treatment_plan.filter((i) => i.isCompleted).length,
                          total: patient.treatment_plan.length,
                        })}
                  </p>
                </div>
                <ArrowLeft
                  size={16}
                  className="text-base-content/30 rotate-180 rtl:rotate-0 group-hover:text-primary group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-all shrink-0"
                />
              </div>

              {(patient.treatment_plan?.length || 0) > 0 && (
                <div className="mt-3 w-full h-1.5 bg-base-300 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.round(
                        (patient.treatment_plan.filter((i) => i.isCompleted).length /
                          patient.treatment_plan.length) *
                          100
                      )}%`,
                    }}
                  />
                </div>
              )}
            </Card>
          </Link>
        </div>
      )}

      {/* Edit Patient Modal */}
      <PatientModal
        open={showEditPatient}
        onClose={() => setShowEditPatient(false)}
        patientToEdit={patient}
      />

      {/* Log / Edit Session / Settle Balance Modal */}
      <LogSessionModal
        open={showLogSession}
        onClose={handleCloseSessionModal}
        initialPatientId={id}
        initialClinicId={patient.clinic_id?._id || patient.clinic_id || ''}
        sessionToEdit={sessionToEdit}
        initialTotalCost={sessionPrefill?.initialTotalCost ?? ''}
        initialAmountPaid={sessionPrefill?.initialAmountPaid ?? ''}
        initialTreatmentDetails={sessionPrefill?.initialTreatmentDetails ?? ''}
        initialCategories={sessionPrefill?.initialCategories ?? null}
      />

      {/* Quick Schedule Appointment Modal */}
      <AppointmentModal
        open={showScheduleModal}
        onClose={() => {
          setAptConflictError('');
          setShowScheduleModal(false);
        }}
        onSubmit={handleCreateAppointment}
        defaultPatientId={patient._id}
        defaultPatientName={patient.name}
        defaultClinicId={patient.clinic_id?._id || patient.clinic_id || ''}
        conflictError={aptConflictError}
        isSubmitting={createAppointmentMutation.isPending}
      />

      {/* Image Lightbox */}
      <ImageLightboxModal
        isOpen={lightbox.isOpen}
        onClose={() => setLightbox((prev) => ({ ...prev, isOpen: false }))}
        images={lightbox.images}
        initialIndex={lightbox.index}
      />

      {/* Unified Confirm Deletion Modal */}
      <Modal
        open={Boolean(confirmDialog)}
        onClose={() => setConfirmDialog(null)}
        title={t('deleteModalTitle')}
        size="sm"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-error/10 border border-error/20">
            <AlertTriangle size={20} className="text-error shrink-0 mt-0.5" />
            <p className="text-sm text-base-content/85 leading-relaxed">{confirmDialog?.message}</p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setConfirmDialog(null)}
              disabled={isDeleting || isDeletingPatient || isUpdating}
              className="btn btn-ghost border border-neutral-light rounded-xl flex-1"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              onClick={handleConfirmAction}
              disabled={isDeleting || isDeletingPatient || isUpdating}
              className="btn btn-error text-white border-0 rounded-xl flex-1"
            >
              {isDeleting || isDeletingPatient || isUpdating ? (
                <span className="loading loading-spinner loading-sm" />
              ) : (
                t('actions.delete')
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* Patient Notes Modal */}
      <Modal
        open={showNotesModal}
        onClose={() => setShowNotesModal(false)}
        title={t('sections.patientNotes')}
        size="md"
      >
        <div className="flex items-center gap-3 mb-6 bg-amber-500/10 p-4 rounded-2xl border border-amber-500/25">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
            <StickyNote size={20} className="text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-base-content">{t('sections.patientNotes')}</h3>
            <p className={`text-[10px] font-black text-base-content/45 ${isRtl ? '' : 'uppercase tracking-wider'}`}>
              {t('patientNotesDesc')}
            </p>
          </div>
        </div>

        {/* Note Input (no autoFocus to preserve mobile list visibility) */}
        <div className="flex gap-2 mb-6">
          <textarea
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleAddNote();
              }
            }}
            placeholder={t('addClinicalNote')}
            className="textarea textarea-bordered flex-1 min-h-[48px] max-h-[160px] rounded-xl text-sm transition-all focus:border-amber-500 border-2 resize-none"
            rows="1"
          />
          <button
            type="button"
            onClick={handleAddNote}
            disabled={!noteInput.trim() || isUpdating}
            className="btn bg-amber-600 hover:bg-amber-700 text-white rounded-xl h-auto min-h-0 px-4 self-stretch border-0 active:scale-95 transition-all"
          >
            {isUpdating ? (
              <span className="loading loading-spinner loading-xs" />
            ) : (
              <Send size={18} className="rtl:-scale-x-100" />
            )}
          </button>
        </div>

        {/* Notes List */}
        <div className="space-y-3 max-h-[50vh] overflow-y-auto pe-2 custom-scrollbar">
          {!patient.notes?.length ? (
            <div className="text-center py-8 bg-base-200/30 rounded-2xl border border-dashed border-neutral-light/50">
              <p className="text-xs text-base-content/45 italic">{t('emptyState.noNotes')}</p>
            </div>
          ) : (
            [...(patient.notes || [])]
              .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
              .map((note) => (
                <Motion.div
                  key={note._id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`group relative p-4 rounded-xl border transition-all ${
                    editingNoteId === note._id
                      ? 'bg-amber-500/12 border-amber-500/40 ring-2 ring-amber-500/20 ring-inset'
                      : 'bg-base-100 border-neutral-light/40 hover:border-amber-500/30'
                  }`}
                >
                  {editingNoteId === note._id ? (
                    <div className="space-y-3">
                      <textarea
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        className="textarea textarea-bordered w-full min-h-[80px] rounded-xl text-sm transition-all focus:border-amber-500 border-2 resize-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={handleCancelEdit}
                          className="btn btn-ghost btn-sm rounded-lg text-xs"
                        >
                          {t('common:actions.cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateNote(note._id)}
                          disabled={!editingText.trim() || isUpdating}
                          className="btn bg-amber-600 hover:bg-amber-700 text-white btn-sm rounded-lg text-xs border-0"
                        >
                          {isUpdating ? (
                            <span className="loading loading-spinner loading-xs" />
                          ) : (
                            t('actions.saveChanges')
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-between items-start gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-base-content leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] break-words">
                          {note.text}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <Clock size={10} className="text-base-content/35" />
                          <p
                            className={`text-[9px] font-black text-base-content/40 tabular-nums ${
                              isRtl ? '' : 'uppercase tracking-widest'
                            }`}
                          >
                            {new Date(note.createdAt).toLocaleDateString(dateLocale, {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(note)}
                          className="p-1.5 text-base-content/45 sm:text-base-content/25 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100 shrink-0"
                          title={t('actions.editNote')}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(note._id)}
                          className="p-1.5 text-base-content/45 sm:text-base-content/25 hover:text-error hover:bg-error/10 rounded-lg transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100 shrink-0"
                          title={t('actions.deleteNote')}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </Motion.div>
              ))
          )}
        </div>
      </Modal>
    </div>
  );
}
