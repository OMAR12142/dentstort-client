import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import arLocale from '@fullcalendar/core/locales/ar';
import { CalendarDays, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePlan } from '../hooks/usePlan';
import { useMySubscription } from '../hooks/useSubscription';
import { QuotaMeterPill } from '../components/subscription/PlanTeaserGate';
import {
  useAppointments,
  useCreateAppointment,
} from '../hooks/useAppointments';
import PageHeader from '../components/common/PageHeader';
import ErrorState from '../components/common/ErrorState';
import { useClinics } from '../hooks/useClinics';
import { useCreatePatient } from '../hooks/usePatients';
import { toLocalDateString } from '../utils/dateUtils';
import AppointmentModal from '../components/AppointmentModal';
import Card from '../components/Card';
import '../styles/fullcalendar-overrides.css';

// Theme CSS variables for FullCalendar events & legend dots
const EVENT_COLORS = {
  past: 'var(--color-success, #057642)',
  future: 'var(--color-primary, #0A66C2)',
  todayBg: 'color-mix(in srgb, var(--color-primary, #0A66C2) 8%, transparent)',
};

const CalendarSkeleton = () => (
  <div className="w-full space-y-4 animate-pulse p-4">
    <div className="grid grid-cols-7 gap-2 sm:gap-4">
      {[...Array(7)].map((_, i) => (
        <div key={`h-${i}`} className="h-4 bg-base-300/50 rounded-full w-12 mx-auto" />
      ))}
      {[...Array(35)].map((_, i) => (
        <div
          key={i}
          className="aspect-square bg-base-100 rounded-xl border border-neutral-light flex flex-col p-2 min-h-[80px] sm:min-h-[100px]"
        >
          <div className="h-4 w-6 bg-base-300/50 rounded-md" />
          <div className="mt-auto flex gap-1 justify-center py-1">
            <div className="w-2 h-2 rounded-full bg-base-300/50" />
            <div className="w-2 h-2 rounded-full bg-base-300/50" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default function AppointmentsPage() {
  const { t, i18n } = useTranslation(['appointments', 'common', 'subscription']);
  const isRtl = i18n.language?.startsWith('ar');
  const navigate = useNavigate();

  const { isStarter, getLimit, openUpgradeModal } = usePlan();
  const maxActiveAppointments = getLimit('maxActiveAppointments');
  const { data: subData } = useMySubscription(Boolean(maxActiveAppointments !== null));
  const activeAppointmentsCount = subData?.usage?.activeAppointments ?? 0;

  const [dateRange, setDateRange] = useState({ start: null, end: null });
  const [clinicFilter, setClinicFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [conflictError, setConflictError] = useState('');
  const [defaultDate, setDefaultDate] = useState('');
  const [defaultStartTime, setDefaultStartTime] = useState('09:00');
  const [defaultEndTime, setDefaultEndTime] = useState('09:30');
  const [currentView, setCurrentView] = useState('dayGridMonth');

  const {
    data: appointments = [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAppointments(dateRange.start, dateRange.end, clinicFilter);

  const { data: clinicsData } = useClinics();
  const clinics = useMemo(
    () => (Array.isArray(clinicsData) ? clinicsData : clinicsData?.clinics || []),
    [clinicsData]
  );

  const createMutation = useCreateAppointment();
  const createPatientMutation = useCreatePatient();

  // Transform appointments into FullCalendar events
  const events = useMemo(() => {
    if (currentView === 'dayGridMonth') {
      const byDate = {};
      appointments.forEach((apt) => {
        const dateStr = toLocalDateString(apt.date);
        if (!byDate[dateStr]) byDate[dateStr] = [];
        byDate[dateStr].push(apt);
      });

      return Object.entries(byDate).map(([dateStr, apts]) => {
        const activeApts = apts.filter((a) => a.status !== 'cancelled' && a.status !== 'no-show');
        return {
          id: `day-${dateStr}`,
          start: dateStr,
          allDay: true,
          display: 'background',
          backgroundColor: EVENT_COLORS.todayBg,
          extendedProps: { count: activeApts.length, appointments: apts },
        };
      });
    }

    const localTodayStr = toLocalDateString(new Date());
    return appointments
      .filter((a) => a.status !== 'cancelled' && a.status !== 'no-show')
      .map((apt) => {
        const dateStr = toLocalDateString(apt.date);
        const isPast = dateStr < localTodayStr || (dateStr === localTodayStr && apt.status === 'completed');
        const typeLabel = apt.type ? t(`types.${apt.type}`, apt.type) : t('apptShort');
        const color = isPast ? EVENT_COLORS.past : EVENT_COLORS.future;
        return {
          id: apt._id,
          title: `${apt.patient_id?.name || t('unknownPatient')} (${typeLabel})`,
          start: `${dateStr}T${apt.startTime}:00`,
          end: `${dateStr}T${apt.endTime}:00`,
          backgroundColor: color,
          borderColor: color,
          extendedProps: { isIndividual: true, appointment: apt },
        };
      });
  }, [appointments, currentView, t]);

  const dayCellContent = useCallback(
    (arg) => {
      if (arg.view.type !== 'dayGridMonth') return undefined;
      const localDateStr = toLocalDateString(arg.date);
      const dayApts = appointments.filter((apt) => toLocalDateString(apt.date) === localDateStr);
      const activeApts = dayApts.filter((a) => a.status !== 'cancelled' && a.status !== 'no-show');

      const localTodayStr = toLocalDateString(new Date());
      const isPast = localDateStr < localTodayStr;
      const dotColor = isPast ? EVENT_COLORS.past : EVENT_COLORS.future;

      return (
        <div className="flex flex-col items-center gap-1 w-full">
          <span className="fc-daygrid-day-number">{arg.dayNumberText}</span>
          {activeApts.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap justify-center tabular-nums">
              {activeApts.length <= 3 ? (
                activeApts.map((_, i) => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                ))
              ) : (
                <>
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: dotColor }} />
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: dotColor }} />
                  <span className="text-[10px] font-bold" style={{ color: dotColor }}>
                    +{activeApts.length - 2}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      );
    },
    [appointments]
  );

  const handleDatesSet = useCallback((dateInfo) => {
    setDateRange({ start: dateInfo.startStr, end: dateInfo.endStr });
    setCurrentView(dateInfo.view.type);
  }, []);

  const checkQuotaBeforeOpen = useCallback(() => {
    if (
      isStarter &&
      maxActiveAppointments !== null &&
      subData?.usage &&
      activeAppointmentsCount >= maxActiveAppointments
    ) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'maxActiveAppointments',
        quotaInfo: { current: activeAppointmentsCount, limit: maxActiveAppointments },
      });
      return false;
    }
    return true;
  }, [isStarter, maxActiveAppointments, subData, activeAppointmentsCount, openUpgradeModal]);

  const handleDateClick = useCallback(
    (info) => {
      if (currentView === 'dayGridMonth') {
        navigate(`/appointments/day/${info.dateStr}`);
      } else {
        if (!checkQuotaBeforeOpen()) return;
        const localDateStr = toLocalDateString(info.date);
        const hours = String(info.date.getHours()).padStart(2, '0');
        const minutes = String(info.date.getMinutes()).padStart(2, '0');
        const startTimeStr = `${hours}:${minutes}`;

        const endDate = new Date(info.date.getTime() + 30 * 60000);
        const endHours = String(endDate.getHours()).padStart(2, '0');
        const endMinutes = String(endDate.getMinutes()).padStart(2, '0');
        const endTimeStr = `${endHours}:${endMinutes}`;

        setConflictError('');
        setDefaultDate(localDateStr);
        setDefaultStartTime(startTimeStr);
        setDefaultEndTime(endTimeStr);
        setModalOpen(true);
      }
    },
    [navigate, currentView, checkQuotaBeforeOpen]
  );

  const handleEventClick = useCallback(
    (info) => {
      if (info.event.extendedProps.isIndividual) {
        const apt = info.event.extendedProps.appointment;
        const dateStr = toLocalDateString(apt.date);
        navigate(`/appointments/day/${dateStr}`);
      }
    },
    [navigate]
  );

  const handleSubmit = (data) => {
    setConflictError('');
    createMutation.mutate(data, {
      onSuccess: () => {
        toast.success(t('toast.created'));
        setConflictError('');
        setModalOpen(false);
      },
      onError: (err) => {
        const msg = err?.response?.data?.message || t('toast.bookError');
        if (err?.response?.status === 409) {
          setConflictError(msg);
        } else if (err?.response?.status !== 403) {
          toast.error(msg);
        }
      },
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

  const openNewModal = () => {
    if (!checkQuotaBeforeOpen()) return;
    setConflictError('');
    setDefaultDate(toLocalDateString(new Date()));
    setDefaultStartTime('09:00');
    setDefaultEndTime('09:30');
    setModalOpen(true);
  };

  if (isError) {
    return <ErrorState error={error} refetch={refetch} />;
  }

  return (
    <div className="space-y-5 sm:space-y-6 pb-8">
      {/* Header */}
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        icon={CalendarDays}
        actionComponent={
          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {maxActiveAppointments !== null && subData?.usage && (
              <div className="self-start sm:self-auto">
                <QuotaMeterPill
                  label={t('subscription:gates.quotaAppointments', {
                    current: activeAppointmentsCount,
                    limit: maxActiveAppointments,
                  })}
                  current={activeAppointmentsCount}
                  limit={maxActiveAppointments}
                  featureKey="maxActiveAppointments"
                  requiredPlan="pro"
                />
              </div>
            )}

            {clinics.length > 1 && (
              <select
                value={clinicFilter}
                onChange={(e) => setClinicFilter(e.target.value)}
                className="select select-bordered border-neutral-light bg-base-200 select-sm h-10 text-sm min-w-[140px] rounded-xl"
              >
                <option value="">{t('allClinics')}</option>
                {clinics.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={openNewModal}
              className="btn bg-primary hover:bg-primary/90 text-primary-content font-bold border-0 shadow-sm rounded-xl px-5 h-10 min-h-0"
            >
              <Plus size={16} /> <span>{t('actions.newAppointment')}</span>
            </button>
          </div>
        }
      />

      {/* Status Legend */}
      <div className="flex flex-wrap gap-4">
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: EVENT_COLORS.past }} />
          <span className="text-xs font-medium text-base-content/65">{t('legend.past')}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: EVENT_COLORS.future }} />
          <span className="text-xs font-medium text-base-content/65">{t('legend.upcoming')}</span>
        </div>
      </div>

      <Motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="p-3 sm:p-5 overflow-hidden relative min-h-[400px]">
          {isLoading ? (
            <CalendarSkeleton />
          ) : (
            <>
              {isFetching && (
                <div className="absolute inset-0 bg-base-100/15 backdrop-blur-[1px] z-10 rounded-xl animate-pulse pointer-events-none" />
              )}

              <FullCalendar
                plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                initialView="dayGridMonth"
                locale={isRtl ? arLocale : 'en'}
                direction={isRtl ? 'rtl' : 'ltr'}
                headerToolbar={{
                  left: 'prev,next today',
                  center: 'title',
                  right: 'dayGridMonth,timeGridWeek,timeGridDay',
                }}
                events={events}
                datesSet={handleDatesSet}
                dateClick={handleDateClick}
                eventClick={handleEventClick}
                dayCellContent={dayCellContent}
                height="auto"
                firstDay={6}
                dayMaxEvents={0}
                fixedWeekCount={false}
                slotMinTime="08:00:00"
                slotMaxTime="23:00:00"
                allDaySlot={false}
              />
            </>
          )}
        </Card>
      </Motion.div>

      {/* Booking Modal */}
      <AppointmentModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setConflictError('');
        }}
        onSubmit={handleSubmit}
        defaultDate={defaultDate}
        defaultStartTime={defaultStartTime}
        defaultEndTime={defaultEndTime}
        conflictError={conflictError}
        isSubmitting={createMutation.isPending}
        isCreatingPatient={createPatientMutation.isPending}
        onCreatePatient={handleCreatePatient}
      />
    </div>
  );
}
