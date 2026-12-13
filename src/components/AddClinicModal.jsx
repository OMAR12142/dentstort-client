import { useState, useMemo } from 'react';
import { motion as Motion } from 'framer-motion';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  Trash2,
  Plus,
  Copy,
  AlertCircle,
  Building2,
  MapPin,
  Percent,
  DollarSign,
  CalendarDays,
} from 'lucide-react';
import Modal from './Modal';
import { PlanLockPill } from './subscription/PlanTeaserGate';
import { usePlan } from '../hooks/usePlan';
import { useCreateClinic, useUpdateClinic } from '../hooks/useClinics';
import {
  useCreateFixedSalary,
  useUpdateFixedSalary,
  useDeleteFixedSalary,
} from '../hooks/useFixedSalary';

const daysOfWeek = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

function parseShiftMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string' || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function validateShifts(shifts, t) {
  const rowErrors = {};
  const byDay = {};

  shifts.forEach((shift, idx) => {
    const start = parseShiftMinutes(shift.start_time);
    const end = parseShiftMinutes(shift.end_time);

    if (start === null || end === null) {
      rowErrors[idx] = t('validation.shiftTimeRequired');
      return;
    }
    if (end <= start) {
      rowErrors[idx] = t('validation.shiftEndAfterStart');
      return;
    }

    const dayKey = shift.day || 'Saturday';
    if (!byDay[dayKey]) byDay[dayKey] = [];
    for (const prev of byDay[dayKey]) {
      if (start < prev.end && prev.start < end) {
        const dayLabel = t(`days.${dayKey.toLowerCase()}`, dayKey);
        rowErrors[idx] = t('validation.shiftOverlap', { day: dayLabel });
        if (!rowErrors[prev.idx]) {
          rowErrors[prev.idx] = t('validation.shiftOverlap', { day: dayLabel });
        }
        break;
      }
    }
    byDay[dayKey].push({ idx, start, end });
  });

  return rowErrors;
}

export default function AddClinicModal({ open, onClose, clinic = null, fixedSalary = null }) {
  const { t } = useTranslation(['clinics', 'common']);

  return (
    <Modal open={open} onClose={onClose} title={clinic ? t('editClinic') : t('addClinic')} size="lg">
      {open && (
        <AddClinicForm
          key={`${clinic?._id || 'new'}-${fixedSalary?._id || 'none'}`}
          onClose={onClose}
          clinic={clinic}
          fixedSalary={fixedSalary}
        />
      )}
    </Modal>
  );
}

