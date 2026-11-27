import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  User,
  Phone,
  Calendar,
  AlertCircle,
  Building2,
  Percent,
  Stethoscope,
  MapPin,
  Pill,
  Briefcase,
  Plus,
  Trash2,
  X,
  Info,
} from 'lucide-react';
import Modal from './Modal';
import { useCreatePatient, useUpdatePatient } from '../hooks/usePatients';
import { useClinics } from '../hooks/useClinics';
import { useInsuranceProviders, useAddInsuranceProvider, useDeleteInsuranceProvider } from '../hooks/useInsurance';

/**
 * Unified Add / Edit Patient Modal
 *
 * Props:
 *   open          – boolean
 *   onClose       – fn()
 *   patientToEdit – patient object (for edit mode) | null (for add mode)
 */
export default function PatientModal({ open, onClose, patientToEdit = null }) {
  const { t } = useTranslation(['patients', 'common']);
  const isEdit = !!patientToEdit;

  const { mutate: createMutate, isPending: createPending } = useCreatePatient();
  const { mutate: updateMutate, isPending: updatePending } = useUpdatePatient();
  const { data: clinicsData } = useClinics();
  const clinics = Array.isArray(clinicsData) ? clinicsData : clinicsData?.clinics || [];

  // ── Insurance providers ───────────────────────
  const { data: savedProviders = ['Private'] } = useInsuranceProviders();
  const { mutate: addProvider } = useAddInsuranceProvider();
  const { mutate: deleteProvider } = useDeleteInsuranceProvider();
  const [showAddInsurance, setShowAddInsurance] = useState(false);
  const [newInsuranceName, setNewInsuranceName] = useState('');

  const isPending = createPending || updatePending;

  // ── Form state ────────────────────────────────
  const [form, setForm] = useState({
    name: '',
    dateOfBirth: '',
    phone: '',
    phone2: '',
    address: '',
    job: '',
    medical_history: '',
    status: 'Active',
    insuranceCompany: 'Private',
    clinic_id: '',
    commission_percentage: '',
  });
  const [errors, setErrors] = useState({});

  // ── Populate form in edit mode ────────────────
  useEffect(() => {
    if (open) {
      if (isEdit && patientToEdit) {
        setForm({
          name: patientToEdit.name || '',
          dateOfBirth: patientToEdit.dateOfBirth ? new Date(patientToEdit.dateOfBirth).toISOString().split('T')[0] : '',
          phone: patientToEdit.phone || '',
          phone2: patientToEdit.phone2 || '',
          address: patientToEdit.address || '',
          job: patientToEdit.job || '',
          medical_history: (patientToEdit.medical_history || []).join(', '),
          status: patientToEdit.status || 'Active',
          insuranceCompany: patientToEdit.insuranceCompany || 'Private',
          clinic_id: patientToEdit.clinic_id?._id || patientToEdit.clinic_id || '',
          commission_percentage:
            patientToEdit.commission_percentage !== null &&
            patientToEdit.commission_percentage !== undefined
              ? String(patientToEdit.commission_percentage)
              : '',
        });
      } else {
        setForm({
          name: '',
          dateOfBirth: '',
          phone: '',
          phone2: '',
          address: '',
          job: '',
          medical_history: '',
          status: 'Active',
          insuranceCompany: 'Private',
          clinic_id: '',
          commission_percentage: '',
        });
      }
      setErrors({});
      setShowAddInsurance(false);
      setNewInsuranceName('');
    }
  }, [open, patientToEdit, isEdit]);

  // ── Auto-fill commission when clinic changes ──
  const handleClinicChange = (clinicId) => {
    const clinic = clinics.find((c) => c._id === clinicId);
    setForm((prev) => ({
      ...prev,
      clinic_id: clinicId,
      commission_percentage: clinic
        ? String(clinic.default_commission_percentage)
        : '',
    }));
    clearError('clinic_id');
  };

  const setField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    clearError(field);
  };

  const clearError = (field) =>
    setErrors((prev) => ({ ...prev, [field]: undefined }));

  // ── Validate & Submit ─────────────────────────
  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};

    if (!form.name.trim()) errs.name = t('validation.nameRequired');
    if (!form.clinic_id) errs.clinic_id = t('validation.selectClinic');
    if (form.commission_percentage === '') errs.commission_percentage = t('validation.commissionRequired');

    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    const payload = {
      name: form.name.trim(),
      status: form.status,
      insuranceCompany: form.insuranceCompany || 'Private',
      medical_history: form.medical_history
        ? form.medical_history.split(',').map((s) => s.trim()).filter(Boolean)
        : [],
    };

    if (form.dateOfBirth !== '') payload.dateOfBirth = form.dateOfBirth;
    payload.phone = form.phone.trim();
    payload.phone2 = form.phone2.trim();
    if (form.address.trim()) payload.address = form.address.trim();
    if (form.job.trim()) payload.job = form.job.trim();
    if (form.clinic_id) payload.clinic_id = form.clinic_id;
    if (form.commission_percentage !== '')
      payload.commission_percentage = parseFloat(form.commission_percentage);

    if (isEdit) {
      updateMutate(
        { id: patientToEdit._id, data: payload },
        {
          onSuccess: () => {
            // Auto-save insurance provider if it's new
            if (payload.insuranceCompany && payload.insuranceCompany !== 'Private') {
              const isKnown = savedProviders.some(
                (p) => p.toLowerCase() === payload.insuranceCompany.toLowerCase()
              );
              if (!isKnown) addProvider(payload.insuranceCompany);
            }
            setErrors({});
            onClose();
          },
        }
      );
    } else {
      createMutate(payload, {
        onSuccess: () => {
          // Auto-save insurance provider if it's new
          if (payload.insuranceCompany && payload.insuranceCompany !== 'Private') {
            const isKnown = savedProviders.some(
              (p) => p.toLowerCase() === payload.insuranceCompany.toLowerCase()
            );
            if (!isKnown) addProvider(payload.insuranceCompany);
          }
          setErrors({});
          onClose();
        },
      });
    }
  };

  // ── Find selected clinic for info display ─────
  const selectedClinic = clinics.find((c) => c._id === form.clinic_id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? t('editPatient') : t('actions.addNewPatient')}
      size="md"
    >
      {!isEdit && clinics.length === 0 ? (
        <div className="bg-amber-50/50 border border-amber-100 rounded-2xl p-8 text-center space-y-5 my-2">
          <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-600 shadow-inner">
            <Building2 size={32} />
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-amber-900 text-lg">{t('messages.clinicRequired')}</h3>
            <p className="text-amber-700/80 text-sm leading-relaxed max-w-[280px] mx-auto">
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
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>

        {/* Full Name */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
            <User size={15} className="text-sky-500" />
            {t('fields.fullName')} <span className="text-error">*</span>
          </label>
          <input
            value={form.name}
            onChange={(e) => setField('name', e.target.value)}
            className={`input input-bordered w-full rounded-lg transition-all ${
              errors.name ? 'border-error focus:border-error' : 'focus:border-primary'
            }`}
            placeholder={t('placeholders.patientName')}
          />
          {errors.name && (
            <div className="flex items-center gap-1.5 text-xs text-error mt-1.5">
              <AlertCircle size={13} /> {errors.name}
            </div>
          )}
        </motion.div>

        {/* Age & Phone */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 }}
          className="grid grid-cols-2 gap-3"
        >
          <div>
            <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
              <Calendar size={14} className="text-amber-500" /> {t('fields.dateOfBirth')}
            </label>
            <input
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => setField('dateOfBirth', e.target.value)}
              className="input input-bordered w-full rounded-lg focus:border-primary text-sm"
              max={new Date().toISOString().split('T')[0]}
            />
          </div>
          <div>
            <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
              <Phone size={14} className="text-teal-500" /> {t('fields.phone')}
            </label>
            <input
              value={form.phone}
              onChange={(e) => setField('phone', e.target.value)}
              className="input input-bordered w-full rounded-lg focus:border-primary"
              placeholder={t('placeholders.phone')}
            />
          </div>
        </motion.div>

        {/* Alternative Phone */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06 }}
        >
          <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
            <Phone size={14} className="text-emerald-500" /> {t('fields.alternativePhone')} <span className="text-xs text-base-content/50 pe-1 truncate font-normal">{t('fields.optional')}</span>
          </label>
          <input
            value={form.phone2}
            onChange={(e) => setField('phone2', e.target.value)}
            className="input input-bordered w-full rounded-lg focus:border-primary"
            placeholder={t('placeholders.phone')}
          />
        </motion.div>

        {/* Clinic & Commission */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.07 }}
          className="grid grid-cols-2 gap-3"
        >
          <div>
            <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
              <Building2 size={14} className="text-violet-500" /> {t('fields.clinic')} <span className="text-error">*</span>
            </label>
            <select
              value={form.clinic_id}
              onChange={(e) => handleClinicChange(e.target.value)}
              className={`select select-bordered w-full rounded-lg ${
                errors.clinic_id ? 'border-error' : 'focus:border-primary'
              }`}
            >
              <option value="">{t('fields.noClinic')}</option>
              {clinics.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.clinic_id && (
              <div className="flex items-center gap-1.5 text-xs text-error mt-1.5">
                <AlertCircle size={13} /> {errors.clinic_id}
              </div>
            )}
          </div>

          <div>
            <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
              <Percent size={14} className="text-primary" /> {t('fields.commissionPercentage')} <span className="text-error">*</span>
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="100"
              value={form.commission_percentage}
              onChange={(e) => setField('commission_percentage', e.target.value)}
              className="input input-bordered w-full rounded-lg focus:border-primary"
              placeholder={
                selectedClinic
                  ? t('fields.defaultSuffix', { pct: selectedClinic.default_commission_percentage })
                  : t('placeholders.commission')
              }
            />
            {selectedClinic && form.commission_percentage !== '' &&
              parseFloat(form.commission_percentage) !== selectedClinic.default_commission_percentage && (
              <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
                <AlertCircle size={12} />
                {t('fields.overridingDefault', { pct: selectedClinic.default_commission_percentage })}
              </p>
            )}
          </div>
        </motion.div>

        {/* Insurance */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.09 }}
        >
          <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
            <Stethoscope size={14} className="text-rose-400" /> {t('fields.insurance')}
          </label>

          {!showAddInsurance ? (
            /* ── Dropdown of saved providers ── */
            <select
              value={form.insuranceCompany}
              onChange={(e) => {
                if (e.target.value === '__ADD_NEW__') {
                  setShowAddInsurance(true);
                  setNewInsuranceName('');
                } else {
                  setField('insuranceCompany', e.target.value);
                }
              }}
              className="select select-bordered w-full rounded-lg focus:border-primary"
            >
              {savedProviders.map((p) => (
                <option key={p} value={p}>
                  {p === 'Private' ? t('common:labels.private') : p}
                </option>
              ))}
              <option value="__ADD_NEW__">{t('actions.addNewInsurance')}</option>
            </select>
          ) : (
            /* ── Add New Insurance inline form ── */
            <div className="flex gap-2">
              <input
                autoFocus
                value={newInsuranceName}
                onChange={(e) => setNewInsuranceName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const trimmed = newInsuranceName.trim();
                    if (trimmed) {
                      addProvider(trimmed);
                      setField('insuranceCompany', trimmed);
                      setShowAddInsurance(false);
                      setNewInsuranceName('');
                    }
                  } else if (e.key === 'Escape') {
                    setShowAddInsurance(false);
                  }
                }}
                className="input input-bordered flex-1 rounded-lg focus:border-primary"
                placeholder={t('placeholders.newInsurance')}
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = newInsuranceName.trim();
                  if (trimmed) {
                    addProvider(trimmed);
                    setField('insuranceCompany', trimmed);
                    setShowAddInsurance(false);
                    setNewInsuranceName('');
                  }
                }}
                className="btn btn-sm bg-rose-500 text-white border-0 hover:bg-rose-600 rounded-lg px-3"
              >
                <Plus size={16} />
              </button>
              <button
                type="button"
                onClick={() => setShowAddInsurance(false)}
                className="btn btn-sm btn-ghost rounded-lg px-3"
              >
                <X size={16} />
              </button>
            </div>
          )}
        </motion.div>

        {/* Address & Job */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.11 }}
          className="grid grid-cols-2 gap-3"
        >
          <div>
            <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
              <MapPin size={14} className="text-indigo-500" /> {t('fields.address')}
            </label>
            <input
              value={form.address}
              onChange={(e) => setField('address', e.target.value)}
              className="input input-bordered w-full rounded-lg focus:border-primary"
              placeholder={t('placeholders.address')}
            />
          </div>
          <div>
            <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
              <Briefcase size={14} className="text-cyan-500" /> {t('fields.job')}
            </label>
            <input
              value={form.job}
              onChange={(e) => setField('job', e.target.value)}
              className="input input-bordered w-full rounded-lg focus:border-primary"
              placeholder={t('placeholders.job')}
            />
          </div>
        </motion.div>

        {/* Medical History */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.13 }}
        >
          <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
            <AlertCircle size={14} className="text-orange-500" /> {t('fields.medicalHistory')}
          </label>
          <textarea
            value={form.medical_history}
            onChange={(e) => setField('medical_history', e.target.value)}
            className="textarea textarea-bordered w-full rounded-lg resize-none focus:border-primary"
            placeholder={t('placeholders.medicalHistory')}
            rows="2"
          />
          <p className="text-xs text-base-content/50 mt-1 flex items-center">
            <Info size={12} className="me-1 shrink-0" /> {t('messages.medicalHistoryTip')}
          </p>
        </motion.div>


        {/* Status */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.17 }}
        >
          <label className="label text-sm font-semibold text-base-content/80 flex items-center gap-2">
            <User size={14} className="text-secondary" /> {t('fields.patientStatus')}
          </label>
          <select
            value={form.status}
            onChange={(e) => setField('status', e.target.value)}
            className="select select-bordered w-full rounded-lg focus:border-primary"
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
          transition={{ delay: 0.19 }}
          className="flex gap-3 pt-2"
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
                {isEdit ? t('common:actions.saving') : t('actions.adding')}
              </>
            ) : isEdit ? (
              t('actions.saveChanges')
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
