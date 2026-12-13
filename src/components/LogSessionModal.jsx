import { useState, useEffect, useRef } from 'react';
import { Upload, X, AlertCircle, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import Modal from './Modal';
import ImageEditorModal from './common/ImageEditorModal';
import StagedImageCard from './common/StagedImageCard';
import { useCreateSession, useUpdateSession } from '../hooks/useSessions';
import { usePatients } from '../hooks/usePatients';
import { usePlan } from '../hooks/usePlan';
import { useMySubscription } from '../hooks/useSubscription';
import { PlanLockPill, QuotaMeterPill } from './subscription/PlanTeaserGate';
import { toLocalDateString } from '../utils/dateUtils';

const DEFAULT_CATEGORIES = [
  'Surgery', 'Implant', 'Endo', 'Perio', 'Fixed', 'Removable', 'Restorative', 'General',
];
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const getCustomCategories = () => {
  try {
    return JSON.parse(localStorage.getItem('gd_custom_categories') || '[]');
  } catch { return []; }
};

const saveCustomCategory = (cat) => {
  const existing = getCustomCategories();
  if (!existing.includes(cat)) {
    localStorage.setItem('gd_custom_categories', JSON.stringify([...existing, cat]));
  }
};

function toLocalDateTimeInput(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildInitialSessionForm(sessionToEdit, defaults = {}) {
  if (sessionToEdit) {
    let cats = [];
    if (Array.isArray(sessionToEdit.treatment_category)) {
      cats = sessionToEdit.treatment_category;
    } else if (sessionToEdit.treatment_category) {
      cats = [sessionToEdit.treatment_category];
    }
    return {
      date: toLocalDateString(sessionToEdit.date || new Date()),
      treatment_categories: cats,
      treatment_details: sessionToEdit.treatment_details || '',
      total_cost: sessionToEdit.total_cost ?? '',
      amount_paid: sessionToEdit.amount_paid ?? '',
      next_appointment: toLocalDateTimeInput(sessionToEdit.next_appointment),
    };
  }
  return {
    date: toLocalDateString(new Date()),
    treatment_categories: Array.isArray(defaults.initialCategories) ? defaults.initialCategories : [],
    treatment_details: defaults.initialTreatmentDetails || '',
    total_cost:
      defaults.initialTotalCost !== undefined && defaults.initialTotalCost !== ''
        ? String(defaults.initialTotalCost)
        : '',
    amount_paid:
      defaults.initialAmountPaid !== undefined && defaults.initialAmountPaid !== ''
        ? String(defaults.initialAmountPaid)
        : '',
    next_appointment: '',
  };
}

export default function LogSessionModal({
  open,
  onClose,
  initialPatientId,
  sessionToEdit,
  linkedAppointmentId,
  initialClinicId,
  initialTotalCost = '',
  initialAmountPaid = '',
  initialTreatmentDetails = '',
  initialCategories = null,
}) {
  const { t } = useTranslation(['sessions', 'common']);
  const isEditMode = !!sessionToEdit;
  const modalKey =
    sessionToEdit?._id ||
    `${initialPatientId || 'new'}-${initialAmountPaid}-${initialTotalCost}-${initialTreatmentDetails ? 'prefill' : 'std'}`;

  return (
    <Modal open={open} onClose={onClose} title={isEditMode ? t('editTitle') : t('title')} size="lg">
      {open ? (
        <LogSessionForm
          key={modalKey}
          onClose={onClose}
          initialPatientId={initialPatientId}
          sessionToEdit={sessionToEdit}
          linkedAppointmentId={linkedAppointmentId}
          initialClinicId={initialClinicId}
          initialTotalCost={initialTotalCost}
          initialAmountPaid={initialAmountPaid}
          initialTreatmentDetails={initialTreatmentDetails}
          initialCategories={initialCategories}
        />
      ) : null}
    </Modal>
  );
}

function LogSessionForm({
  onClose,
  initialPatientId,
  sessionToEdit,
  linkedAppointmentId,
  initialClinicId,
  initialTotalCost,
  initialAmountPaid,
  initialTreatmentDetails,
  initialCategories,
}) {
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const isRtl = i18n.language?.startsWith('ar');
  const { getLimit, openUpgradeModal } = usePlan();
  const maxSessions = getLimit('maxSessions');
  const maxSessionImages = getLimit('maxSessionImages') ?? 5;

  const { data: subData } = useMySubscription(Boolean(maxSessions !== null));
  const totalSessionsUsed = subData?.usage?.totalSessions ?? 0;

  const { mutate: createMutate, isPending: createPending } = useCreateSession();
  const { mutate: updateMutate, isPending: updatePending } = useUpdateSession();
  const { data: patientsData } = usePatients({ page: 1, limit: 200 });

  const patients = patientsData?.patients || [];
  const isEditMode = !!sessionToEdit;
  const isPending = createPending || updatePending;

  const [fileItems, setFileItems] = useState([]);
  const [existingMedia, setExistingMedia] = useState(() =>
    isEditMode && sessionToEdit ? sessionToEdit.media_urls || [] : []
  );
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState(() =>
    isEditMode && sessionToEdit ? sessionToEdit.patient_id : initialPatientId || ''
  );
  const [formData, setFormData] = useState(() =>
    buildInitialSessionForm(sessionToEdit, {
      initialTotalCost,
      initialAmountPaid,
      initialTreatmentDetails,
      initialCategories,
    })
  );
  const [errors, setErrors] = useState({});
  const [customCatInput, setCustomCatInput] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [zeroConfirmOpen, setZeroConfirmOpen] = useState(false);

  const createdUrlsRef = useRef(new Set());
  const [editingFileIndex, setEditingFileIndex] = useState(null);
  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const allCategories = [...new Set([...DEFAULT_CATEGORIES, ...getCustomCategories()])];

  const filteredPatients = patients.filter((p) =>
    p.name.toLowerCase().includes(patientSearch.toLowerCase())
  );

  const clearError = (field) => {
    if (errors[field]) setErrors((p) => ({ ...p, [field]: undefined }));
  };

  const handleFormChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    clearError(field);
  };

  // ── Category handlers ────────────────────────
  const toggleCategory = (cat) => {
    setFormData((prev) => {
      const cats = prev.treatment_categories.includes(cat)
        ? prev.treatment_categories.filter((c) => c !== cat)
        : [...prev.treatment_categories, cat];
      return { ...prev, treatment_categories: cats };
    });
    clearError('treatment_category');
  };

  const handleAddCustomCategory = () => {
    const trimmed = customCatInput.trim();
    if (!trimmed) return;

    saveCustomCategory(trimmed);
    setFormData((prev) => {
      const cats = prev.treatment_categories.includes(trimmed)
        ? prev.treatment_categories
        : [...prev.treatment_categories, trimmed];
      return { ...prev, treatment_categories: cats };
    });

    setCustomCatInput('');
    setShowCustomInput(false);
    clearError('treatment_category');
  };

  const handleFiles = (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (!selected.length) return;

    const validFiles = [];
    const rejectionReasons = [];

    for (const file of selected) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        rejectionReasons.push(t('validation.onlyImagesAllowed'));
        continue;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        rejectionReasons.push(t('validation.maxImageSize'));
        continue;
      }
      validFiles.push(file);
    }

    const uniqueReason = [...new Set(rejectionReasons)].join(' ');

    if (validFiles.length === 0) {
      setErrors((p) => ({ ...p, media: uniqueReason || t('validation.invalidImage') }));
      return;
    }

    const currentTotal = existingMedia.length + fileItems.length;
    const maxAllowed = maxSessionImages - currentTotal;

    if (maxAllowed <= 0) {
      if (maxSessionImages < 5) {
        openUpgradeModal({
          defaultPlan: 'pro',
          triggerFeature: 'maxSessionImages',
          quotaInfo: { current: currentTotal, limit: maxSessionImages },
        });
      }
      setErrors((p) => ({ ...p, media: t('validation.maxReached', { max: maxSessionImages }) }));
      return;
    }

    const toAdd = validFiles.slice(0, maxAllowed).map((file) => {
      const previewUrl = URL.createObjectURL(file);
      createdUrlsRef.current.add(previewUrl);
      return { file, previewUrl, isEdited: false };
    });

    if (validFiles.length > maxAllowed) {
      const limitMsg = t('validation.onlyAddedLimit', { count: maxAllowed });
      setErrors((p) => ({
        ...p,
        media: uniqueReason ? `${uniqueReason} ${limitMsg}` : limitMsg,
      }));
    } else if (uniqueReason) {
      setErrors((p) => ({ ...p, media: uniqueReason }));
    } else {
      clearError('media');
    }

    if (toAdd.length > 0) {
      setFileItems((prev) => [...prev, ...toAdd]);
    }
  };

  const handleSessionImageEdited = (editedFiles) => {
    const editedFile = editedFiles?.[0];
    const targetIdx = editingFileIndex;
    setEditingFileIndex(null);
    if (targetIdx === null || !editedFile) return;

    setFileItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== targetIdx) return item;
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
          createdUrlsRef.current.delete(item.previewUrl);
        }
        const newUrl = URL.createObjectURL(editedFile);
        createdUrlsRef.current.add(newUrl);
        return {
          file: editedFile,
          previewUrl: newUrl,
          isEdited: editedFile !== item.file,
        };
      }),
    );
  };

  const removeFile = (idx) => {
    setFileItems((prev) => {
      const removed = prev[idx];
      if (removed?.previewUrl) {
        URL.revokeObjectURL(removed.previewUrl);
        createdUrlsRef.current.delete(removed.previewUrl);
      }
      return prev.filter((_, i) => i !== idx);
    });
    clearError('media');
  };

  const removeExistingMedia = (idx) => {
    setExistingMedia((m) => m.filter((_, i) => i !== idx));
    clearError('media');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};

    if (!selectedPatientId) errs.patient_id = t('validation.selectPatient');
    if (formData.treatment_categories.length === 0) errs.treatment_category = t('validation.selectCategory');

    const hasTotalCost = formData.total_cost !== '';
    const hasAmountPaid = formData.amount_paid !== '';
    const tCost = hasTotalCost ? parseFloat(formData.total_cost) : 0;
    const aPaid = hasAmountPaid ? parseFloat(formData.amount_paid) : 0;

    if (hasTotalCost && (Number.isNaN(tCost) || tCost < 0)) {
      errs.total_cost = t('validation.nonNegativeAmount');
    }
    if (hasAmountPaid && (Number.isNaN(aPaid) || aPaid < 0)) {
      errs.amount_paid = t('validation.nonNegativeAmount');
    } else if (hasAmountPaid && tCost > 0 && aPaid > tCost) {
      errs.amount_paid = t('validation.paidExceedsCost');
    }

    if (existingMedia.length + fileItems.length > maxSessionImages) {
      errs.media = t('validation.maxTotalExceeded', { max: maxSessionImages });
    }

    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    if (tCost === 0 && aPaid === 0) {
      setZeroConfirmOpen(true);
      return;
    }

    executeSubmit();
  };

  const cleanupPreviewUrls = () => {
    createdUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    createdUrlsRef.current.clear();
  };

  const executeSubmit = () => {
    setZeroConfirmOpen(false);

    const handleMutationError = (err) => {
      toast.error(err?.response?.data?.message || err?.message || t('toast.saveFailed'));
    };

    if (isEditMode) {
      const fd = new FormData();
      fd.append('patient_id', selectedPatientId);
      fd.append('date', formData.date);
      fd.append('treatment_category', JSON.stringify(formData.treatment_categories));
      fd.append('treatment_details', formData.treatment_details);
      fd.append('total_cost', formData.total_cost || '0');
      fd.append('amount_paid', formData.amount_paid || '0');
      if (formData.next_appointment) {
        fd.append('next_appointment', formData.next_appointment);
      }

      fd.append('existing_media', JSON.stringify(existingMedia));

      if (fileItems.length > 0) {
        fileItems.forEach((item) => fd.append('images', item.file));
      }

      updateMutate(
        { id: sessionToEdit._id, formData: fd },
        {
          onSuccess: (data) => {
            if (data?.conflictWarning) {
              toast.error(t('toast.conflictUpdate'), { duration: 5000 });
            } else {
              toast.success(t('toast.updated'));
            }
            cleanupPreviewUrls();
            setFileItems([]);
            setErrors({});
            onClose();
          },
          onError: handleMutationError,
        }
      );
    } else {
      const fd = new FormData();
      fd.append('patient_id', selectedPatientId);
      fd.append('date', formData.date);
      fd.append('treatment_category', JSON.stringify(formData.treatment_categories));
      fd.append('treatment_details', formData.treatment_details);
      fd.append('total_cost', formData.total_cost || '0');
      fd.append('amount_paid', formData.amount_paid || '0');
      if (formData.next_appointment) {
        fd.append('next_appointment', formData.next_appointment);
      }
      if (fileItems.length > 0) {
        fileItems.forEach((item) => fd.append('images', item.file));
      }

      if (linkedAppointmentId) {
        fd.append('linked_appointment_id', linkedAppointmentId);
      }
      if (initialClinicId) {
        fd.append('clinic_id', initialClinicId);
      }

      createMutate(fd, {
        onSuccess: (data) => {
          if (data?.conflictWarning) {
            toast.error(t('toast.conflictCreate'), { duration: 5000 });
          } else {
            toast.success(t('toast.created'));
          }
          cleanupPreviewUrls();
          setFileItems([]);
          setErrors({});
          setPatientSearch('');
          onClose();
        },
        onError: handleMutationError,
      });
    }
  };

  const errCls = 'border-error focus:border-error focus:ring-error';
  const remainingSlots = Math.max(0, maxSessionImages - existingMedia.length - fileItems.length);

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {!isEditMode && maxSessions !== null && (
          <div className="flex justify-end">
            <QuotaMeterPill
              label={t('gates.sessionsQuota', { current: totalSessionsUsed, limit: maxSessions })}
              current={totalSessionsUsed}
              limit={maxSessions}
              featureKey="maxSessions"
              requiredPlan="pro"
            />
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Patient selector only – clinic comes from patient record */}
          <div className="md:col-span-2">
            <label className="label text-sm font-semibold text-base-content/80">
              {t('form.patient')} <span className="text-error">*</span>
            </label>
            <input
              type="text"
              placeholder={t('form.searchPatient')}
              className="input input-bordered w-full rounded-lg mb-1 focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              value={patientSearch}
              onChange={(e) => {
                setPatientSearch(e.target.value);
                clearError('patient_id');
              }}
              disabled={isEditMode}
            />
            <select
              name="patient_id"
              className={`select select-bordered w-full rounded-lg transition-all ${errors.patient_id ? errCls : 'focus:border-primary focus:ring-1 focus:ring-primary'}`}
              value={selectedPatientId}
              onChange={(e) => {
                setSelectedPatientId(e.target.value);
                clearError('patient_id');
              }}
              disabled={isEditMode}
            >
              <option value="" disabled>{t('form.choosePatient')}</option>
              {filteredPatients.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                  {p.clinic_id?.name ? ` — ${p.clinic_id.name}` : ''}
                  {p.commission_percentage !== null && p.commission_percentage !== undefined
                    ? ` (${p.commission_percentage}%)`
                    : ''}
                </option>
              ))}
            </select>
            {errors.patient_id && (
              <div className="flex items-center gap-1.5 text-xs text-error mt-1.5">
                <AlertCircle size={14} />
                {errors.patient_id}
              </div>
            )}
          </div>
        </div>

        {/* Date */}
        <div>
          <label className="label text-sm font-semibold text-base-content/80">{t('form.date')}</label>
          <input
            name="date"
            type="date"
            value={formData.date}
            onChange={(e) => handleFormChange('date', e.target.value)}
            className="input input-bordered w-full rounded-lg focus:border-primary focus:ring-1 focus:ring-primary transition-all tabular-nums"
          />
        </div>

        {/* Treatment Category - Multi-Tag Picker */}
        <div>
          <label className="label text-sm font-semibold text-base-content/80">
            {t('form.treatmentCategory')} <span className="text-error">*</span>
          </label>

          {formData.treatment_categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {formData.treatment_categories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg bg-primary/10 text-primary border border-primary/20"
                >
                  {t(`defaultCategories.${cat}`, cat)}
                  <button
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className="hover:text-error transition-colors ms-0.5"
                  >
                    <X size={12} strokeWidth={3} />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 mb-2">
            {allCategories.map((cat) => {
              const isSelected = formData.treatment_categories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${isSelected
                    ? 'bg-primary text-white border-primary'
                    : 'bg-base-100 text-base-content/70 border-neutral-light hover:border-primary hover:text-primary'
                    }`}
                >
                  {t(`defaultCategories.${cat}`, cat)}
                </button>
              );
            })}

            {!showCustomInput && (
              <button
                type="button"
                onClick={() => setShowCustomInput(true)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-dashed border-primary/40 text-primary/70 hover:border-primary hover:text-primary hover:bg-primary/5 transition-all flex items-center gap-1 cursor-pointer"
              >
                <Plus size={12} />
                {t('form.custom')}
              </button>
            )}
          </div>

          {showCustomInput && (
            <div className="flex gap-2 mt-2">
              <input
                type="text"
                autoFocus
                className="input input-sm input-bordered flex-1 rounded-lg focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                placeholder={t('form.customPlaceholder')}
                value={customCatInput}
                onChange={(e) => setCustomCatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); handleAddCustomCategory(); }
                  if (e.key === 'Escape') { setShowCustomInput(false); setCustomCatInput(''); }
                }}
              />
              <button
                type="button"
                onClick={handleAddCustomCategory}
                disabled={!customCatInput.trim()}
                className="btn btn-sm bg-primary text-white border-0 rounded-lg px-4"
              >
                {t('form.addBtn')}
              </button>
              <button
                type="button"
                onClick={() => { setShowCustomInput(false); setCustomCatInput(''); }}
                className="btn btn-sm btn-ghost text-base-content/50 rounded-lg"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {errors.treatment_category && (
            <div className="flex items-center gap-1.5 text-xs text-error mt-1.5">
              <AlertCircle size={14} />
              {errors.treatment_category}
            </div>
          )}
        </div>

        {/* Treatment Details */}
        <div>
          <label className="label text-sm font-semibold text-base-content/80">{t('form.treatmentDetails')}</label>
          <textarea
            name="treatment_details"
            rows={3}
            className="textarea textarea-bordered w-full rounded-lg resize-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            placeholder={t('form.exampleDetails')}
            value={formData.treatment_details}
            onChange={(e) => handleFormChange('treatment_details', e.target.value)}
          />
        </div>

        {/* Financials */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label text-sm font-semibold text-base-content/80">
              {t('form.totalCost')}
            </label>
            <input
              name="total_cost"
              type="number"
              min="0"
              step="0.01"
              className={`input input-bordered w-full rounded-lg tabular-nums transition-all ${errors.total_cost ? errCls : 'focus:border-primary focus:ring-1 focus:ring-primary'}`}
              placeholder={t('form.totalCostPlaceholder')}
              value={formData.total_cost}
              onChange={(e) => handleFormChange('total_cost', e.target.value)}
            />
            {errors.total_cost && (
              <div className="flex items-center gap-1.5 text-xs text-error mt-1.5">
                <AlertCircle size={14} />
                {errors.total_cost}
              </div>
            )}
          </div>
          <div>
            <label className="label text-sm font-semibold text-base-content/80">{t('form.amountPaid')}</label>
            <input
              name="amount_paid"
              type="number"
              min="0"
              step="0.01"
              className={`input input-bordered w-full rounded-lg tabular-nums transition-all ${errors.amount_paid ? errCls : 'focus:border-primary focus:ring-1 focus:ring-primary'}`}
              placeholder={t('form.amountPaidPlaceholder')}
              value={formData.amount_paid}
              onChange={(e) => handleFormChange('amount_paid', e.target.value)}
            />
            {errors.amount_paid && (
              <div className="flex items-center gap-1.5 text-xs text-error mt-1.5">
                <AlertCircle size={14} />
                {errors.amount_paid}
              </div>
            )}
          </div>
        </div>

        {/* Next Appointment */}
        <div>
          <label className="label text-sm font-semibold text-base-content/80">{t('form.nextAppointment')}</label>
          <input
            name="next_appointment"
            type="datetime-local"
            className="input input-bordered w-full rounded-lg focus:border-primary focus:ring-1 focus:ring-primary transition-all tabular-nums"
            value={formData.next_appointment}
            onChange={(e) => handleFormChange('next_appointment', e.target.value)}
          />
        </div>

        {/* File Upload */}
        <div>
          <label className="label text-sm font-semibold text-base-content/80 flex items-center justify-between gap-2 flex-wrap">
            <span>
              {t('form.uploadImages')}
              <span className="text-xs text-base-content/50 ms-1 tabular-nums">
                {t('form.slotsRemaining', { count: remainingSlots })}
              </span>
            </span>
            {maxSessionImages < 5 && (
              <button
                type="button"
                onClick={() =>
                  openUpgradeModal({
                    defaultPlan: 'pro',
                    triggerFeature: 'maxSessionImages',
                    quotaInfo: { current: existingMedia.length + fileItems.length, limit: maxSessionImages },
                  })
                }
                className="inline-flex items-center gap-1 cursor-pointer"
              >
                <PlanLockPill requiredPlan="pro" />
              </button>
            )}
          </label>
          <label className={`flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-4 sm:p-6 cursor-pointer transition-colors ${errors.media ? 'border-error bg-error/5' : 'border-neutral-light hover:border-primary hover:bg-primary/5'
            }`}>
            <Upload size={28} className={`${errors.media ? 'text-error' : 'text-base-content/50'} mb-2`} />
            <span className={`text-sm text-center ${errors.media ? 'text-error font-medium' : 'text-base-content/70'}`}>
              {errors.media ? errors.media : isEditMode ? t('form.clickAddMoreMedia') : t('form.clickUploadMedia')}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple={maxSessionImages > 1}
              className="hidden"
              onChange={handleFiles}
            />
          </label>

          {/* Existing Media */}
          {isEditMode && existingMedia.length > 0 && (
            <div className="mt-4">
              <span className={`text-[10px] font-bold text-base-content/40 mb-2 block ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                {t('form.currentMedia')}
              </span>
              <div className="flex gap-2 flex-wrap">
                {existingMedia.map((url, i) => (
                  <div
                    key={`existing-${i}`}
                    className="relative group w-20 h-20 rounded-lg overflow-hidden border border-neutral-light bg-base-300"
                  >
                    <img
                      src={url}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeExistingMedia(i)}
                      className="absolute inset-0 bg-error/85 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                      title={t('form.removeFromSession')}
                    >
                      <X size={20} className="text-white" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* New Uploads Preview */}
          {fileItems.length > 0 && (
            <div className="mt-4">
              <span className={`text-[10px] font-bold text-primary mb-2 block ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                {t('form.newMediaToUpload')}
              </span>
              <div className="flex gap-2.5 flex-wrap">
                {fileItems.map((item, i) => (
                  <StagedImageCard
                    key={item.previewUrl}
                    previewUrl={item.previewUrl}
                    isEdited={Boolean(item.isEdited)}
                    onEdit={() => setEditingFileIndex(i)}
                    onRemove={() => removeFile(i)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="btn w-full sm:w-auto rounded-lg text-white border-0 bg-primary"
        >
          {isPending ? (
            t('form.submitting')
          ) : isEditMode ? (
            t('form.update')
          ) : (
            t('form.submit')
          )}
        </button>
      </form>

      {/* Confirmation Modal for Zero Financials */}
      <Modal
        open={zeroConfirmOpen}
        onClose={() => setZeroConfirmOpen(false)}
        title={t('confirmZero.title')}
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 text-warning">
            <AlertCircle size={24} className="shrink-0 mt-0.5" />
            <p className="font-medium text-base-content">{t('confirmZero.message')}</p>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-neutral-light/50">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setZeroConfirmOpen(false)}
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-primary text-white"
              onClick={executeSubmit}
              disabled={isPending}
            >
              {isPending ? <span className="loading loading-spinner loading-sm" /> : t('confirmZero.yesSave')}
            </button>
          </div>
        </div>
      </Modal>

      <ImageEditorModal
        isOpen={editingFileIndex !== null && Boolean(fileItems[editingFileIndex]?.file)}
        files={
          editingFileIndex !== null && fileItems[editingFileIndex]?.file
            ? [fileItems[editingFileIndex].file]
            : []
        }
        defaultAspect="free"
        onClose={() => setEditingFileIndex(null)}
        onConfirm={handleSessionImageEdited}
      />
    </>
  );
}
