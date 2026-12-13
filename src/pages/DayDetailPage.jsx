import { useState, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  Building2,
  FileText,
  Tag,
  Plus,
  CheckCircle2,
  Trash2,
  Image,
  Phone,
  AlertTriangle,
  MessageCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useSessionsByDate } from '../hooks/useSessions';
import {
  useAppointments,
  useCreateAppointment,
  useUpdateAppointment,
  useUpdateAppointmentStatus,
  useDeleteAppointment,
} from '../hooks/useAppointments';
import { useCreatePatient } from '../hooks/usePatients';
import { parseLocalDate, shiftLocalDate } from '../utils/dateUtils';
import AppointmentModal from '../components/AppointmentModal';
import LogSessionModal from '../components/LogSessionModal';
import ErrorState from '../components/common/ErrorState';
import Modal from '../components/Modal';
import Card from '../components/Card';

const STATUS_BADGE = {
  scheduled: 'bg-primary/12 text-primary border-primary/25',
  confirmed: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  completed: 'bg-base-300/60 text-base-content/75 border-neutral-light',
  cancelled: 'bg-error/12 text-error border-error/25',
  'no-show': 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25',
};

function buildWhatsappReminderUrl(phone, text) {
  if (!phone) return null;
  let clean = phone.replace(/\D/g, '');
  if (clean.startsWith('01')) clean = `2${clean}`;
  if (!clean) return null;
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}

