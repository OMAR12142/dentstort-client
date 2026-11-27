import { useState } from 'react';
import Modal from './Modal';
import { Phone, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUpdateProfile } from '../hooks/useAuth';

export default function CompleteProfileModal({ open, onClose }) {
  const { t } = useTranslation(['profile', 'common']);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const { mutate, isPending } = useUpdateProfile();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!phone.trim()) {
      setError(t('profile:completeProfile.phoneRequired'));
      return;
    }
    
    if (phone.trim().length < 8) {
      setError(t('profile:completeProfile.validPhone'));
      return;
    }

    mutate(
      { phone: phone.trim() },
      {
        onSuccess: () => {
          onClose();
        },
        onError: (err) => {
          setError(err.response?.data?.message || t('profile:completeProfile.updateFailed'));
        }
      }
    );
  };

  return (
    <Modal open={open} onClose={onClose} title={t('profile:completeProfile.title')} size="sm">
      <div className="p-1">
        <p className="text-sm text-base-content/70 mb-4">
          {t('profile:completeProfile.message')}
        </p>

        {error && (
          <div className="mb-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs rounded-lg px-3 py-2 border border-red-200 dark:border-red-800 flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-base-content/80 mb-1">
              {t('profile:phone')} <span className="text-error">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 start-0 ps-3 flex items-center pointer-events-none">
                <Phone size={14} className="text-base-content/40" />
              </div>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (error) setError('');
                }}
                placeholder={t('profile:phoneExamplePlaceholder')}
                className="input input-bordered w-full ps-10 rounded-lg bg-base-200 border-neutral-light focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-xs h-10"
                autoFocus
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="btn btn-ghost text-xs"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="btn bg-primary hover:bg-primary/90 text-white border-0 text-xs shadow-none"
            >
              {isPending ? <span className="loading loading-spinner loading-xs" /> : t('profile:completeProfile.savePhone')}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
