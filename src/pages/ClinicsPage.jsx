import { useState, useMemo } from 'react';
import { motion as Motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  Building2,
  MapPin,
  Percent,
  Plus,
  Clock,
  Zap,
  Trash2,
  Pencil,
  CalendarCheck,
  Copy,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { useClinics, useDeleteClinic } from '../hooks/useClinics';
import {
  useFixedSalaries,
  useCreateFixedSalary,
  useUpdateFixedSalary,
  useDeleteFixedSalary,
} from '../hooks/useFixedSalary';
import { usePlan } from '../hooks/usePlan';
import { QuotaMeterPill, PlanLockPill } from '../components/subscription/PlanTeaserGate';
import { CardSkeleton } from '../components/Skeleton';
import Card from '../components/Card';
import AddClinicModal from '../components/AddClinicModal';
import Modal from '../components/Modal';
import PageHeader from '../components/common/PageHeader';

const jsDaysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const clinicalDayOrder = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

function parseShiftMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string' || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function isShiftActiveNow(startTime, endTime) {
  const start = parseShiftMinutes(startTime);
  const end = parseShiftMinutes(endTime);
  if (start === null || end === null) return false;
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  return cur >= start && cur <= end;
}

function groupWorkingDaysChronologically(workingDays = []) {
  const groups = new Map();
  workingDays.forEach((shift) => {
    const day = shift?.day || 'Saturday';
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(shift);
  });

  return Array.from(groups.entries())
    .sort(([a], [b]) => {
      const ia = clinicalDayOrder.indexOf(a);
      const ib = clinicalDayOrder.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .map(([day, shifts]) => ({
      day,
      shifts: [...shifts].sort((a, b) => (a.start_time || '').localeCompare(b.start_time || '')),
    }));
}

export default function ClinicsPage() {
  const { t, i18n } = useTranslation(['clinics', 'common', 'subscription']);
  const isRtl = i18n.language?.startsWith('ar');
  const numLocale = isRtl ? 'ar-EG' : 'en-US';
  const { can, getLimit, openUpgradeModal } = usePlan();
  const canFinancial = can('allowFinancialAnalytics');
  const maxClinics = getLimit('maxClinics');

  const formatTime = (timeStr) => {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const hour = parseInt(hours, 10);
    if (!Number.isFinite(hour)) return timeStr;
    const ampm = hour >= 12 ? t('common:time.pm') : t('common:time.am');
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const { data, isLoading } = useClinics();
  const { mutate: deleteClinic, isPending: isDeletingClinic } = useDeleteClinic();
  const { data: fixedSalaries } = useFixedSalaries({ enabled: canFinancial });
  const { mutate: createFixedSalary } = useCreateFixedSalary();
  const { mutate: updateFixedSalary } = useUpdateFixedSalary();
  const { mutate: deleteFixedSalary, isPending: isDeletingSalary } = useDeleteFixedSalary();

  const [showAdd, setShowAdd] = useState(false);
  const [clinicToEdit, setClinicToEdit] = useState(null);
  const [copiedClinicId, setCopiedClinicId] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const [editingSalaryClinicId, setEditingSalaryClinicId] = useState(null);
  const [salaryAmount, setSalaryAmount] = useState('');
  const [salaryDay, setSalaryDay] = useState('');

  const clinics = useMemo(
    () => (Array.isArray(data) ? data : data?.clinics || []),
    [data]
  );

  const todayName = jsDaysOfWeek[new Date().getDay()];
  const todaysShifts = useMemo(
    () =>
      clinics.filter((clinic) =>
        clinic.working_days?.some((shift) => shift.day === todayName)
      ),
    [clinics, todayName]
  );

  const handleCopyAddress = async (clinic) => {
    if (!clinic?.address) return;
    try {
      await navigator.clipboard.writeText(clinic.address);
      setCopiedClinicId(clinic._id);
      setTimeout(() => setCopiedClinicId(null), 1600);
    } catch {
      toast.error(clinic.address);
    }
  };

  const handleConfirmDelete = () => {
    if (!confirmTarget) return;
    if (confirmTarget.type === 'clinic') {
      deleteClinic(confirmTarget.clinic._id, {
        onSettled: () => setConfirmTarget(null),
      });
    } else if (confirmTarget.type === 'salary') {
      deleteFixedSalary(confirmTarget.fixedSalary._id, {
        onSettled: () => setConfirmTarget(null),
      });
    }
  };

  const isInlineSalaryInvalid =
    !salaryAmount ||
    Number(salaryAmount) <= 0 ||
    !salaryDay ||
    Number(salaryDay) < 1 ||
    Number(salaryDay) > 28;

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actionComponent={
          <div className="w-full sm:w-auto flex flex-col sm:flex-row sm:items-center gap-2.5">
            {maxClinics !== null && (
              <div className="self-start sm:self-auto">
                <QuotaMeterPill
                  label={t('subscription:gates.quotaClinics', {
                    current: clinics.length,
                    limit: maxClinics,
                  })}
                  current={clinics.length}
                  limit={maxClinics}
                  featureKey="maxClinics"
                  requiredPlan={maxClinics >= 3 ? 'elite' : 'pro'}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                if (maxClinics !== null && clinics.length >= maxClinics) {
                  openUpgradeModal({
                    defaultPlan: maxClinics >= 3 ? 'elite' : 'pro',
                    triggerFeature: 'maxClinics',
                    quotaInfo: { current: clinics.length, limit: maxClinics },
                  });
                  return;
                }
                setClinicToEdit(null);
                setShowAdd(true);
              }}
              className="btn w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-content font-bold border-0 shadow-sm rounded-xl px-5 h-10 min-h-0"
            >
              <Plus size={16} />
              <span>{t('addClinic')}</span>
            </button>
          </div>
        }
      />

      {/* Today's Shifts */}
      {!isLoading && clinics.length > 0 && (
        <Card className="p-4 sm:p-5 border-primary/25">
          <div className="flex items-center gap-2.5 mb-3.5">
            <div className="w-9 h-9 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
              <Zap size={18} />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-base-content">{t('todaysShifts')}</h2>
          </div>

          {todaysShifts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-5 text-center text-base-content/65 gap-2">
              <CalendarCheck size={28} className="text-primary/50" />
              <p className="text-sm font-medium">{t('noClinicShiftsToday')}</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {todaysShifts.map((clinic, idx) => {
                const todayShiftsForClinic = clinic.working_days.filter(
                  (shift) => shift.day === todayName
                );
                return todayShiftsForClinic.map((shift, shiftIdx) => {
                  const activeNow = isShiftActiveNow(shift.start_time, shift.end_time);
                  const isCopied = copiedClinicId === clinic._id;
                  return (
                    <Motion.div
                      key={`${clinic._id}-${shiftIdx}`}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: (idx + shiftIdx) * 0.04 }}
                      className={`bg-base-100 rounded-xl p-3.5 sm:p-4 border transition-all duration-200 ${
                        activeNow
                          ? 'border-emerald-500/40 ring-1 ring-emerald-500/15'
                          : 'border-neutral-light hover:border-primary/35'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-base-content break-words flex items-center gap-2">
                              <Building2 size={16} className="text-primary/70 shrink-0" />
                              <span>{clinic.name}</span>
                            </h3>
                            {activeNow && (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-[10px] font-extrabold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                {t('inShiftNow')}
                              </span>
                            )}
                          </div>

                          {clinic.address && (
                            <div className="flex items-center gap-1.5 mt-1.5 text-xs sm:text-sm text-base-content/70">
                              <MapPin size={13} className="shrink-0 text-primary/60" />
                              <span className="truncate">{clinic.address}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyAddress(clinic)}
                                title={isCopied ? t('actions.copied') : t('actions.copyAddress')}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-base-200 border border-neutral-light text-[10px] font-bold text-primary hover:border-primary transition-colors cursor-pointer shrink-0"
                              >
                                {isCopied ? <Check size={10} /> : <Copy size={10} />}
                                {isCopied && <span>{t('actions.copied')}</span>}
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 px-3.5 py-2 bg-primary/10 rounded-xl shrink-0 w-fit border border-primary/15">
                          <Clock size={14} className="text-primary shrink-0" />
                          <span dir="ltr" className="text-xs sm:text-sm font-black text-primary tracking-tight tabular-nums whitespace-nowrap">
                            {formatTime(shift.start_time)} - {formatTime(shift.end_time)}
                          </span>
                        </div>
                      </div>
                    </Motion.div>
                  );
                });
              })}
            </div>
          )}
        </Card>
      )}

      {/* Clinics Grid */}
      {isLoading ? (
        <CardSkeleton count={6} />
      ) : clinics.length === 0 ? (
        <Card className="text-center py-16">
          <Building2 size={48} className="text-base-content/30 mx-auto mb-4" />
          <p className="text-base-content/70">{t('emptyClinicsText')}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {clinics.map((clinic, i) => {
            const pct = Number(clinic.default_commission_percentage ?? 0);
            const groupedDays = groupWorkingDaysChronologically(clinic.working_days || []);
            const fixedSalary = fixedSalaries?.find(
              (fs) => fs.clinic_id?._id === clinic._id || fs.clinic_id === clinic._id
            );
            const isCopied = copiedClinicId === clinic._id;

            return (
              <Motion.div
                key={clinic._id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <Card className="hover:border-primary/35 transition-all duration-200 group h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between mb-3.5 gap-2">
                      <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/15 transition-colors shrink-0">
                        <Building2 size={22} className="text-primary" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-full inline-flex items-center gap-1 tabular-nums">
                          <Percent size={12} />
                          {pct}%
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setClinicToEdit(clinic);
                            setShowAdd(true);
                          }}
                          className="p-1.5 text-base-content/50 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors border-0 cursor-pointer"
                          title={t('actions.editClinic')}
                          aria-label={t('actions.editClinic')}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget({ type: 'clinic', clinic })}
                          disabled={isDeletingClinic}
                          className="p-1.5 text-base-content/50 hover:text-error hover:bg-error/10 rounded-lg transition-colors border-0 cursor-pointer"
                          title={t('actions.deleteClinic')}
                          aria-label={t('actions.deleteClinic')}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-lg font-bold text-base-content break-words">{clinic.name}</h3>
                    <p className="text-[11px] font-semibold text-base-content/55 mt-0.5 tabular-nums">
                      {t('fields.commissionSplit', { clinic: 100 - pct, doctor: pct })}
                    </p>

                    {clinic.address && (
                      <div className="text-xs sm:text-sm text-base-content/70 flex items-center gap-1.5 mt-2.5">
                        <MapPin size={14} className="shrink-0 text-primary/60" />
                        <span className="truncate flex-1 min-w-0">{clinic.address}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyAddress(clinic)}
                          title={isCopied ? t('actions.copied') : t('actions.copyAddress')}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-base-100 border border-neutral-light text-[10px] font-bold text-primary hover:border-primary transition-colors cursor-pointer shrink-0"
                        >
                          {isCopied ? <Check size={10} /> : <Copy size={10} />}
                          {isCopied && <span>{t('actions.copied')}</span>}
                        </button>
                      </div>
                    )}

                    {/* Fixed Salary Section (Visibly gated on Starter) */}
                    <div className="mt-4 pt-4 border-t border-neutral-light">
                      <p
                        className={`text-xs font-semibold text-base-content/60 mb-2 flex items-center justify-between gap-2 ${
                          isRtl ? '' : 'uppercase'
                        }`}
                      >
                        <span>{t('fields.fixedSalary')}</span>
                        {!canFinancial && <PlanLockPill requiredPlan="pro" />}
                      </p>

                      {!canFinancial ? (
                        <button
                          type="button"
                          onClick={() =>
                            openUpgradeModal({
                              defaultPlan: 'pro',
                              triggerFeature: 'allowFinancialAnalytics',
                            })
                          }
                          className="btn btn-xs w-full bg-base-100 border border-dashed border-primary/30 text-primary hover:bg-primary/10 rounded-lg justify-between px-3"
                        >
                          <span className="truncate">{t('actions.unlockFixedSalary')}</span>
                          <PlanLockPill requiredPlan="pro" />
                        </button>
                      ) : editingSalaryClinicId === clinic._id ? (
                        <div className="bg-base-100 border border-neutral-light p-2.5 rounded-xl space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              min="1"
                              placeholder={t('fields.amountEgp')}
                              value={salaryAmount}
                              onChange={(e) => setSalaryAmount(e.target.value)}
                              className="input input-xs input-bordered border-neutral-light bg-base-200 w-full tabular-nums"
                            />
                            <input
                              type="number"
                              placeholder={t('fields.salaryDay')}
                              min="1"
                              max="28"
                              value={salaryDay}
                              onChange={(e) => setSalaryDay(e.target.value)}
                              className="input input-xs input-bordered border-neutral-light bg-base-200 w-full tabular-nums"
                            />
                          </div>
                          {isInlineSalaryInvalid && (
                            <p className="text-[10px] text-base-content/60">{t('fields.salaryInvalidHint')}</p>
                          )}
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={isInlineSalaryInvalid}
                              onClick={() => {
                                if (fixedSalary) {
                                  updateFixedSalary({
                                    id: fixedSalary._id,
                                    data: { amount: Number(salaryAmount), salary_day: Number(salaryDay) },
                                  });
                                } else {
                                  createFixedSalary({
                                    clinic_id: clinic._id,
                                    amount: Number(salaryAmount),
                                    salary_day: Number(salaryDay),
                                  });
                                }
                                setEditingSalaryClinicId(null);
                              }}
                              className="btn btn-xs btn-primary text-primary-content flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {t('common:actions.save')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSalaryClinicId(null)}
                              className="btn btn-xs btn-ghost flex-1"
                            >
                              {t('common:actions.cancel')}
                            </button>
                          </div>
                        </div>
                      ) : fixedSalary ? (
                        <div className="flex items-center justify-between bg-success/10 p-2.5 rounded-xl border border-success/20">
                          <div className="tabular-nums">
                            <p className="text-sm font-bold text-success">
                              {Number(fixedSalary.amount).toLocaleString(numLocale)} {t('common:currency')}
                            </p>
                            <p className="text-[11px] text-success/75">
                              {t('salaryDayBadge', { day: fixedSalary.salary_day })}
                            </p>
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSalaryAmount(String(fixedSalary.amount));
                                setSalaryDay(String(fixedSalary.salary_day));
                                setEditingSalaryClinicId(clinic._id);
                              }}
                              className="p-1.5 text-success hover:bg-success/20 rounded-lg cursor-pointer"
                              aria-label={t('actions.editClinic')}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmTarget({ type: 'salary', clinic, fixedSalary })
                              }
                              className="p-1.5 text-error hover:bg-error/10 rounded-lg cursor-pointer"
                              aria-label={t('delete.salaryTitle')}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSalaryAmount('');
                            setSalaryDay('');
                            setEditingSalaryClinicId(clinic._id);
                          }}
                          className="btn btn-xs w-full border-dashed border-primary/30 text-primary hover:bg-primary/10 rounded-lg"
                        >
                          <Plus size={14} /> {t('actions.addFixedSalary')}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Chronologically Sorted & Grouped Working Hours */}
                  {groupedDays.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-neutral-light">
                      <p
                        className={`text-xs font-semibold text-base-content/60 mb-2 flex items-center gap-1.5 ${
                          isRtl ? '' : 'uppercase'
                        }`}
                      >
                        <Clock size={12} />
                        {t('fields.workingHours')}
                      </p>
                      <div className="space-y-1.5">
                        {groupedDays.map(({ day, shifts }) => (
                          <div
                            key={day}
                            className="text-xs text-base-content/80 flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-base-100 border border-neutral-light/60"
                          >
                            <span className="font-semibold shrink-0">
                              {t(`days.${day.toLowerCase()}`, day)}
                            </span>
                            <div className="flex flex-col items-end gap-0.5" dir="ltr">
                              {shifts.map((shift, sIdx) => (
                                <span key={sIdx} className="text-base-content/65 tabular-nums whitespace-nowrap">
                                  {formatTime(shift.start_time)} - {formatTime(shift.end_time)}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              </Motion.div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Clinic Modal */}
      <AddClinicModal
        open={showAdd}
        onClose={() => {
          setShowAdd(false);
          setClinicToEdit(null);
        }}
        clinic={clinicToEdit}
        fixedSalary={
          clinicToEdit
            ? fixedSalaries?.find(
                (fs) => fs.clinic_id?._id === clinicToEdit._id || fs.clinic_id === clinicToEdit._id
              )
            : null
        }
      />

      {/* Delete Confirmation Modal (Replaces window.confirm) */}
      <Modal
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        title={
          confirmTarget?.type === 'salary' ? t('delete.salaryTitle') : t('delete.title')
        }
        size="sm"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-error/10 border border-error/20">
            <AlertTriangle size={20} className="text-error shrink-0 mt-0.5" />
            <p className="text-sm text-base-content/85 leading-relaxed">
              {confirmTarget?.type === 'salary'
                ? t('delete.salaryConfirm', { name: confirmTarget?.clinic?.name || '' })
                : t('delete.clinicConfirm', { name: confirmTarget?.clinic?.name || '' })}
            </p>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setConfirmTarget(null)}
              className="btn btn-ghost border border-neutral-light rounded-xl flex-1"
              disabled={isDeletingClinic || isDeletingSalary}
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isDeletingClinic || isDeletingSalary}
              className="btn btn-error text-white border-0 rounded-xl flex-1"
            >
              {isDeletingClinic || isDeletingSalary ? (
                <span className="loading loading-spinner loading-sm" />
              ) : (
                t('common:actions.delete', 'Delete')
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
