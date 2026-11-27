import { useState, useEffect, useMemo } from 'react';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { User, Phone, Calendar, AlertCircle, MapPin, Briefcase, Info, Building2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Modal from './Modal';
import { useCreatePatient } from '../hooks/usePatients';
import { useClinics } from '../hooks/useClinics';

export default function AddPatientModal({ open, onClose }) {
  const { t } = useTranslation(['patients', 'common']);
  const { mutate, isPending } = useCreatePatient();
  const { data: clinicsData, isLoading: clinicsLoading } = useClinics();
  const [errors, setErrors] = useState({});

  const schema = useMemo(() => z.object({
    name: z.string().min(1, t('validation.nameRequired')),
    clinic_id: z.string().min(1, t('validation.selectClinic')),
    dateOfBirth: z.string().optional(),
    phone: z.string().optional(),
    phone2: z.string().optional(),
    address: z.string().optional(),
    job: z.string().optional(),
    medical_history: z.string().optional(),
    status: z.enum(['Active', 'On-Hold', 'Completed', 'Dropped']).optional().default('Active'),
  }), [t]);

  const clinics = Array.isArray(clinicsData) ? clinicsData : (clinicsData?.clinics || []);

  useEffect(() => {
    if (open) {
      setErrors({});
    }
  }, [open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const raw = Object.fromEntries(fd);

    const result = schema.safeParse(raw);
    if (!result.success) {
      const errs = {};
      result.error.issues.forEach((i) => (errs[i.path[0]] = i.message));
      setErrors(errs);
      return;
    }

    const medical_history = raw.medical_history
      ? raw.medical_history.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    mutate(
      { ...result.data, medical_history },
      {
        onSuccess: () => {
          setErrors({});
          onClose();
        },
      }
    );
  };

  return (
    <Modal open={open} onClose={onClose} title={t('actions.addNewPatient')} size="md">
      {clinics.length === 0 && !clinicsLoading ? (
        <div className="bg-amber-50/50 border border-amber-100 rounded-2xl p-8 text-center space-y-5 my-2">
          <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-600 shadow-inner">
            <Building2 size={32} />
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-amber-900 text-lg">{t('messages.clinicRequiredFirst')}</h3>
            <p className="text-amber-900 text-sm leading-relaxed max-w-[280px] mx-auto">
              {t('messages.clinicRequiredDesc')}
            </p>
          </div>
          <Link
            to="/clinics"
            onClick={onClose}
            className="btn btn-warning w-full rounded-xl shadow-sm border-0 font-bold"
          >
            {t('actions.goToClinics')}
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Full Name */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <label className="label text-sm md:text-base font-semibold text-base-content/80 flex items-center gap-2">
              <User size={16} className="text-sky-500" />
              {t('fields.fullName')} <span className="text-error">*</span>
            </label>
            <input
              name="name"
              onChange={() => errors.name && setErrors((p) => ({ ...p, name: undefined }))}
              className={`input input-bordered w-full rounded-lg focus:border-sky-400 focus:ring-1 focus:ring-sky-400 transition-all ${errors.name ? 'border-error focus:border-error focus:ring-error' : ''
                }`}
              placeholder={t('placeholders.patientName')}
            />
            {errors.name && (
              <div className="flex items-center gap-1.5 text-xs text-error mt-1.5">
                <AlertCircle size={14} />
                {errors.name}
              </div>
            )}
          </motion.div>

          {/* Clinic Selection */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
          >
            <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
              <Building2 size={16} className="text-indigo-500" />
              {t('actions.assignToClinic')} <span className="text-error">*</span>
            </label>
            <select
              name="clinic_id"
              onChange={() => errors.clinic_id && setErrors((p) => ({ ...p, clinic_id: undefined }))}
              className={`select select-bordered w-full rounded-lg focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all ${errors.clinic_id ? 'border-error focus:border-error focus:ring-error' : ''
                }`}
            >
              <option value="">{t('form.selectClinic')}</option>
              {clinics.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            {errors.clinic_id && (
              <div className="flex items-center gap-1.5 text-xs text-error mt-1.5">
                <AlertCircle size={14} />
                {errors.clinic_id}
              </div>
            )}
          </motion.div>

          {/* Age & Phone Grid */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-2 gap-3"
          >
            {/* Age */}
            <div>
              <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
                <Calendar size={14} className="text-amber-500" />
                {t('fields.dateOfBirth')}
              </label>
              <input
                name="dateOfBirth"
                type="date"
                className="input input-bordered w-full rounded-lg focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-all text-sm"
                max={new Date().toISOString().split('T')[0]}
              />
            </div>

            {/* Phone */}
            <div>
              <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
                <Phone size={14} className="text-teal-500" />
                {t('fields.phone')}
              </label>
              <input
                name="phone"
                className="input input-bordered w-full rounded-lg focus:border-teal-400 focus:ring-1 focus:ring-teal-400 transition-all"
                placeholder={t('placeholders.phone')}
              />
            </div>
          </motion.div>

          {/* Alternative Phone */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
              <Phone size={14} className="text-emerald-500" />
              {t('fields.alternativePhone')} <span className="text-xs text-base-content/50 pe-1 truncate font-normal">{t('fields.optional')}</span>
            </label>
            <input
              name="phone2"
              className="input input-bordered w-full rounded-lg focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition-all"
              placeholder={t('placeholders.phone')}
            />
          </motion.div>

          {/* Medical History */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
              <AlertCircle size={14} className="text-orange-500" />
              {t('fields.medicalHistory')}
            </label>
            <textarea
              name="medical_history"
              className="textarea textarea-bordered w-full rounded-lg focus:border-orange-400 focus:ring-1 focus:ring-orange-400 transition-all resize-none"
              placeholder={t('placeholders.medicalHistory')}
              rows="2"
            />
            <p className="text-xs text-base-content/50 mt-1.5 flex items-center">
              <Info size={12} className="me-1 shrink-0" /> {t('messages.medicalHistoryTip')}
            </p>
          </motion.div>


          {/* Address & Job */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="grid grid-cols-2 gap-3"
          >
            {/* Address */}
            <div>
              <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
                <MapPin size={14} className="text-indigo-500" />
                {t('fields.address')}
              </label>
              <input
                name="address"
                className="input input-bordered w-full rounded-lg focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all"
                placeholder={t('placeholders.address')}
              />
            </div>

            {/* Job */}
            <div>
              <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
                <Briefcase size={14} className="text-cyan-500" />
                {t('fields.job')}
              </label>
              <input
                name="job"
                className="input input-bordered w-full rounded-lg focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all"
                placeholder={t('placeholders.job')}
              />
            </div>
          </motion.div>

          {/* Status */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
              <User size={14} className="text-secondary" />
              {t('fields.patientStatus')}
            </label>
            <select
              name="status"
              className="select select-bordered w-full rounded-lg focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              defaultValue="Active"
            >
              <option value="Active">{t('status.active')}</option>
              <option value="On-Hold">{t('status.onHold')}</option>
              <option value="Completed">{t('status.completed')}</option>
              <option value="Dropped">{t('status.dropped')}</option>
            </select>
          </motion.div>

          {/* Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="flex gap-3 pt-4"
          >
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost rounded-lg flex-1"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="btn rounded-lg text-white border-0 bg-primary flex-1"
            >
              {isPending ? (
                <>
                  <span className="loading loading-spinner loading-sm" />
                  {t('actions.adding')}
                </>
              ) : (
                `+ ${t('actions.addPatient')}`
              )}
            </button>
          </motion.div>
        </form>
      )}
    </Modal>
  );
}

