import { Crop, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * StagedImageCard — Reusable card-first thumbnail for newly selected images
 * with always-visible touch-friendly Edit/Crop, Remove, and "Edited" badge.
 */
export default function StagedImageCard({
  previewUrl,
  alt = '',
  isEdited = false,
  disabled = false,
  onEdit,
  onRemove,
  sizeClass = 'w-20 h-20 sm:w-24 sm:h-24',
}) {
  const { t } = useTranslation('common');

  return (
    <div
      className={`relative group ${sizeClass} rounded-xl overflow-hidden border-2 ${
        isEdited ? 'border-success/70' : 'border-primary/40'
      } bg-base-200 shadow-sm shrink-0`}
    >
      <img src={previewUrl} alt={alt} className="w-full h-full object-cover" />

      {isEdited && (
        <span className="pointer-events-none absolute top-1 start-1 px-1.5 py-0.5 rounded-md bg-success text-white text-[9px] font-bold shadow-sm leading-none">
          {t('imageEditor.editedBadge', 'Edited')}
        </span>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={onRemove}
        title={t('actions.remove', 'Remove')}
        aria-label={t('actions.remove', 'Remove')}
        className="absolute top-1 end-1 w-6 h-6 rounded-full bg-black/75 hover:bg-error text-white flex items-center justify-center shadow-md transition-colors cursor-pointer disabled:opacity-40 opacity-100"
      >
        <X size={12} />
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={onEdit}
        title={t('imageEditor.editPhoto', 'Edit & Crop')}
        aria-label={t('imageEditor.editPhoto', 'Edit & Crop')}
        className="absolute bottom-1 start-1 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/80 hover:bg-primary text-white text-[10px] font-bold border border-white/20 shadow-md backdrop-blur-sm transition-colors cursor-pointer disabled:opacity-40 opacity-100"
      >
        <Crop size={11} className="shrink-0" />
        <span>{t('imageEditor.editShort', 'Edit')}</span>
      </button>
    </div>
  );
}