function AddClinicForm({ onClose, clinic, fixedSalary }) {
  const { t } = useTranslation(['clinics', 'common']);
  const { can, openUpgradeModal } = usePlan();
  const canFinancial = can('allowFinancialAnalytics');

  const { mutateAsync: createClinicAsync, isPending: isCreating } = useCreateClinic();
  const { mutateAsync: updateClinicAsync, isPending: isUpdating } = useUpdateClinic();
  const { mutateAsync: createFixedSalaryAsync } = useCreateFixedSalary();
  const { mutateAsync: updateFixedSalaryAsync } = useUpdateFixedSalary();
  const { mutateAsync: deleteFixedSalaryAsync } = useDeleteFixedSalary();

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t('validation.nameRequired')),
        address: z.string().trim().optional(),
        default_commission_percentage: z.coerce
          .number({ invalid_type_error: t('validation.commissionRequired') })
          .min(0, t('validation.commissionRange'))
          .max(100, t('validation.commissionRange')),
      }),
    [t]
  );

  const isPending = isCreating || isUpdating;

  const [errors, setErrors] = useState({});
  const [shiftErrors, setShiftErrors] = useState({});
  const [formData, setFormData] = useState(() => ({
    name: clinic?.name || '',
    address: clinic?.address || '',
    default_commission_percentage: clinic?.default_commission_percentage ?? '',
  }));
  const [workingDays, setWorkingDays] = useState(() =>
    Array.isArray(clinic?.working_days)
      ? clinic.working_days.map((s) => ({
          day: s.day || 'Saturday',
          start_time: s.start_time || '10:00',
          end_time: s.end_time || '18:00',
        }))
      : []
  );
  const [hasFixedSalary, setHasFixedSalary] = useState(() => Boolean(fixedSalary));
  const [fixedSalaryAmount, setFixedSalaryAmount] = useState(() =>
    fixedSalary?.amount !== undefined && fixedSalary?.amount !== null ? String(fixedSalary.amount) : ''
  );
  const [fixedSalaryDay, setFixedSalaryDay] = useState(() =>
    fixedSalary?.salary_day !== undefined && fixedSalary?.salary_day !== null
      ? String(fixedSalary.salary_day)
      : ''
  );

  const commissionNum = Number(formData.default_commission_percentage);
  const hasValidCommission =
    formData.default_commission_percentage !== '' &&
    Number.isFinite(commissionNum) &&
    commissionNum >= 0 &&
    commissionNum <= 100;

  const clearError = (field) => {
    if (errors[field]) setErrors((p) => ({ ...p, [field]: undefined }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    clearError(name);
  };

  const handleAddShift = () => {
    setShiftErrors({});
    const used = new Set(workingDays.map((s) => s.day));
    const nextDay = daysOfWeek.find((d) => !used.has(d)) || 'Saturday';
    setWorkingDays((prev) => [...prev, { day: nextDay, start_time: '10:00', end_time: '18:00' }]);
  };

  const handleDuplicateShift = (index) => {
    const source = workingDays[index];
    if (!source) return;
    setShiftErrors({});
    const used = new Set(workingDays.map((s) => s.day));
    const startIdx = daysOfWeek.indexOf(source.day);
    let nextDay = null;
    for (let offset = 1; offset <= daysOfWeek.length; offset += 1) {
      const candidate = daysOfWeek[(Math.max(0, startIdx) + offset) % daysOfWeek.length];
      if (!used.has(candidate)) {
        nextDay = candidate;
        break;
      }
    }
    if (!nextDay) {
      nextDay = daysOfWeek[(Math.max(0, startIdx) + 1) % daysOfWeek.length];
    }
    setWorkingDays((prev) => [
      ...prev.slice(0, index + 1),
      { day: nextDay, start_time: source.start_time, end_time: source.end_time },
      ...prev.slice(index + 1),
    ]);
  };

  const handleRemoveShift = (index) => {
    setShiftErrors({});
    setWorkingDays((prev) => prev.filter((_, i) => i !== index));
  };

  const handleShiftChange = (index, field, value) => {
    setShiftErrors({});
    setWorkingDays((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = schema.safeParse(formData);
    const errs = {};
    if (!result.success) {
      result.error.issues.forEach((i) => {
        errs[i.path[0]] = i.message;
      });
    }

    if (canFinancial && hasFixedSalary) {
      const amt = Number(fixedSalaryAmount);
      if (!fixedSalaryAmount || Number.isNaN(amt) || amt <= 0) {
        errs.fixedSalaryAmount = t('validation.validAmountRequired');
      }
      const day = Number(fixedSalaryDay);
      if (!fixedSalaryDay || Number.isNaN(day) || day < 1 || day > 28) {
        errs.fixedSalaryDay = t('validation.dayBetween1And28');
      }
    }

    const nextShiftErrors = validateShifts(workingDays, t);

    if (Object.keys(errs).length > 0 || Object.keys(nextShiftErrors).length > 0) {
      setErrors(errs);
      setShiftErrors(nextShiftErrors);
      return;
    }

    const payload = {
      ...result.data,
      working_days: workingDays,
    };

    try {
      let savedClinic;
      if (clinic) {
        savedClinic = await updateClinicAsync({ id: clinic._id, ...payload });
      } else {
        savedClinic = await createClinicAsync(payload);
      }

      const clinicId = savedClinic?._id || clinic?._id;

      if (canFinancial) {
        if (hasFixedSalary && fixedSalaryAmount && fixedSalaryDay) {
          if (fixedSalary) {
            await updateFixedSalaryAsync({
              id: fixedSalary._id,
              data: { amount: Number(fixedSalaryAmount), salary_day: Number(fixedSalaryDay) },
            });
          } else if (clinicId) {
            await createFixedSalaryAsync({
              clinic_id: clinicId,
              amount: Number(fixedSalaryAmount),
              salary_day: Number(fixedSalaryDay),
            });
          }
        } else if (!hasFixedSalary && fixedSalary) {
          await deleteFixedSalaryAsync(fixedSalary._id);
        }
      }

      onClose();
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          t(clinic ? 'toast.updateError' : 'toast.createError')
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Clinic Name */}
      <Motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
          <Building2 size={14} className="text-primary" />
          {t('fields.clinicName')} <span className="text-error">*</span>
        </label>
        <input
          name="name"
          value={formData.name}
          onChange={handleInputChange}
          className={`input input-bordered w-full rounded-xl bg-base-100 focus:border-primary focus:outline-none transition-colors ${
            errors.name ? 'border-error focus:border-error' : 'border-neutral-light'
          }`}
          placeholder={t('fields.namePlaceholder')}
        />
        {errors.name && (
          <div className="flex items-center gap-1.5 text-xs text-error mt-1.5">
            <AlertCircle size={14} />
            {errors.name}
          </div>
        )}
      </Motion.div>

      {/* Address */}
      <Motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 }}>
        <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
          <MapPin size={14} className="text-primary/70" />
          {t('fields.address')}
        </label>
        <input
          name="address"
          value={formData.address}
          onChange={handleInputChange}
          className="input input-bordered border-neutral-light w-full rounded-xl bg-base-100 focus:border-primary focus:outline-none transition-colors"
          placeholder={t('fields.addressPlaceholder')}
        />
      </Motion.div>

      {/* Commission */}
      <Motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
        <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
          <Percent size={14} className="text-primary/70" />
          {t('fields.commissionPercentage')} <span className="text-error">*</span>
        </label>
        <input
          name="default_commission_percentage"
          type="number"
          min="0"
          max="100"
          step="0.5"
          value={formData.default_commission_percentage}
          onChange={handleInputChange}
          className={`input input-bordered w-full rounded-xl bg-base-100 tabular-nums focus:border-primary focus:outline-none transition-colors ${
            errors.default_commission_percentage ? 'border-error focus:border-error' : 'border-neutral-light'
          }`}
          placeholder="40"
        />
        <p className="text-[11px] text-base-content/60 mt-1 tabular-nums">
          {hasValidCommission
            ? t('fields.commissionSplit', {
                clinic: 100 - commissionNum,
                doctor: commissionNum,
              })
            : t('form.commissionHelp')}
        </p>
        {errors.default_commission_percentage && (
          <div className="flex items-center gap-1.5 text-xs text-error mt-1">
            <AlertCircle size={14} />
            {errors.default_commission_percentage}
          </div>
        )}
      </Motion.div>

      {/* Fixed Salary Section (Visibly gated on Starter) */}
      <Motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-base-100 p-3.5 rounded-xl border border-neutral-light"
      >
        {!canFinancial ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowFinancialAnalytics' });
            }}
            className="w-full flex items-center justify-between gap-3 text-start cursor-pointer group"
          >
            <span className="text-sm font-bold text-base-content/75 group-hover:text-primary transition-colors">
              {t('actions.unlockFixedSalary')}
            </span>
            <PlanLockPill requiredPlan="pro" />
          </button>
        ) : (
          <>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                className="checkbox checkbox-sm checkbox-primary"
                checked={hasFixedSalary}
                onChange={(e) => setHasFixedSalary(e.target.checked)}
              />
              <span className="text-sm font-bold text-base-content">{t('fields.addFixedSalary')}</span>
            </label>

            {hasFixedSalary && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-neutral-light">
                <div>
                  <label className="label text-xs font-semibold text-base-content/80 flex items-center gap-1.5 pt-0">
                    <DollarSign size={12} className="text-success" /> {t('fields.amountEgp')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={fixedSalaryAmount}
                    onChange={(e) => {
                      setFixedSalaryAmount(e.target.value);
                      clearError('fixedSalaryAmount');
                    }}
                    className={`input input-sm input-bordered w-full rounded-lg bg-base-200 tabular-nums focus:border-primary focus:outline-none ${
                      errors.fixedSalaryAmount ? 'border-error' : 'border-neutral-light'
                    }`}
                    placeholder="5000"
                  />
                  {errors.fixedSalaryAmount && (
                    <div className="flex items-center gap-1.5 text-[11px] text-error mt-1">
                      <AlertCircle size={11} />
                      {errors.fixedSalaryAmount}
                    </div>
                  )}
                </div>
                <div>
                  <label className="label text-xs font-semibold text-base-content/80 flex items-center gap-1.5 pt-0">
                    <CalendarDays size={12} className="text-primary" /> {t('fields.salaryDay')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="28"
                    value={fixedSalaryDay}
                    onChange={(e) => {
                      setFixedSalaryDay(e.target.value);
                      clearError('fixedSalaryDay');
                    }}
                    className={`input input-sm input-bordered w-full rounded-lg bg-base-200 tabular-nums focus:border-primary focus:outline-none ${
                      errors.fixedSalaryDay ? 'border-error' : 'border-neutral-light'
                    }`}
                    placeholder="10"
                  />
                  {errors.fixedSalaryDay && (
                    <div className="flex items-center gap-1.5 text-[11px] text-error mt-1">
                      <AlertCircle size={11} />
                      {errors.fixedSalaryDay}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </Motion.div>

      {/* Working Days Section */}
      <Motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12 }}
        className="border-t border-neutral-light pt-4"
      >
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <label className="text-sm font-semibold text-base-content/80">
            {t('fields.workingDays')} <span className="text-xs text-base-content/50">{t('optional')}</span>
          </label>
          <button
            type="button"
            onClick={handleAddShift}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 rounded-xl transition-colors cursor-pointer"
          >
            <Plus size={14} />
            {t('actions.addDayShift')}
          </button>
        </div>

        {workingDays.length === 0 ? (
          <p className="text-xs text-base-content/60">{t('messages.noWorkingDays')}</p>
        ) : (
          <div className="space-y-2.5">
            {workingDays.map((shift, idx) => (
              <div
                key={`${shift.day}-${idx}`}
                className={`p-3 rounded-xl bg-base-100 border space-y-2 transition-colors ${
                  shiftErrors[idx] ? 'border-error/60' : 'border-neutral-light'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <select
                    value={shift.day}
                    onChange={(e) => handleShiftChange(idx, 'day', e.target.value)}
                    className="select select-bordered border-neutral-light select-sm rounded-lg w-full sm:w-36 bg-base-200 focus:border-primary focus:outline-none"
                  >
                    {daysOfWeek.map((day) => (
                      <option key={day} value={day}>
                        {t(`days.${day.toLowerCase()}`, day)}
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 flex-1" dir="ltr">
                    <input
                      type="time"
                      value={shift.start_time}
                      onChange={(e) => handleShiftChange(idx, 'start_time', e.target.value)}
                      className="input input-bordered border-neutral-light input-sm rounded-lg w-full bg-base-200 tabular-nums focus:border-primary focus:outline-none"
                    />
                    <span className="text-xs font-medium text-base-content/50 text-center">
                      {t('to')}
                    </span>
                    <input
                      type="time"
                      value={shift.end_time}
                      onChange={(e) => handleShiftChange(idx, 'end_time', e.target.value)}
                      className="input input-bordered border-neutral-light input-sm rounded-lg w-full bg-base-200 tabular-nums focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDuplicateShift(idx)}
                      className="p-2 text-base-content/50 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                      title={t('actions.duplicateShift')}
                      aria-label={t('actions.duplicateShift')}
                    >
                      <Copy size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveShift(idx)}
                      className="p-2 text-base-content/50 hover:text-error hover:bg-error/10 rounded-lg transition-colors cursor-pointer"
                      title={t('actions.removeShift')}
                      aria-label={t('actions.removeShift')}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {shiftErrors[idx] && (
                  <div className="flex items-center gap-1.5 text-xs text-error">
                    <AlertCircle size={13} className="shrink-0" />
                    <span>{shiftErrors[idx]}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Motion.div>

      {/* Buttons */}
      <div className="flex gap-3 pt-4 border-t border-neutral-light">
        <button type="button" onClick={onClose} className="btn btn-ghost border border-neutral-light rounded-xl flex-1">
          {t('common:actions.cancel')}
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="btn rounded-xl text-primary-content border-0 bg-primary hover:bg-primary/90 flex-1"
        >
          {isPending ? (
            <span className="loading loading-spinner loading-sm" />
          ) : clinic ? (
            t('actions.saveChanges')
          ) : (
            t('actions.saveClinic')
          )}
        </button>
      </div>
    </form>
  );
}
