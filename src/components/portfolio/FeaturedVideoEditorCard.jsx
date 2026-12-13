import { useEffect, useState, useRef } from 'react';
import {
  Video,
  Upload,
  Trash2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Play,
  RotateCcw,
  Save,
  Crop,
  Check,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import {
  useUploadPortfolioVideo,
  useUpdatePortfolioVideo,
  useDeletePortfolioVideo,
} from '../../hooks/usePortfolio';
import { PlanLockPill } from '../subscription/PlanTeaserGate';
import Modal from '../Modal';
import VideoTrimmerModal from './VideoTrimmerModal';
import FeaturedVideoModal from './FeaturedVideoModal';
import ImageEditorModal from '../common/ImageEditorModal';

const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm']);
const ALLOWED_POSTER_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_POSTER_BYTES = 5 * 1024 * 1024;

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function FeaturedVideoEditorCard({
  portfolio,
  canPortfolioVideo,
  openUpgradeModal,
}) {
  const { t } = useTranslation(['portfolio', 'common']);
  const video = portfolio?.featuredVideo || {};
  const hasVideo = Boolean(video.url);
  const isVisible = video.isVisible !== false;

  const { mutateAsync: uploadVideo, isPending: isUploading } = useUploadPortfolioVideo();
  const { mutateAsync: updateVideo, isPending: isUpdating } = useUpdatePortfolioVideo();
  const { mutateAsync: deleteVideo, isPending: isDeleting } = useDeletePortfolioVideo();

  const [titleInput, setTitleInput] = useState(video.title || '');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedFlag, setSavedFlag] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [trimmerFile, setTrimmerFile] = useState(null);
  const [stagedPoster, setStagedPoster] = useState(null);
  const [isPosterEditorOpen, setIsPosterEditorOpen] = useState(false);
  const stagedPosterUrlRef = useRef('');

  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (stagedPosterUrlRef.current) {
        URL.revokeObjectURL(stagedPosterUrlRef.current);
        stagedPosterUrlRef.current = '';
      }
    };
  }, []);

  const clearStagedPoster = () => {
    if (stagedPosterUrlRef.current) {
      URL.revokeObjectURL(stagedPosterUrlRef.current);
      stagedPosterUrlRef.current = '';
    }
    setStagedPoster(null);
  };

  const markSaved = () => {
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2500);
  };

  const triggerUpgrade = () => {
    openUpgradeModal({
      defaultPlan: 'pro',
      triggerFeature: 'allowPortfolioVideo',
    });
  };

  const processVideoFile = (file) => {
    if (!file) return;
    if (!canPortfolioVideo) {
      triggerUpgrade();
      return;
    }

    setErrorMsg('');

    if (!ALLOWED_VIDEO_TYPES.has(file.type)) {
      setErrorMsg(t('featuredVideo.invalidFormat'));
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setErrorMsg(t('featuredVideo.fileTooLarge'));
      return;
    }

    setTrimmerFile(file);
  };

  const handleConfirmTrimmedUpload = async ({ file, trimStart, trimEnd, title }) => {
    setErrorMsg('');
    try {
      setUploadProgress(5);
      await uploadVideo({
        file,
        title,
        trimStart,
        trimEnd,
        onProgress: (pct) => setUploadProgress(pct),
      });
      setTitleInput(title);
      setIsVideoModalOpen(false);
      setTrimmerFile(null);
      markSaved();
      toast.success(t('featuredVideo.uploadSuccess'));
    } catch (err) {
      const msg = err?.response?.data?.message || t('featuredVideo.uploadError');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setUploadProgress(0);
    }
  };

  const handleVideoInputChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    processVideoFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    processVideoFile(file);
  };

  const handleSaveTitle = async () => {
    if (!canPortfolioVideo) {
      triggerUpgrade();
      return;
    }
    setErrorMsg('');
    try {
      await updateVideo({ title: titleInput.trim() });
      markSaved();
      toast.success(t('featuredVideo.updatedToast'));
    } catch (err) {
      const msg = err?.response?.data?.message || t('featuredVideo.updateError');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handleToggleVisibility = async () => {
    if (!canPortfolioVideo) {
      triggerUpgrade();
      return;
    }
    setErrorMsg('');
    try {
      await updateVideo({ isVisible: !isVisible });
      markSaved();
      toast.success(t('featuredVideo.updatedToast'));
    } catch (err) {
      const msg = err?.response?.data?.message || t('featuredVideo.updateError');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handlePosterSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!canPortfolioVideo) {
      triggerUpgrade();
      return;
    }
    setErrorMsg('');

    if (!ALLOWED_POSTER_TYPES.has(file.type)) {
      setErrorMsg(t('featuredVideo.invalidPosterFormat'));
      return;
    }
    if (file.size > MAX_POSTER_BYTES) {
      setErrorMsg(t('featuredVideo.posterTooLarge'));
      return;
    }

    clearStagedPoster();
    const previewUrl = URL.createObjectURL(file);
    stagedPosterUrlRef.current = previewUrl;
    setStagedPoster({ file, previewUrl, isEdited: false });
  };

  const handleConfirmPosterEdit = (editedFiles) => {
    const file = editedFiles?.[0];
    setIsPosterEditorOpen(false);
    if (!file || !stagedPoster) return;
    if (stagedPosterUrlRef.current) {
      URL.revokeObjectURL(stagedPosterUrlRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    stagedPosterUrlRef.current = previewUrl;
    setStagedPoster({
      file,
      previewUrl,
      isEdited: file !== stagedPoster.file,
    });
  };

  const handleSaveStagedPoster = async () => {
    if (!stagedPoster?.file) return;
    try {
      await updateVideo({ posterFile: stagedPoster.file });
      clearStagedPoster();
      setIsVideoModalOpen(false);
      markSaved();
      toast.success(t('featuredVideo.posterUpdatedToast'));
    } catch (err) {
      const msg = err?.response?.data?.message || t('featuredVideo.updateError');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handleResetPoster = async () => {
    if (!canPortfolioVideo) {
      triggerUpgrade();
      return;
    }
    setErrorMsg('');
    try {
      await updateVideo({ resetPoster: true });
      markSaved();
      toast.success(t('featuredVideo.posterUpdatedToast'));
    } catch (err) {
      const msg = err?.response?.data?.message || t('featuredVideo.updateError');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handleConfirmDelete = async () => {
    try {
      await deleteVideo();
      setTitleInput('');
      setIsVideoModalOpen(false);
      setIsDeleteModalOpen(false);
      toast.success(t('featuredVideo.deletedToast'));
    } catch (err) {
      toast.error(err?.response?.data?.message || t('featuredVideo.deleteError'));
    }
  };

  const durationLabel = video.duration > 0 ? formatDuration(video.duration) : '';

  return (
    <div className="bg-base-200 rounded-2xl border border-neutral-light shadow-sm overflow-hidden h-full flex flex-col">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-light flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Video size={16} className="text-primary" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-base-content">
                {t('featuredVideo.editorTitle')}
              </h2>
              {!canPortfolioVideo && <PlanLockPill requiredPlan="pro" />}
            </div>
            <p className="text-[11px] text-base-content/60 truncate">
              {t('featuredVideo.editorSubtitle')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasVideo && (
            <button
              type="button"
              disabled={isUpdating || isUploading}
              onClick={handleToggleVisibility}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                isVisible
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-base-100 text-base-content/65 border-neutral-light'
              }`}
            >
              {isVisible ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>
                {isVisible
                  ? t('featuredVideo.visibleOnPublic')
                  : t('featuredVideo.hiddenFromPublic')}
              </span>
            </button>
          )}
          {savedFlag && (
            <span className="text-success text-xs font-bold flex items-center gap-1 bg-success/10 px-2.5 py-1 rounded-full">
              <CheckCircle2 size={13} /> {t('editor.savedSuccess')}
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 sm:p-5 space-y-3.5 flex-1 flex flex-col justify-center">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-error/10 border border-error/20 flex items-center gap-2.5 text-error text-xs font-bold">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {hasVideo ? (
          <div className="space-y-3.5">
            {!canPortfolioVideo && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <span className="font-semibold text-base-content/80">
                  {t('featuredVideo.downgradedNotice')}
                </span>
                <button
                  type="button"
                  onClick={triggerUpgrade}
                  className="btn btn-xs btn-primary rounded-lg shrink-0"
                >
                  {t('featuredVideo.unlockProBtn')}
                </button>
              </div>
            )}

            {/* Compact Horizontal Media + Side Controls */}
            <div className="flex flex-col sm:flex-row gap-3.5 items-start">
              {/* Compact Thumbnail opening FeaturedVideoModal */}
              <button
                type="button"
                onClick={() => setIsVideoModalOpen(true)}
                aria-label={t('featuredVideo.playAriaLabel', {
                  title: video.title || t('featuredVideo.defaultCardTitle', 'Featured Clinical Video'),
                })}
                className="relative w-full sm:w-48 md:w-52 aspect-video rounded-xl overflow-hidden border border-neutral-light bg-black/90 shrink-0 group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {video.posterUrl ? (
                  <img
                    src={video.posterUrl}
                    alt={video.title || t('featuredVideo.editorTitle')}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-900" />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20" />
                {durationLabel && (
                  <span
                    dir="ltr"
                    className="absolute top-2 end-2 px-2 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-mono font-bold tabular-nums border border-white/15"
                  >
                    {durationLabel}
                  </span>
                )}
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="w-10 h-10 rounded-full bg-white/95 text-[#2589F5] shadow-md flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Play size={16} fill="currentColor" className="ms-0.5" />
                  </span>
                </div>
              </button>

              {/* Side Controls */}
              <div className="flex-1 min-w-0 w-full space-y-2.5">
                <div className="flex gap-2 items-end">
                  <div className="flex-1 min-w-0">
                    <label className="block text-[11px] font-bold text-base-content/75 mb-1">
                      {t('featuredVideo.titleLabel')}
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      disabled={!canPortfolioVideo || isUpdating}
                      value={titleInput}
                      onChange={(e) => setTitleInput(e.target.value)}
                      placeholder={t('featuredVideo.titlePlaceholder')}
                      className="input input-bordered input-sm h-9 w-full rounded-xl bg-base-100 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isUpdating || isUploading}
                    onClick={handleSaveTitle}
                    className="btn btn-sm h-9 btn-primary rounded-xl gap-1 shrink-0 cursor-pointer"
                  >
                    {isUpdating ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                    <span>{t('featuredVideo.saveTitleBtn')}</span>
                  </button>
                </div>

                {/* Tight Action Row */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {!canPortfolioVideo ? (
                    <button
                      type="button"
                      onClick={triggerUpgrade}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-base-100 border border-neutral-light hover:border-primary/40 cursor-pointer"
                    >
                      <ImageIcon size={12} />
                      <span>{t('featuredVideo.customCoverBtn')}</span>
                      <PlanLockPill requiredPlan="pro" />
                    </button>
                  ) : (
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-base-100 hover:bg-base-300 border border-neutral-light hover:border-primary/40 transition-all cursor-pointer">
                      <ImageIcon size={12} />
                      <span>{t('featuredVideo.customCoverBtn')}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={isUpdating || isUploading}
                        className="hidden"
                        onChange={handlePosterSelect}
                      />
                    </label>
                  )}

                  {canPortfolioVideo && video.posterPublicId && (
                    <button
                      type="button"
                      disabled={isUpdating || isUploading}
                      onClick={handleResetPoster}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-base-100 hover:bg-base-300 border border-neutral-light transition-all cursor-pointer"
                    >
                      <RotateCcw size={12} />
                      <span>{t('featuredVideo.resetCoverBtn')}</span>
                    </button>
                  )}

                  {!canPortfolioVideo ? (
                    <button
                      type="button"
                      onClick={triggerUpgrade}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-base-100 border border-neutral-light hover:border-primary/40 cursor-pointer"
                    >
                      <Upload size={12} />
                      <span>{t('featuredVideo.replaceBtn')}</span>
                      <PlanLockPill requiredPlan="pro" />
                    </button>
                  ) : (
                    <label
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                        isUploading
                          ? 'opacity-60 cursor-not-allowed bg-base-100 border-neutral-light'
                          : 'bg-base-100 hover:bg-base-300 border-neutral-light hover:border-primary/40 cursor-pointer'
                      }`}
                    >
                      {isUploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                      <span>
                        {isUploading
                          ? t('featuredVideo.uploadingPct', { pct: uploadProgress })
                          : t('featuredVideo.replaceBtn')}
                      </span>
                      <input
                        type="file"
                        accept="video/mp4,video/quicktime,video/webm"
                        disabled={isUploading || isUpdating}
                        className="hidden"
                        onChange={handleVideoInputChange}
                      />
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={isDeleting || isUploading}
                    onClick={() => setIsDeleteModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-base-100 text-error border border-error/30 hover:bg-error/10 transition-all cursor-pointer"
                  >
                    {isDeleting ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                    <span>{t('featuredVideo.removeBtn')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Staged Custom Poster Card */}
            {stagedPoster && (
              <div className="p-3 rounded-xl border border-primary/35 bg-primary/5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-16 h-9 rounded-lg overflow-hidden border border-primary/30 bg-base-200 shrink-0">
                    <img
                      src={stagedPoster.previewUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-base-content truncate max-w-[180px]">
                        {stagedPoster.file.name}
                      </span>
                      {stagedPoster.isEdited && (
                        <span className="px-1.5 py-0.5 rounded bg-success text-white text-[9px] font-bold">
                          {t('common:imageEditor.editedBadge', 'Edited')}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-base-content/60">
                      {t('common:imageEditor.coverStagedHint', 'Crop/adjust or save your cover photo')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isUpdating || isUploading}
                    onClick={() => setIsPosterEditorOpen(true)}
                    title={t('common:imageEditor.editPhoto', 'Edit & Crop')}
                    aria-label={t('common:imageEditor.editPhoto', 'Edit & Crop')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 transition-colors cursor-pointer"
                  >
                    <Crop size={13} className="text-primary" />
                    <span>{t('common:imageEditor.editPhoto', 'Edit & Crop')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isUpdating || isUploading}
                    onClick={handleSaveStagedPoster}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-primary text-primary-content hover:bg-primary/90 shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {isUpdating ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                    <span>{t('common:imageEditor.saveCoverBtn', 'Save Cover')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isUpdating || isUploading}
                    onClick={clearStagedPoster}
                    title={t('common:actions.cancel', 'Cancel')}
                    aria-label={t('common:actions.cancel', 'Cancel')}
                    className="p-1.5 rounded-xl bg-base-100 text-base-content/70 border border-neutral-light hover:text-error hover:border-error/40 transition-colors cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (canPortfolioVideo) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl py-5 px-4 transition-colors flex flex-col sm:flex-row items-center justify-between gap-3 ${
              isDragging
                ? 'border-primary bg-primary/5'
                : 'border-neutral-light bg-base-100/50 hover:border-primary/40'
            }`}
          >
            <div className="flex items-center gap-3 text-center sm:text-start min-w-0 flex-col sm:flex-row">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Video size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-base-content truncate">
                  {t('featuredVideo.emptyPrompt')}
                </p>
                <p className="text-[11px] text-base-content/60 mt-0.5 line-clamp-2">
                  {t('featuredVideo.emptyRequirements')}
                </p>
              </div>
            </div>

            <div className="shrink-0 flex flex-col items-center sm:items-end gap-1.5">
              {!canPortfolioVideo ? (
                <button
                  type="button"
                  onClick={triggerUpgrade}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 transition-all cursor-pointer"
                >
                  <Upload size={14} className="text-primary" />
                  <span>{t('featuredVideo.selectVideoBtn')}</span>
                  <PlanLockPill requiredPlan="pro" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-primary text-primary-content border border-primary hover:bg-primary/90 shadow-md shadow-primary/20 transition-all cursor-pointer disabled:opacity-60"
                >
                  {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  <span>
                    {isUploading
                      ? t('featuredVideo.uploadingPct', { pct: uploadProgress })
                      : t('featuredVideo.selectVideoBtn')}
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm"
                    disabled={isUploading}
                    className="hidden"
                    onChange={handleVideoInputChange}
                  />
                </button>
              )}
              {isUploading && (
                <progress
                  className="progress progress-primary w-36 h-1.5"
                  value={uploadProgress}
                  max={100}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Cinema Video Preview Modal */}
      <FeaturedVideoModal
        isOpen={isVideoModalOpen}
        onClose={() => setIsVideoModalOpen(false)}
        video={video}
      />

      {/* Interactive Browser Video Trimmer Modal */}
      <VideoTrimmerModal
        isOpen={Boolean(trimmerFile)}
        file={trimmerFile}
        initialTitle={titleInput}
        isUploading={isUploading}
        uploadProgress={uploadProgress}
        onClose={() => setTrimmerFile(null)}
        onConfirm={handleConfirmTrimmedUpload}
      />

      {/* Custom Poster Crop & Adjust Modal */}
      <ImageEditorModal
        isOpen={isPosterEditorOpen && Boolean(stagedPoster?.file)}
        files={stagedPoster?.file ? [stagedPoster.file] : []}
        defaultAspect="16:9"
        isProcessing={isUpdating}
        onClose={() => setIsPosterEditorOpen(false)}
        onConfirm={handleConfirmPosterEdit}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('featuredVideo.removeModalTitle')}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-base-content/80 leading-relaxed">
            {t('featuredVideo.removeModalBody')}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setIsDeleteModalOpen(false)}
              className="btn btn-sm btn-ghost rounded-xl"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="btn btn-sm btn-error text-white rounded-xl gap-1.5"
            >
              {isDeleting && <Loader2 size={14} className="animate-spin" />}
              <span>{t('featuredVideo.removeBtn')}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
