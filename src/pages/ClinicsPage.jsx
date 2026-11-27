import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Building2, MapPin, Percent, Plus, Clock, Zap, Trash2, Pencil } from 'lucide-react';
import { useClinics, useDeleteClinic } from '../hooks/useClinics';
import { useFixedSalaries, useCreateFixedSalary, useUpdateFixedSalary, useDeleteFixedSalary } from '../hooks/useFixedSalary';
import { CardSkeleton } from '../components/Skeleton';
import Card from '../components/Card';
import AddClinicModal from '../components/AddClinicModal';
import PageHeader from '../components/common/PageHeader';

const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function ClinicsPage() {
  const { t, i18n } = useTranslation(['clinics', 'common']);
  const isRtl = i18n.language?.startsWith('ar');

  const formatTime = (timeStr) => {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? t('common:time.pm') : t('common:time.am');
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const { data, isLoading } = useClinics();
  const { mutate: deleteClinic, isPending: isDeleting } = useDeleteClinic();
  const { data: fixedSalaries } = useFixedSalaries();
  const { mutate: createFixedSalary } = useCreateFixedSalary();
  const { mutate: updateFixedSalary } = useUpdateFixedSalary();
  const { mutate: deleteFixedSalary } = useDeleteFixedSalary();

  const [showAdd, setShowAdd] = useState(false);
  const [clinicToEdit, setClinicToEdit] = useState(null);

  const [editingSalaryClinicId, setEditingSalaryClinicId] = useState(null);
  const [salaryAmount, setSalaryAmount] = useState('');
  const [salaryDay, setSalaryDay] = useState('');

  const clinics = Array.isArray(data) ? data : data?.clinics || [];

  const todaysShifts = useMemo(() => {
    const today = new Date();
    const todayName = daysOfWeek[today.getDay()];
    return clinics.filter((clinic) =>
      clinic.working_days?.some((shift) => shift.day === todayName)
    );
  }, [clinics]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actionComponent={
          <button
            onClick={() => {
              setClinicToEdit(null);
              setShowAdd(true);
            }}
            className="btn bg-primary hover:bg-primary/90 text-white font-bold border-0 shadow-sm rounded-xl px-5 h-10 min-h-0"
          >
            <Plus size={16} />
            {t('addClinic')}
          </button>
        }
      />

      {/* Today's Shifts */}
      {!isLoading && clinics.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Zap size={18} className="text-primary" />
            <h2 className="text-lg font-bold text-base-content">{t('todaysShifts')}</h2>
          </div>

          {todaysShifts.length === 0 ? (
            <Card className="text-center py-6">
              <p className="text-base-content/70 text-sm">
                {t('noClinicShiftsToday')}
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {todaysShifts.map((clinic, idx) => {
                const todayShiftsForClinic = clinic.working_days.filter(
                  (shift) => shift.day === daysOfWeek[new Date().getDay()]
                );
                return todayShiftsForClinic.map((shift, shiftIdx) => (
                  <motion.div
                    key={`${clinic._id}-${shiftIdx}`}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: (idx + shiftIdx) * 0.05 }}
                    className="bg-primary/5 rounded-xl p-4 sm:p-5 border border-primary/20 hover:border-primary/40 transition-all group"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-lg font-bold text-base-content break-words flex items-center gap-2">
                          <Building2 size={18} className="text-primary/60" />
                          {clinic.name}
                        </h3>
                        {clinic.address && (
                          <p className="text-sm text-base-content/70 flex items-center gap-1.5 mt-1.5 break-words">
                            <MapPin size={14} className="shrink-0 text-primary/40" />
                            {clinic.address}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-xl shrink-0 w-fit border border-primary/10">
                        <Clock size={14} className="text-primary" />
                        <span className="text-sm font-black text-primary tracking-tight">
                          {formatTime(shift.start_time)} - {formatTime(shift.end_time)}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ));
              })}
            </div>
          )}
        </div>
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
          {clinics.map((clinic, i) => (
            <motion.div
              key={clinic._id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card className="hover:border-primary/30 transition-all group h-full">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-11 h-11 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/15 transition-colors">
                    <Building2 size={22} className="text-primary" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-full flex items-center gap-1">
                      <Percent size={12} />
                      {clinic.default_commission_percentage}%
                    </span>
                    <button
                      onClick={() => {
                        setClinicToEdit(clinic);
                        setShowAdd(true);
                      }}
                      className="p-1.5 text-base-content/40 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors border-0"
                      title={t('actions.editClinic')}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(t('deleteConfirm', { name: clinic.name }))) {
                          deleteClinic(clinic._id);
                        }
                      }}
                      disabled={isDeleting}
                      className="p-1.5 text-base-content/40 hover:text-error hover:bg-error/10 rounded-lg transition-colors border-0"
                      title={t('actions.deleteClinic')}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <h3 className="text-lg font-bold text-base-content mb-1 break-words">{clinic.name}</h3>

                {clinic.address && (
                  <p className="text-sm text-base-content/70 flex items-center gap-1.5 mb-2 mt-2 break-words">
                    <MapPin size={14} className="shrink-0" />
                    {clinic.address}
                  </p>
                )}

                {/* Fixed Salary Section */}
                <div className="mt-4 pt-4 border-t border-neutral-light">
                  <p className={`text-xs font-semibold text-base-content/60 mb-2 flex items-center gap-1 ${isRtl ? '' : 'uppercase'}`}>
                    {t('fields.fixedSalary')}
                  </p>

                  {(() => {
                    const fixedSalary = fixedSalaries?.find(fs => fs.clinic_id?._id === clinic._id || fs.clinic_id === clinic._id);

                    if (editingSalaryClinicId === clinic._id) {
                      return (
                        <div className="bg-base-100/50 p-2 rounded-lg space-y-2">
                          <input
                            type="number"
                            placeholder={t('fields.amountEgp')}
                            value={salaryAmount}
                            onChange={(e) => setSalaryAmount(e.target.value)}
                            className="input input-xs w-full"
                          />
                          <input
                            type="number"
                            placeholder={t('fields.salaryDay')}
                            min="1" max="28"
                            value={salaryDay}
                            onChange={(e) => setSalaryDay(e.target.value)}
                            className="input input-xs w-full"
                          />
                          <div className="flex gap-2">
                            <button
                              disabled={!salaryAmount || Number(salaryAmount) <= 0 || !salaryDay || Number(salaryDay) < 1 || Number(salaryDay) > 28}
                              onClick={() => {
                                if (fixedSalary) {
                                  updateFixedSalary({ id: fixedSalary._id, data: { amount: salaryAmount, salary_day: salaryDay } });
                                } else {
                                  createFixedSalary({ clinic_id: clinic._id, amount: salaryAmount, salary_day: salaryDay });
                                }
                                setEditingSalaryClinicId(null);
                              }}
                              className="btn btn-xs btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {t('common:actions.save')}
                            </button>
                            <button
                              onClick={() => setEditingSalaryClinicId(null)}
                              className="btn btn-xs btn-ghost flex-1"
                            >
                              {t('common:actions.cancel')}
                            </button>
                          </div>
                        </div>
                      );
                    }

                    if (fixedSalary) {
                      return (
                        <div className="flex items-center justify-between bg-success/10 p-2 rounded-lg border border-success/20">
                          <div>
                            <p className="text-sm font-bold text-success">{fixedSalary.amount} {t('common:currency')}</p>
                            <p className="text-[10px] text-success/70">{t('salaryDayBadge', { day: fixedSalary.salary_day })}</p>
                          </div>
                          <div className="flex gap-1">
                            <button
                              onClick={() => {
                                setSalaryAmount(fixedSalary.amount);
                                setSalaryDay(fixedSalary.salary_day);
                                setEditingSalaryClinicId(clinic._id);
                              }}
                              className="p-1 text-success hover:bg-success/20 rounded"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm(t('removeSalaryConfirm'))) {
                                  deleteFixedSalary(fixedSalary._id);
                                }
                              }}
                              className="p-1 text-error hover:bg-error/10 rounded"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <button
                        onClick={() => {
                          setSalaryAmount('');
                          setSalaryDay('');
                          setEditingSalaryClinicId(clinic._id);
                        }}
                        className="btn btn-xs w-full border-dashed border-primary/30 text-primary hover:bg-primary/10"
                      >
                        <Plus size={14} /> {t('actions.addFixedSalary')}
                      </button>
                    );
                  })()}
                </div>

                {clinic.working_days && clinic.working_days.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-neutral-light">
                    <p className={`text-xs font-semibold text-base-content/60 mb-2 flex items-center gap-1 ${isRtl ? '' : 'uppercase'}`}>
                      <Clock size={12} />
                      {t('fields.workingHours')}
                    </p>
                    <div className="space-y-1">
                      {clinic.working_days.map((shift, idx) => (
                        <div
                          key={idx}
                          className="text-xs text-base-content/70 flex items-center justify-between px-2 py-1.5 rounded bg-base-100/50"
                        >
                          <span className="font-medium">{t(`days.${shift.day?.toLowerCase()}`, shift.day)}</span>
                          <span className="text-base-content/60">
                            {formatTime(shift.start_time)} - {formatTime(shift.end_time)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <AddClinicModal
        open={showAdd}
        onClose={() => { setShowAdd(false); setClinicToEdit(null); }}
        clinic={clinicToEdit}
        fixedSalary={clinicToEdit ? fixedSalaries?.find(fs => fs.clinic_id?._id === clinicToEdit._id || fs.clinic_id === clinicToEdit._id) : null}
      />
    </div>
  );
}
