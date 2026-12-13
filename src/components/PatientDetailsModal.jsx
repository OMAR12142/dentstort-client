import { useTranslation } from 'react-i18next';
import {
  Phone,
  Calendar,
  Building2,
  Percent,
  Stethoscope,
  MapPin,
  Briefcase,
  Clock,
  Activity,
} from 'lucide-react';
import Modal from './Modal';
import Badge from './Badge';
import { calculateAge } from '../utils/dateUtils';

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

export default function PatientDetailsModal({ open, onClose, patient }) {
  const { t, i18n } = useTranslation(['patients', 'common']);
  if (!patient) return null;

  const isRtl = i18n.language?.startsWith('ar');
  const dateLocale = isRtl ? 'ar-EG' : 'en-US';

  const translateStatus = (status) => {
    switch (status) {
      case 'Completed': return t('status.completed');
      case 'On-Hold': return t('status.onHold');
      case 'Dropped': return t('status.dropped');
      case 'Active':
      default: return t('status.active');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('patientOverview')} size="md">
      <div className="space-y-6">
        {/* Header Block */}
        <div className="flex items-start gap-4 pb-4 border-b border-neutral-light">
          <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <span className="text-2xl font-bold text-primary">{patient.name?.[0]?.toUpperCase()}</span>
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-base-content break-words">{patient.name}</h2>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${getStatusColor(patient.status)}`}>
                {translateStatus(patient.status)}
              </span>
              <span className="text-xs text-base-content/60 flex items-center gap-1">
                <Clock size={12} />
                {t('addedOn', {
                  date: new Date(patient.createdAt).toLocaleDateString(dateLocale, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  }),
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Basic Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-base-200/50 p-3 rounded-xl border border-neutral-light">
            <div className="flex items-center gap-1.5 text-base-content/60 mb-1">
              <Calendar size={14} className="text-primary/60" />
              <span className="text-xs font-semibold">{t('details.age')}</span>
            </div>
            <p className="font-medium text-base-content tabular-nums">
              {patient.dateOfBirth || patient.age != null
                ? `${patient.dateOfBirth ? calculateAge(patient.dateOfBirth) : patient.age} ${t('years')}`
                : t('notProvided')}
            </p>
          </div>

          <div className="bg-base-200/50 p-3 rounded-xl border border-neutral-light">
            <div className="flex items-center gap-1.5 text-base-content/60 mb-1">
              <Phone size={14} className="text-primary/60" />
              <span className="text-xs font-semibold">{t('details.phone')}</span>
            </div>
            <p
              dir={patient.phone ? 'ltr' : undefined}
              className={`font-medium text-base-content tabular-nums ${patient.phone && isRtl ? 'text-end' : ''}`}
            >
              {patient.phone || t('notProvided')}
            </p>
          </div>

          <div className="bg-base-200/50 p-3 rounded-xl border border-neutral-light">
            <div className="flex items-center gap-1.5 text-base-content/60 mb-1">
              <MapPin size={14} className="text-primary/60" />
              <span className="text-xs font-semibold">{t('details.address')}</span>
            </div>
            <p className="font-medium text-base-content break-words" title={patient.address}>
              {patient.address || t('notProvided')}
            </p>
          </div>

          <div className="bg-base-200/50 p-3 rounded-xl border border-neutral-light">
            <div className="flex items-center gap-1.5 text-base-content/60 mb-1">
              <Briefcase size={14} className="text-primary/60" />
              <span className="text-xs font-semibold">{t('fields.jobTitle')}</span>
            </div>
            <p className="font-medium text-base-content break-words" title={patient.job}>
              {patient.job || t('notProvided')}
            </p>
          </div>
        </div>

        {/* Clinical Info Group */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 bg-primary/5 dark:bg-primary/10 p-3 rounded-xl border border-primary/10 dark:border-primary/30">
            <Stethoscope size={16} className="text-primary/60 shrink-0" />
            <div className="min-w-0">
              <p className={`text-[10px] font-bold text-primary/80 ${isRtl ? '' : 'uppercase'}`}>{t('fields.insuranceProvider')}</p>
              <p className="font-medium text-base-content break-words">{patient.insuranceCompany || t('common:labels.private')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-primary/5 dark:bg-primary/10 p-3 rounded-xl border border-primary/10 dark:border-primary/30">
            <Building2 size={16} className="text-primary/60 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className={`text-[10px] font-bold text-primary/80 ${isRtl ? '' : 'uppercase'}`}>{t('fields.primaryClinic')}</p>
              <p className="font-medium text-base-content break-words">{patient.clinic_id?.name || t('unknownClinic')}</p>
            </div>
            <div className="text-end flex items-center justify-end gap-1 px-2 py-1 bg-primary/10 dark:bg-primary/20 rounded-lg">
              <Percent size={12} className="text-primary" />
              <span className="text-xs font-bold text-primary tabular-nums">
                {patient.commission_percentage != null ? `${patient.commission_percentage}%` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Medical Section */}
        <div className="space-y-4 pt-2 border-t border-neutral-light">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Activity size={16} className="text-primary/60" />
              <h3 className="font-bold text-sm text-base-content">{t('fields.medicalHistory')}</h3>
            </div>
            {patient.medical_history?.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {patient.medical_history.map((item, i) => (
                  <Badge key={i} label={item} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-base-content/50 italic px-2">{t('noMedicalHistory')}</p>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
