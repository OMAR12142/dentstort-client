import { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Search,
  Plus,
  AlertTriangle,
  Clock,
  User,
  Building2,
  FileText,
  Tag,
  Loader2,
} from 'lucide-react';
import { usePatients } from '../hooks/usePatients';
import { useClinics } from '../hooks/useClinics';
import { toLocalDateString, parseLocalDate } from '../utils/dateUtils';
import Modal from './Modal';

const APPOINTMENT_TYPES = ['consultation', 'follow-up', 'procedure', 'emergency', 'other'];
const STATUS_OPTIONS = ['scheduled', 'confirmed', 'completed', 'cancelled', 'no-show'];
const DURATION_PRESETS = [15, 30, 45, 60];
const JS_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function toMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string' || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function minutesToHHMM(totalMinutes) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export default function AppointmentModal({
  open,
  onClose,
  onSubmit,
  appointment = null,
  defaultDate = '',
  defaultStartTime = '',
  defaultEndTime = '',
  defaultPatientId = '',
  defaultPatientName = '',
  defaultClinicId = '',
  conflictError = '',
  isSubmitting = false,
  isCreatingPatient = false,
  onCreatePatient,
}) {
  const { t } = useTranslation(['appointments', 'common']);
  const isEditing = Boolean(appointment);
  const modalKey =
    appointment?._id ||
    `${defaultPatientId}-${defaultClinicId}-${defaultDate || 'new'}-${defaultStartTime}-${defaultEndTime}`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? t('editAppointment') : t('actions.newAppointment')}
      size="md"
    >
      {open && (
        <AppointmentForm
          key={modalKey}
          onClose={onClose}
          onSubmit={onSubmit}
          appointment={appointment}
          defaultDate={defaultDate}
          defaultStartTime={defaultStartTime}
          defaultEndTime={defaultEndTime}
          defaultPatientId={defaultPatientId}
          defaultPatientName={defaultPatientName}
          defaultClinicId={defaultClinicId}
          conflictError={conflictError}
          isSubmitting={isSubmitting}
          isCreatingPatient={isCreatingPatient}
          onCreatePatient={onCreatePatient}
        />
      )}
    </Modal>
  );
}