export default function DayDetailPage() {
  const { t, i18n } = useTranslation(['appointments', 'sessions', 'common']);
  const isRtl = i18n.language?.startsWith('ar');
  const dateLocale = isRtl ? 'ar-EG' : 'en-US';
  const { date } = useParams();
  const navigate = useNavigate();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [conflictError, setConflictError] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [logSessionModalOpen, setLogSessionModalOpen] = useState(false);
  const [logSessionPatientId, setLogSessionPatientId] = useState('');
  const [logSessionLinkedAptId, setLogSessionLinkedAptId] = useState('');
  const [logSessionClinicId, setLogSessionClinicId] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const today = parseLocalDate(new Date());
  const selectedDate = parseLocalDate(date);
  const isPast = selectedDate < today;
  const isToday = selectedDate.getTime() === today.getTime();

  const {
    data: sessions = [],
    isLoading: loadingSessions,
    isError: isErrorSessions,
    error: errorSessions,
    refetch: refetchSessions,
  } = useSessionsByDate(date);
  const {
    data: appointments = [],
    isLoading: loadingAppointments,
    isError: isErrorAppointments,
    error: errorAppointments,
    refetch: refetchAppointments,
  } = useAppointments(date, date);

  const createMutation = useCreateAppointment();
  const updateMutation = useUpdateAppointment();
  const statusMutation = useUpdateAppointmentStatus();
  const deleteMutation = useDeleteAppointment();
  const createPatientMutation = useCreatePatient();

  const isLoading = loadingSessions || loadingAppointments;

  const activeAppointments = useMemo(
    () => appointments.filter((a) => a.status !== 'cancelled' && a.status !== 'no-show'),
    [appointments]
  );

  const visibleAppointments = useMemo(
    () => (statusFilter === 'all' ? appointments : activeAppointments),
    [statusFilter, appointments, activeAppointments]
  );

  const displayDate = selectedDate.toLocaleDateString(dateLocale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const formatTime = (timeStr) => {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const hour = parseInt(hours, 10);
    if (!Number.isFinite(hour)) return timeStr;
    const ampm = hour >= 12 ? t('common:time.pm') : t('common:time.am');
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const handleSubmit = (data) => {
    setConflictError('');
    const mutation = data.id ? updateMutation : createMutation;

    mutation.mutate(data, {
      onSuccess: () => {
        toast.success(data.id ? t('toast.updated') : t('toast.created'));
        setModalOpen(false);
        setEditingAppointment(null);
      },
      onError: (err) => {
        const msg = err?.response?.data?.message || t('toast.failed');
        if (err?.response?.status === 409) setConflictError(msg);
        else if (err?.response?.status !== 403) toast.error(msg);
      },
    });
  };

  const handleStatusChange = (id, status) => {
    statusMutation.mutate(
      { id, status },
      {
        onSuccess: () =>
          toast.success(t('toast.markedAs', { status: t(`statuses.${status}`, status) })),
        onError: (err) => toast.error(err?.response?.data?.message || t('toast.failed')),
      }
    );
  };

  const handleDelete = (id) => {
    deleteMutation.mutate(id, {
      onSuccess: () => toast.success(t('toast.deleted')),
      onError: (err) => toast.error(err?.response?.data?.message || t('toast.failed')),
    });
  };

  const handleCreatePatient = (patientData, callback) => {
    const payload = { name: patientData.name };
    if (patientData.phone) payload.phone = patientData.phone;
    if (patientData.clinic_id) payload.clinic_id = patientData.clinic_id;

    createPatientMutation.mutate(payload, {
      onSuccess: (created) => {
        toast.success(t('toast.patientCreated', { name: created.name }));
        callback(created);
      },
      onError: (err) => {
        if (err?.response?.status !== 403) {
          toast.error(err?.response?.data?.message || t('toast.createPatientError'));
        }
      },
    });
  };

  const openEditModal = (apt) => {
    setEditingAppointment(apt);
    setConflictError('');
    setModalOpen(true);
  };

  const openNewModal = () => {
    setEditingAppointment(null);
    setConflictError('');
    setModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-5 pb-8">
        <div className="flex items-center gap-3">
          <div className="h-8 w-24 bg-base-300 rounded animate-pulse" />
          <div className="h-8 w-48 bg-base-300 rounded animate-pulse" />
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-base-300 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (isErrorAppointments || isErrorSessions) {
    return (
      <ErrorState
        error={errorAppointments || errorSessions}
        refetch={() => {
          refetchAppointments();
          refetchSessions();
        }}
      />
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6 pb-8">
      {/* Header + Day-to-Day Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-light/50">
        <div>
          <button
            type="button"
            onClick={() => navigate('/appointments')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline mb-2 cursor-pointer"
          >
            <ArrowLeft size={16} className="rtl:rotate-180" /> {t('dayDetail.backToCalendar')}
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-base-content flex items-center gap-2">
            <Calendar size={22} className="text-primary shrink-0" />
            <span>{displayDate}</span>
          </h1>
          <p className="text-xs sm:text-sm text-base-content/70 mt-0.5 tabular-nums">
            {isPast && !isToday
              ? t('dayDetail.sessionsCompleted', { count: sessions.length })
              : isToday
                ? t('dayDetail.todaySummary', {
                    sessions: sessions.length,
                    upcoming: activeAppointments.length,
                  })
                : t('dayDetail.appointmentsScheduled', { count: activeAppointments.length })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl bg-base-200 border border-neutral-light p-1">
            <button
              type="button"
              onClick={() => navigate(`/appointments/day/${shiftLocalDate(date, -1)}`)}
              title={t('dayDetail.prevDay')}
              aria-label={t('dayDetail.prevDay')}
              className="btn btn-xs btn-ghost rounded-lg px-2 text-base-content/75 hover:text-primary"
            >
              <ChevronLeft size={16} className="rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => navigate(`/appointments/day/${shiftLocalDate(date, 1)}`)}
              title={t('dayDetail.nextDay')}
              aria-label={t('dayDetail.nextDay')}
              className="btn btn-xs btn-ghost rounded-lg px-2 text-base-content/75 hover:text-primary"
            >
              <ChevronRight size={16} className="rtl:rotate-180" />
            </button>
          </div>

          {(!isPast || isToday) && (
            <button
              type="button"
              onClick={openNewModal}
              className="btn btn-primary text-primary-content border-0 btn-sm h-9 rounded-xl gap-1.5"
            >
              <Plus size={16} /> <span>{t('actions.newAppointment')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Past / Today Clinical Sessions */}
      {(isPast || isToday) && (
        <div className="space-y-3">
          <h2 className="text-base font-bold text-base-content flex items-center gap-2">
            <FileText size={18} className="text-primary" />
            {t('dayDetail.clinicalSessions')}
            {sessions.length > 0 && (
              <span className="text-xs font-semibold bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-full tabular-nums">
                {sessions.length}
              </span>
            )}
          </h2>

          {sessions.length === 0 ? (
            <Card className="p-6 text-center">
              <FileText size={32} className="mx-auto mb-3 text-base-content/25" />
              <p className="text-sm text-base-content/55">{t('dayDetail.noSessions')}</p>
            </Card>
          ) : (
            sessions.map((session, idx) => (
              <Motion.div
                key={session._id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
              >
                <Card className="p-4 hover:border-primary/25 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          to={`/patients/${session.patient_id?._id}`}
                          className="font-bold text-base text-base-content hover:text-primary transition-colors"
                        >
                          {session.patient_id?.name || t('unknownPatient')}
                        </Link>
                        {session.patient_id?.phone && (
                          <span
                            dir="ltr"
                            className="text-xs text-base-content/50 inline-flex items-center gap-1 tabular-nums"
                          >
                            <Phone size={10} /> {session.patient_id.phone}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {session.clinic_id?.name && (
                          <span className="text-xs px-2 py-0.5 bg-base-100 border border-neutral-light rounded-md font-medium text-base-content/70 inline-flex items-center gap-1">
                            <Building2 size={10} /> {session.clinic_id.name}
                          </span>
                        )}
                        {(Array.isArray(session.treatment_category)
                          ? session.treatment_category
                          : session.treatment_category
                            ? [session.treatment_category]
                            : []
                        ).map((cat, i) => (
                          <span key={i} className="text-xs px-2 py-0.5 bg-primary/10 text-primary rounded-md font-medium">
                            {t(`sessions:defaultCategories.${cat}`, cat)}
                          </span>
                        ))}
                        {session.media_urls?.length > 0 && (
                          <span className="text-xs text-base-content/50 inline-flex items-center gap-1 tabular-nums">
                            <Image size={10} /> {t('dayDetail.photosCount', { count: session.media_urls.length })}
                          </span>
                        )}
                      </div>

                      {session.treatment_details && (
                        <p className="text-xs text-base-content/65 line-clamp-2">
                          {session.treatment_details}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-end tabular-nums">
                        <p className="text-sm font-bold text-base-content">
                          {Number(session.total_cost || 0).toLocaleString(dateLocale)}{' '}
                          <span className="text-xs font-normal text-base-content/50">{t('common:currency')}</span>
                        </p>
                        <p className="text-[11px] text-base-content/55">
                          {t('dayDetail.paidLabel')}: {Number(session.amount_paid || 0).toLocaleString(dateLocale)} ·{' '}
                          {t('dayDetail.cutLabel')}: {Number(session.dentist_cut || 0).toLocaleString(dateLocale)}
                        </p>
                      </div>
                      {session.remaining_balance > 0 && (
                        <span className="text-xs px-2 py-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 rounded-lg font-bold border border-amber-500/25 tabular-nums">
                          -{Number(session.remaining_balance).toLocaleString(dateLocale)}
                        </span>
                      )}
                    </div>
                  </div>
                </Card>
              </Motion.div>
            ))
          )}
        </div>
      )}

      {/* Appointments List + Active/All Filter */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-base-content flex items-center gap-2">
            <Clock size={18} className="text-primary" />
            {isPast
              ? t('dayDetail.pastAppointments')
              : isToday
                ? t('dayDetail.remainingAppointments')
                : t('dayDetail.scheduledAppointments')}
            {visibleAppointments.length > 0 && (
              <span className="text-xs font-semibold bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-full tabular-nums">
                {visibleAppointments.length}
              </span>
            )}
          </h2>

          {appointments.length > 0 && (
            <div className="inline-flex items-center p-0.5 rounded-xl bg-base-200 border border-neutral-light">
              <button
                type="button"
                onClick={() => setStatusFilter('active')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                  statusFilter === 'active'
                    ? 'bg-primary text-primary-content'
                    : 'text-base-content/65 hover:text-base-content'
                }`}
              >
                {t('dayDetail.filterActive', { count: activeAppointments.length })}
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                  statusFilter === 'all'
                    ? 'bg-primary text-primary-content'
                    : 'text-base-content/65 hover:text-base-content'
                }`}
              >
                {t('dayDetail.filterAll', { count: appointments.length })}
              </button>
            </div>
          )}
        </div>

        {visibleAppointments.length === 0 ? (
          <Card className="p-6 text-center space-y-2">
            <Calendar size={32} className="mx-auto text-base-content/25" />
            <p className="text-sm text-base-content/60">
              {appointments.length > 0 && statusFilter === 'active'
                ? t('dayDetail.noCancelledHidden')
                : isPast
                  ? t('dayDetail.noPastAppointments')
                  : isToday
                    ? t('dayDetail.noMoreToday')
                    : t('dayDetail.noScheduledDay')}
            </p>
            {appointments.length > 0 && statusFilter === 'active' && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="btn btn-xs btn-ghost text-primary"
              >
                {t('dayDetail.filterAll', { count: appointments.length })}
              </button>
            )}
          </Card>
        ) : (
          visibleAppointments.map((apt, idx) => {
            const canRemind =
              Boolean(apt.patient_id?.phone) &&
              (apt.status === 'scheduled' || apt.status === 'confirmed');
            const reminderHref = canRemind
              ? buildWhatsappReminderUrl(
                  apt.patient_id.phone,
                  t('dayDetail.whatsappReminderText', {
                    name: apt.patient_id?.name || '',
                    clinic: apt.clinic_id?.name || 'DentStory',
                    date: displayDate,
                    time: formatTime(apt.startTime),
                  })
                )
              : null;

            return (
              <Motion.div
                key={apt._id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
              >
                <Card className="p-4 hover:border-primary/25 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-base-content/55 bg-base-100 border border-neutral-light px-2 py-0.5 rounded-md tabular-nums">
                          #{idx + 1}
                        </span>
                        <Link
                          to={`/patients/${apt.patient_id?._id}`}
                          className="font-bold text-base text-base-content hover:text-primary transition-colors"
                        >
                          {apt.patient_id?.name || t('unknownPatient')}
                        </Link>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                            isRtl ? '' : 'uppercase'
                          } ${STATUS_BADGE[apt.status] || STATUS_BADGE.scheduled}`}
                        >
                          {t(`statuses.${apt.status}`, apt.status)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-primary inline-flex items-center gap-1">
                          <Clock size={12} />
                          <span dir="ltr" className="tabular-nums whitespace-nowrap">
                            {formatTime(apt.startTime)} — {formatTime(apt.endTime)}
                          </span>
                        </span>
                        {apt.clinic_id?.name && (
                          <span className="text-xs px-2 py-0.5 bg-base-100 border border-neutral-light rounded-md font-medium text-base-content/70 inline-flex items-center gap-1">
                            <Building2 size={10} /> {apt.clinic_id.name}
                          </span>
                        )}
                        <span className="text-xs px-2 py-0.5 bg-base-100 border border-neutral-light rounded-md font-medium text-base-content/60 inline-flex items-center gap-1">
                          <Tag size={10} /> {t(`types.${apt.type}`, apt.type)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      {reminderHref && (
                        <a
                          href={reminderHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={t('dayDetail.whatsappReminderBtn')}
                          aria-label={t('dayDetail.whatsappReminderBtn')}
                          className="btn btn-xs btn-ghost text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15 gap-1"
                        >
                          <MessageCircle size={13} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setLogSessionPatientId(apt.patient_id?._id);
                          setLogSessionLinkedAptId(apt._id);
                          setLogSessionClinicId(apt.clinic_id?._id || apt.clinic_id);
                          setLogSessionModalOpen(true);
                        }}
                        className="btn btn-xs btn-primary text-primary-content border-0 gap-1"
                      >
                        <Plus size={12} /> {t('dayDetail.logSession')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(apt)}
                        className="btn btn-xs btn-ghost"
                      >
                        {t('common:actions.edit')}
                      </button>
                      {apt.status === 'scheduled' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(apt._id, 'confirmed')}
                          className="btn btn-xs btn-success gap-1"
                        >
                          <CheckCircle2 size={12} /> {t('dayDetail.confirmBtn')}
                        </button>
                      )}
                      {(apt.status === 'scheduled' || apt.status === 'confirmed') && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(apt._id, 'completed')}
                          className="btn btn-xs btn-ghost gap-1"
                        >
                          <CheckCircle2 size={12} /> {t('dayDetail.doneBtn')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(apt._id)}
                        className="btn btn-xs btn-ghost text-error gap-1"
                        aria-label={t('delete.title')}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </Card>
              </Motion.div>
            );
          })
        )}
      </div>

      {/* Appointment Modal */}
      <AppointmentModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingAppointment(null);
          setConflictError('');
        }}
        onSubmit={handleSubmit}
        appointment={editingAppointment}
        defaultDate={date}
        defaultStartTime="09:00"
        defaultEndTime="09:30"
        conflictError={conflictError}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        isCreatingPatient={createPatientMutation.isPending}
        onCreatePatient={handleCreatePatient}
      />

      {/* Log Session Modal */}
      <LogSessionModal
        open={logSessionModalOpen}
        onClose={() => {
          setLogSessionModalOpen(false);
          setLogSessionPatientId('');
          setLogSessionLinkedAptId('');
          setLogSessionClinicId('');
        }}
        initialPatientId={logSessionPatientId}
        linkedAppointmentId={logSessionLinkedAptId}
        initialClinicId={logSessionClinicId}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteConfirmId)}
        onClose={() => setDeleteConfirmId(null)}
        title={t('delete.title')}
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 text-error">
            <AlertTriangle size={24} className="shrink-0 mt-0.5" />
            <p className="font-medium text-base-content">{t('dayDetail.deleteConfirmFull')}</p>
          </div>
          <p className="text-sm text-base-content/70">{t('dayDetail.deleteNote')}</p>
          <div className="flex justify-end gap-3 pt-4 border-t border-neutral-light">
            <button
              type="button"
              className="btn btn-ghost border border-neutral-light rounded-xl"
              onClick={() => setDeleteConfirmId(null)}
              disabled={deleteMutation.isPending}
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-error text-white border-0 rounded-xl"
              onClick={() => {
                handleDelete(deleteConfirmId);
                setDeleteConfirmId(null);
              }}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? (
                <span className="loading loading-spinner loading-sm" />
              ) : (
                t('dayDetail.yesDelete')
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
