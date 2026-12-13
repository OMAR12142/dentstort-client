import { useEffect, useState, useRef } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  User, Phone, ShieldCheck, AlertCircle,
  CheckCircle2, Camera, Trash2, Loader2, Lock, ChevronRight, Eye, X, Crop, Check,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useUpdateProfile, useUploadPhoto, useRemovePhoto } from '../hooks/useAuth';
import Card from '../components/Card';
import Button from '../components/Button';
import SEO from '../components/common/SEO';
import ImageEditorModal from '../components/common/ImageEditorModal';

export default function ProfilePage() {
  const { t } = useTranslation(['profile', 'common']);
  const user = useAuthStore((s) => s.user);
  const fileInputRef = useRef(null);

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');

  const [profileSuccess, setProfileSuccess] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [stagedAvatar, setStagedAvatar] = useState(null);
  const [isAvatarEditorOpen, setIsAvatarEditorOpen] = useState(false);
  const stagedAvatarUrlRef = useRef('');
  const [viewPhotoModal, setViewPhotoModal] = useState(false);
  const [confirmDeleteModal, setConfirmDeleteModal] = useState(false);

  useEffect(() => {
    return () => {
      if (stagedAvatarUrlRef.current) {
        URL.revokeObjectURL(stagedAvatarUrlRef.current);
        stagedAvatarUrlRef.current = '';
      }
    };
  }, []);

  const clearStagedAvatar = () => {
    if (stagedAvatarUrlRef.current) {
      URL.revokeObjectURL(stagedAvatarUrlRef.current);
      stagedAvatarUrlRef.current = '';
    }
    setStagedAvatar(null);
  };

  const { mutate: updateProfile, isPending: isUpdatingProfile } = useUpdateProfile();
  const { mutate: uploadPhoto, isPending: isUploadingPhoto } = useUploadPhoto();
  const { mutate: removePhoto, isPending: isRemovingPhoto } = useRemovePhoto();

  const hasPhoto = !!user?.profilePhoto?.url;
  const isPhotoLoading = isUploadingPhoto || isRemovingPhoto;

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError(t('photo.onlyFormatsError'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError(t('photo.maxSize2MbError'));
      return;
    }
    clearStagedAvatar();
    const previewUrl = URL.createObjectURL(file);
    stagedAvatarUrlRef.current = previewUrl;
    setStagedAvatar({ file, previewUrl, isEdited: false });
  };

  const handleConfirmAvatarEdit = (editedFiles) => {
    const file = editedFiles?.[0];
    setIsAvatarEditorOpen(false);
    if (!file || !stagedAvatar) return;
    if (stagedAvatarUrlRef.current) {
      URL.revokeObjectURL(stagedAvatarUrlRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    stagedAvatarUrlRef.current = previewUrl;
    setStagedAvatar({
      file,
      previewUrl,
      isEdited: file !== stagedAvatar.file,
    });
  };

  const handleSaveStagedAvatar = () => {
    if (!stagedAvatar?.file || isPhotoLoading) return;
    setPhotoError('');
    uploadPhoto(stagedAvatar.file, {
      onSuccess: () => clearStagedAvatar(),
      onError: (err) => setPhotoError(err?.response?.data?.message || t('photo.uploadFailed')),
    });
  };

  const handleRemovePhoto = () => {
    setPhotoError('');
    setConfirmDeleteModal(false);
    removePhoto(undefined, {
      onError: (err) => setPhotoError(err?.response?.data?.message || t('photo.removeFailed')),
    });
  };

  const handleUpdateProfile = (e) => {
    e.preventDefault();
    setProfileSuccess(false);
    updateProfile({ name, phone }, {
      onSuccess: () => { setProfileSuccess(true); setTimeout(() => setProfileSuccess(false), 3000); },
    });
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <SEO title={t('title')} noindex />

      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-base-content">{t('common:accountSettings')}</h1>
        <p className="text-xs sm:text-sm text-base-content/70 mt-0.5">
          {t('subtitle')}
        </p>
      </div>

      {/* Profile Card (Photo + Info) */}
      <Motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 lg:gap-8">
            <div className="flex flex-col items-center sm:items-start gap-4 shrink-0">
              <div className="w-28 h-28 lg:w-32 lg:h-32 rounded-full overflow-hidden border-4 border-base-100 shadow-md ring-1 ring-neutral-light relative bg-base-200">
                {isPhotoLoading && (
                  <div className="absolute inset-0 bg-base-neutral/60 backdrop-blur-sm flex items-center justify-center z-10">
                    <Loader2 size={32} className="text-primary animate-spin" />
                  </div>
                )}
                {stagedAvatar ? (
                  <img src={stagedAvatar.previewUrl} alt={user.name} className="w-full h-full object-cover" />
                ) : hasPhoto ? (
                  <img src={user.profilePhoto.url} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-primary/10 flex items-center justify-center">
                    <User size={48} className="text-primary/60" />
                  </div>
                )}
                {stagedAvatar?.isEdited && (
                  <span className="absolute bottom-1.5 inset-x-0 mx-auto w-fit px-2 py-0.5 rounded-full bg-success text-white text-[9px] font-bold shadow">
                    {t('common:imageEditor.editedBadge', 'Edited')}
                  </span>
                )}
              </div>

              {stagedAvatar ? (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsAvatarEditorOpen(true)}
                    disabled={isPhotoLoading}
                    title={t('common:imageEditor.editPhoto', 'Edit & Crop')}
                    aria-label={t('common:imageEditor.editPhoto', 'Edit & Crop')}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-neutral-light bg-base-200 hover:border-primary/40 text-base-content transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Crop size={13} className="text-primary" />
                    <span>{t('common:imageEditor.editShort', 'Edit')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveStagedAvatar}
                    disabled={isPhotoLoading}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary text-primary-content hover:bg-primary/90 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Check size={13} />
                    <span>{t('common:imageEditor.savePhotoBtn', 'Save Photo')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearStagedAvatar}
                    disabled={isPhotoLoading}
                    title={t('common:actions.cancel', 'Cancel')}
                    aria-label={t('common:actions.cancel', 'Cancel')}
                    className="p-1.5 rounded-lg border border-neutral-light text-base-content/70 hover:text-error hover:border-error/40 transition-colors cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isPhotoLoading}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-primary text-primary hover:bg-primary/10 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Camera size={14} />
                    {hasPhoto ? t('photo.change') : t('photo.upload')}
                  </button>
                  {hasPhoto && (
                    <>
                      <button
                        type="button"
                        onClick={() => setViewPhotoModal(true)}
                        className="p-1.5 rounded-lg text-primary border border-primary hover:bg-primary/10 transition-colors disabled:opacity-50"
                        title={t('photo.viewFull')}
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteModal(true)}
                        disabled={isPhotoLoading}
                        className="p-1.5 rounded-lg text-error border border-error hover:bg-error/10 transition-colors disabled:opacity-50"
                        title={t('photo.remove')}
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              )}
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePhotoSelect} />
            </div>

            <div className="flex-1 min-w-0 text-center sm:text-start sm:pt-2">
              <h2 className="text-xl lg:text-2xl font-extrabold text-base-content tracking-tight">{user?.name}</h2>
              <p className="text-sm text-base-content/60 mt-0.5">{user?.email}</p>

              <div className="flex flex-wrap gap-2 mt-3 justify-center sm:justify-start">
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary">
                  {user?.role === 'admin' ? t('roles.admin') : t('roles.dentist')}
                </span>
                {user?.phone && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-base-200 text-base-content/70 flex items-center gap-1">
                    <Phone size={11} />
                    {user.phone}
                  </span>
                )}
              </div>

              {photoError && (
                <p className="text-xs text-error mt-2 flex items-center gap-1">
                  <AlertCircle size={12} /> {photoError}
                </p>
              )}
            </div>
          </div>
        </Card>
      </Motion.div>

      {/* Personal Information */}
      <Motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <Card className="p-0 overflow-hidden">
          <div className="px-5 py-4 border-b border-neutral-light flex items-center gap-2">
            <ShieldCheck size={18} className="text-primary" />
            <h2 className="text-base font-bold text-base-content">{t('personalInfo')}</h2>
          </div>

          <form onSubmit={handleUpdateProfile} className="p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="form-control w-full">
                <label className="label">
                  <span className="label-text font-semibold text-sm">{t('name')}</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input input-bordered w-full bg-base-200"
                  required
                />
              </div>

              <div className="form-control w-full">
                <label className="label">
                  <span className="label-text font-semibold text-sm">{t('phone')}</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t('phoneExamplePlaceholder')}
                  className="input input-bordered w-full bg-base-200"
                />
              </div>
            </div>

            <div className="form-control w-full">
              <label className="label">
                <span className="label-text font-semibold text-sm">{t('email')}</span>
              </label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="input input-bordered w-full bg-base-300/50 opacity-60 cursor-not-allowed"
              />
              <label className="label">
                <span className="label-text-alt text-base-content/50 italic">{t('emailSupportMessage')}</span>
              </label>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <Button type="submit" variant="primary" loading={isUpdatingProfile} className="px-6">
                {t('saveChanges')}
              </Button>
              <AnimatePresence>
                {profileSuccess && (
                  <Motion.span
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-success text-sm font-semibold flex items-center gap-1"
                  >
                    <CheckCircle2 size={15} /> {t('saved')}
                  </Motion.span>
                )}
              </AnimatePresence>
            </div>
          </form>
        </Card>
      </Motion.div>

      {/* Security Link */}
      <Motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Link to="/profile/security">
          <Card className="p-0 overflow-hidden hover:border-warning/30 transition-all cursor-pointer group">
            <div className="px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center group-hover:bg-warning/15 transition-colors">
                  <Lock size={20} className="text-warning" />
                </div>
                <div>
                  <h3 className="font-bold text-base-content text-sm">{t('security.changePassword')}</h3>
                  <p className="text-xs text-base-content/50 mt-0.5">{t('security.subtitle')}</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-base-content/40 group-hover:text-warning transition-colors rtl:rotate-180" />
            </div>
          </Card>
        </Link>
      </Motion.div>

      {/* Photo View Modal */}
      <AnimatePresence>
        {viewPhotoModal && hasPhoto && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setViewPhotoModal(false)}
              className="absolute inset-0 bg-base-neutral/80 backdrop-blur-sm cursor-pointer"
            />
            <Motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative bg-base-100 rounded-2xl shadow-2xl overflow-hidden max-w-lg w-full max-h-[85vh] flex flex-col z-10 border border-neutral-light/50"
            >
              <div className="flex items-center justify-between p-4 border-b border-neutral-light shrink-0">
                <h3 className="font-bold text-base-content text-lg">{t('photo.title')}</h3>
                <button
                  onClick={() => setViewPhotoModal(false)}
                  className="p-1.5 rounded-lg text-base-content/60 hover:bg-base-200 hover:text-base-content transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-base-200/50">
                <img
                  src={user.profilePhoto.url}
                  alt={user.name}
                  className="max-w-full max-h-[60vh] object-contain rounded-lg border border-neutral-light shadow-sm"
                />
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm Delete Modal */}
      <AnimatePresence>
        {confirmDeleteModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmDeleteModal(false)}
              className="absolute inset-0 bg-base-neutral/80 backdrop-blur-sm cursor-pointer"
            />
            <Motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative bg-base-100 rounded-2xl shadow-xl overflow-hidden max-w-sm w-full z-10 border border-neutral-light/50 p-6 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-error/10 flex items-center justify-center mx-auto mb-4">
                <Trash2 size={24} className="text-error" />
              </div>
              <h3 className="font-bold text-base-content text-lg mb-2">{t('photo.deleteConfirmTitle')}</h3>
              <p className="text-sm text-base-content/70 mb-6">
                {t('photo.deleteConfirmMsg')}
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setConfirmDeleteModal(false)}
                  className="flex-1 px-4 py-2 rounded-xl text-base-content/70 font-semibold hover:bg-base-200 transition-colors"
                >
                  {t('common:actions.cancel')}
                </button>
                <button
                  onClick={handleRemovePhoto}
                  className="flex-1 px-4 py-2 rounded-xl bg-error text-white font-semibold hover:bg-error/90 transition-colors shadow-sm"
                >
                  {t('common:actions.delete')}
                </button>
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>

      <ImageEditorModal
        isOpen={isAvatarEditorOpen && Boolean(stagedAvatar?.file)}
        files={stagedAvatar?.file ? [stagedAvatar.file] : []}
        defaultAspect="1:1"
        isProcessing={isUploadingPhoto}
        onClose={() => setIsAvatarEditorOpen(false)}
        onConfirm={handleConfirmAvatarEdit}
      />
    </div>
  );
}