function AppointmentForm({
  onClose,
  onSubmit,
  appointment,
  defaultDate,
  defaultStartTime,
  defaultEndTime,
  defaultPatientId,
  defaultPatientName,
  defaultClinicId,
  conflictError,
  isSubmitting,
  isCreatingPatient,
  onCreatePatient,
}) {
  const { t, i18n } = useTranslation(['appointments', 'common']);
  const isRtl = i18n.language?.startsWith('ar');
  const isEditing = Boolean(appointment);

  const { data: clinicsData } = useClinics();
  const clinics = useMemo(
    () => (Array.isArray(clinicsData) ? clinicsData : clinicsData?.clinics || []),
    [clinicsData]
  );

  const [patientId, setPatientId] = useState(
    () => appointment?.patient_id?._id || appointment?.patient_id || defaultPatientId || ''
  );
  const [selectedClinicOverride, setSelectedClinicOverride] = useState(() =>
    appointment
      ? appointment.clinic_id?._id || appointment.clinic_id || ''
      : defaultClinicId || null
  );
  const [date, setDate] = useState(() =>
    appointment?.date ? toLocalDateString(appointment.date) : defaultDate || toLocalDateString(new Date())
  );
  const [startTime, setStartTime] = useState(
    () => appointment?.startTime || defaultStartTime || '09:00'
  );
  const [endTime, setEndTime] = useState(
    () => appointment?.endTime || defaultEndTime || '09:30'
  );
  const [type, setType] = useState(() => appointment?.type || 'consultation');
  const [status, setStatus] = useState(() => appointment?.status || 'scheduled');
  const [notes, setNotes] = useState(() => appointment?.notes || '');
  const [patientSearch, setPatientSearch] = useState(
    () => appointment?.patient_id?.name || defaultPatientName || ''
  );
  const [debouncedSearch, setDebouncedSearch] = useState(
    () => appointment?.patient_id?.name || defaultPatientName || ''
  );
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [showNewPatientForm, setShowNewPatientForm] = useState(false);
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('');

  const dropdownRef = useRef(null);

  // Auto-select sole clinic if user hasn't picked one yet
  const clinicId =
    selectedClinicOverride !== null
      ? selectedClinicOverride
      : clinics.length === 1
        ? clinics[0]._id
        : '';

  // Debounce patient search (250ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(patientSearch);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [patientSearch]);

  // Close patient search dropdown on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowPatientDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const { data: patientsData } = usePatients({ search: debouncedSearch, limit: 8 });
  const patients = patientsData?.patients || [];

  const startMin = toMinutes(startTime);
  const endMin = toMinutes(endTime);
  const isTimeOrderInvalid = startMin !== null && endMin !== null && endMin <= startMin;
  const activeDuration =
    startMin !== null && endMin !== null && endMin > startMin ? endMin - startMin : null;

  // Non-blocking clinic shift check
  const shiftWarning = useMemo(() => {
    if (!clinicId || !date) return null;
    const clinic = clinics.find((c) => c._id === clinicId);
    if (!clinic || !Array.isArray(clinic.working_days) || clinic.working_days.length === 0) {
      return null;
    }

    const weekday = JS_DAYS[parseLocalDate(date).getDay()];
    const dayShifts = clinic.working_days.filter((s) => s.day === weekday);

    if (dayShifts.length === 0) {
      return t('shiftWarning.noShift', {
        clinic: clinic.name,
        day: t(`days.${weekday.toLowerCase()}`, weekday),
      });
    }

    if (startMin !== null && endMin !== null && !isTimeOrderInvalid) {
      const fitsAnyShift = dayShifts.some((s) => {
        const sMin = toMinutes(s.start_time);
        const eMin = toMinutes(s.end_time);
        return sMin !== null && eMin !== null && startMin >= sMin && endMin <= eMin;
      });
      if (!fitsAnyShift) {
        const hoursStr = dayShifts.map((s) => `${s.start_time}–${s.end_time}`).join(', ');
        return t('shiftWarning.outsideHours', { clinic: clinic.name, hours: hoursStr });
      }
    }

    return null;
  }, [clinicId, date, clinics, startMin, endMin, isTimeOrderInvalid, t]);

  const handleApplyDuration = (mins) => {
    const baseStart = startMin !== null ? startMin : 9 * 60;
    if (startMin === null) {
      setStartTime(minutesToHHMM(baseStart));
    }
    setEndTime(minutesToHHMM(baseStart + mins));
  };

  const handleSelectPatient = (patient) => {
    setPatientId(patient._id);
    setPatientSearch(patient.name);
    setShowPatientDropdown(false);

    if (patient.clinic_id) {
      const pClinicId = typeof patient.clinic_id === 'object' ? patient.clinic_id._id : patient.clinic_id;
      if (clinics.some((c) => c._id === pClinicId)) {
        setSelectedClinicOverride(pClinicId);
      }
    }
  };

  const handleCreateNewPatient = () => {
    if (onCreatePatient && newPatientName.trim() && !isCreatingPatient) {
      onCreatePatient(
        {
          name: newPatientName.trim(),
          phone: newPatientPhone.trim(),
          clinic_id: clinicId,
        },
        (created) => {
          setPatientId(created._id);
          setPatientSearch(created.name);
          setShowNewPatientForm(false);
          setNewPatientName('');
          setNewPatientPhone('');
        }
      );
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isTimeOrderInvalid) return;
    onSubmit({
      ...(appointment?._id ? { id: appointment._id } : {}),
      patient_id: patientId,
      clinic_id: clinicId,
      date,
      startTime,
      endTime,
      type,
      status,
      notes,
    });
  };

  const canSubmit =
    Boolean(patientId && clinicId && date && startTime && endTime && !isTimeOrderInvalid && !isSubmitting);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Conflict Warning (409) */}
      {conflictError && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-error/10 border border-error/25 text-error">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <p className="text-sm font-medium">{conflictError}</p>
        </div>
      )}

      {/* Patient Selection */}
      <div className="space-y-1.5" ref={dropdownRef}>
        <label className="text-sm font-semibold text-base-content flex items-center gap-1.5">
          <User size={14} className="text-primary" /> {t('fields.patient')} <span className="text-error">*</span>
        </label>

        {!showNewPatientForm ? (
          <div className="relative">
            <div className="relative">
              <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-base-content/40 pointer-events-none" />
              <input
                type="text"
                value={patientSearch}
                onChange={(e) => {
                  setPatientSearch(e.target.value);
                  setPatientId('');
                  setShowPatientDropdown(true);
                }}
                onFocus={() => setShowPatientDropdown(true)}
                placeholder={t('actions.searchPatients')}
                className="input input-bordered border-neutral-light bg-base-100 rounded-xl w-full ps-10 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            {showPatientDropdown && patientSearch && (
              <div className="absolute z-50 top-full mt-1 w-full bg-base-200 border border-neutral-light rounded-xl shadow-xl max-h-48 overflow-y-auto">
                {patients.length === 0 ? (
                  <div className="p-3 text-center text-sm text-base-content/50">{t('messages.noPatientsFound')}</div>
                ) : (
                  patients.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => handleSelectPatient(p)}
                      className={`w-full text-start px-4 py-2.5 text-sm hover:bg-base-100 transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        patientId === p._id ? 'bg-primary/10 text-primary font-semibold' : 'text-base-content'
                      }`}
                    >
                      <span className="truncate">{p.name}</span>
                      {p.phone && (
                        <span dir="ltr" className="text-xs text-base-content/50 tabular-nums shrink-0">
                          {p.phone}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowNewPatientForm(true)}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors cursor-pointer"
            >
              <Plus size={14} /> {t('actions.addNewPatient')}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5 p-3.5 rounded-xl bg-base-100 border border-neutral-light">
            <p className={`text-xs font-bold text-base-content/65 ${isRtl ? '' : 'uppercase tracking-wider'}`}>
              {t('fields.newPatient')}
            </p>
            <input
              type="text"
              value={newPatientName}
              onChange={(e) => setNewPatientName(e.target.value)}
              placeholder={t('fields.patientNameRequired')}
              className="input input-bordered border-neutral-light bg-base-200 rounded-lg w-full input-sm text-sm"
              autoFocus
            />
            <input
              type="text"
              value={newPatientPhone}
              onChange={(e) => setNewPatientPhone(e.target.value)}
              placeholder={t('fields.phoneOptional')}
              className="input input-bordered border-neutral-light bg-base-200 rounded-lg w-full input-sm text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCreateNewPatient}
                disabled={!newPatientName.trim() || isCreatingPatient}
                className="btn btn-sm btn-primary text-primary-content border-0 rounded-lg gap-1.5"
              >
                {isCreatingPatient && <Loader2 size={13} className="animate-spin" />}
                <span>{t('actions.createAndSelect')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowNewPatientForm(false)}
                disabled={isCreatingPatient}
                className="btn btn-sm btn-ghost rounded-lg"
              >
                {t('common:actions.cancel')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Clinic */}
      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-base-content flex items-center gap-1.5">
          <Building2 size={14} className="text-primary" /> {t('fields.clinic')} <span className="text-error">*</span>
        </label>
        <select
          value={clinicId}
          onChange={(e) => setSelectedClinicOverride(e.target.value)}
          className="select select-bordered border-neutral-light bg-base-100 rounded-xl w-full text-sm focus:border-primary focus:outline-none"
        >
          <option value="">{t('actions.selectClinic')}</option>
          {clinics.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>
      </div>

      {/* Date & Time Row (Mobile-safe grid-cols-1 sm:grid-cols-3) */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-base-content block">
              {t('fields.date')} <span className="text-error">*</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input input-bordered border-neutral-light bg-base-100 rounded-xl w-full text-sm tabular-nums focus:border-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:contents gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-base-content flex items-center gap-1">
                <Clock size={12} className="text-primary" /> {t('fields.start')} <span className="text-error">*</span>
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="input input-bordered border-neutral-light bg-base-100 rounded-xl w-full text-sm tabular-nums focus:border-primary focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-base-content flex items-center gap-1">
                <Clock size={12} className="text-primary" /> {t('fields.end')} <span className="text-error">*</span>
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={`input input-bordered bg-base-100 rounded-xl w-full text-sm tabular-nums focus:outline-none ${
                  isTimeOrderInvalid ? 'border-error focus:border-error' : 'border-neutral-light focus:border-primary'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Quick Duration Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-base-content/55 me-1">
            {t('fields.duration')}:
          </span>
          {DURATION_PRESETS.map((mins) => {
            const isSelected = activeDuration === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => handleApplyDuration(mins)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer tabular-nums ${
                  isSelected
                    ? 'bg-primary text-primary-content border-primary'
                    : 'bg-base-100 text-base-content/70 border-neutral-light hover:border-primary/40'
                }`}
              >
                {t('durationUnit', { mins })}
              </button>
            );
          })}
        </div>

        {/* Time Order Validation Error */}
        {isTimeOrderInvalid && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-error">
            <AlertTriangle size={13} className="shrink-0" />
            <span>{t('validation.endAfterStart')}</span>
          </div>
        )}

        {/* Non-blocking Clinic Shift Advisory */}
        {shiftWarning && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs">
            <Clock size={14} className="shrink-0 mt-0.5" />
            <span>{shiftWarning}</span>
          </div>
        )}
      </div>

      {/* Type & Status Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-base-content flex items-center gap-1.5">
            <Tag size={14} className="text-primary" /> {t('fields.type')}
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="select select-bordered border-neutral-light bg-base-100 rounded-xl w-full text-sm focus:border-primary focus:outline-none"
          >
            {APPOINTMENT_TYPES.map((val) => (
              <option key={val} value={val}>{t(`types.${val}`)}</option>
            ))}
          </select>
        </div>
        {isEditing && (
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-base-content">{t('fields.status')}</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="select select-bordered border-neutral-light bg-base-100 rounded-xl w-full text-sm focus:border-primary focus:outline-none"
            >
              {STATUS_OPTIONS.map((val) => (
                <option key={val} value={val}>{t(`statuses.${val}`)}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Notes */}
      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-base-content flex items-center gap-1.5">
          <FileText size={14} className="text-primary" /> {t('fields.notes')}
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('fields.preVisitNotes')}
          rows={2}
          className="textarea textarea-bordered border-neutral-light bg-base-100 rounded-xl w-full text-sm resize-none focus:border-primary focus:outline-none"
        />
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-3 pt-2 border-t border-neutral-light">
        <button
          type="button"
          onClick={onClose}
          className="btn btn-ghost border border-neutral-light rounded-xl"
          disabled={isSubmitting}
        >
          {t('common:actions.cancel')}
        </button>
        <button
          type="submit"
          className="btn btn-primary text-primary-content border-0 rounded-xl"
          disabled={!canSubmit}
        >
          {isSubmitting ? (
            <span className="loading loading-spinner loading-sm" />
          ) : isEditing ? (
            t('form.update')
          ) : (
            t('bookAppointment')
          )}
        </button>
      </div>
    </form>
  );
}
