import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Globe, GlobeLock, Eye, EyeOff, Share2, Copy, Plus, Pencil, Trash2, X, Upload, ArrowLeftRight, Images,
  Briefcase, Mail, Phone, MapPin, Clock, CheckCircle2, User, ExternalLink, Link2,
  AlertCircle, AlertTriangle, Loader2, Image as ImageIcon, Check, ChevronLeft, ChevronRight, FileText, FileDown, Search,
  Star, ArrowUpToLine, ArrowUpDown, Sparkles, Lock, QrCode, ShieldCheck, ChevronDown, BookOpen, Presentation, Type, Crop
} from 'lucide-react';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Modal from '../../components/Modal';
import SEO from '../../components/common/SEO';
import SafeImage from '../../components/portfolio/SafeImage';
import PortfolioEditorSkeleton, { MediaLibrarySkeleton } from '../../components/portfolio/PortfolioEditorSkeleton';
import BrandedPortfolioCover from '../../components/portfolio/public/BrandedPortfolioCover';
import { PORTFOLIO_COVER_THEMES, getCoverThemePreset } from '../../utils/portfolioCoverThemes';
import { formatDoctorDisplayName, translatePortfolioSpecialty } from '../../utils/portfolioFormatters';
import { PORTFOLIO_FONT_STYLES } from '../../utils/portfolioFonts';
import { exportCasePoster } from '../../utils/exportCasePoster';
import { exportPortfolioPdf } from '../../utils/exportPortfolioPdf';
import { exportPortfolioJpeg } from '../../utils/exportPortfolioJpeg';
import { exportPortfolioPptx } from '../../utils/exportPortfolioPptx';
import CasePosterPreviewModal from '../../components/portfolio/CasePosterPreviewModal';
import PortfolioShareQrModal from '../../components/portfolio/PortfolioShareQrModal';
import PortfolioFlipbookModal from '../../components/portfolio/PortfolioFlipbookModal';
import FeaturedVideoEditorCard from '../../components/portfolio/FeaturedVideoEditorCard';
import ImageEditorModal from '../../components/common/ImageEditorModal';
import StagedImageCard from '../../components/common/StagedImageCard';
import { useAuthStore } from '../../store/authStore';
import { usePlan } from '../../hooks/usePlan';
import { CORE_VISIBILITY_KEYS } from '../../config/planCatalog';
import { PlanLockPill, QuotaMeterPill } from '../../components/subscription/PlanTeaserGate';
import api from '../../api/axios';
import {
  useMyPortfolio,
  useCreatePortfolio,
  useUpdatePortfolio,
  useUpdateVisibility,
  useUpdateShowcaseStyle,
  useUploadPortfolioCover,
  useUploadPortfolioCv,
  useDeletePortfolioCv,
  useTogglePortfolio,
  usePublishCase,
  useEditCase,
  useDeleteCase,
  useReorderCase,
  useToggleFeaturedCase,
  useMoveCasePosition,
  useUploadPortfolioImages,
  useMediaLibrary,
} from '../../hooks/usePortfolio';

// ════════════════════════════════════════════════
//  CONSTANTS
// ════════════════════════════════════════════════
const TREATMENT_TYPES = [
  'Surgery', 'Implant', 'Endo', 'Perio', 'Fixed', 'Removable', 'Restorative', 'General'
];
const MAX_CASE_IMAGES = 8;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validate device-picked image files (MIME, 5 MB limit, plan-aware remaining slots)
 * and return the bounded array ready for editing / uploading.
 */
function validateDeviceCaseFiles({
  files,
  selectedImages,
  maxImages = MAX_CASE_IMAGES,
  onLimitReached,
  setError,
  t,
}) {
  if (!files.length) return [];

  const cap = Math.min(MAX_CASE_IMAGES, Math.max(1, Number(maxImages) || MAX_CASE_IMAGES));
  const remainingSlots = cap - selectedImages.length;
  if (remainingSlots <= 0) {
    if (cap < MAX_CASE_IMAGES && typeof onLimitReached === 'function') {
      onLimitReached();
      return [];
    }
    setError(t('editor.maxImagesError', { max: cap, defaultValue: `Maximum of ${cap} images allowed per case.` }));
    return [];
  }

  const validFiles = [];
  const reasons = [];

  for (const file of files) {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      reasons.push(t('editor.allowedImageTypesError', 'Only JPG, PNG, and WebP images are allowed.'));
      continue;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      reasons.push(t('editor.imageSizeLimitError', 'Each image must be 5 MB or smaller.'));
      continue;
    }
    validFiles.push(file);
  }

  if (validFiles.length === 0) {
    setError([...new Set(reasons)].join(' ') || t('editor.noValidImagesError', 'No valid images selected.'));
    return [];
  }

  const toUpload = validFiles.slice(0, remainingSlots);
  if (validFiles.length > remainingSlots) {
    reasons.push(
      t('editor.partialUploadWarning', {
        remaining: remainingSlots,
        max: cap,
        defaultValue: `Only uploading ${remainingSlots} image(s) to stay within the ${cap}-image limit.`,
      }),
    );
  }

  setError([...new Set(reasons)].join(' '));
  return toUpload;
}

/**
 * Upload validated (and optionally edited) image files via the portfolio direct-upload mutation.
 */
function uploadDeviceCaseFiles({
  files,
  maxImages = MAX_CASE_IMAGES,
  uploadImages,
  setSelectedImages,
  setCoverImage,
  setError,
  onUploaded,
  t,
}) {
  if (!files?.length) return;
  const cap = Math.min(MAX_CASE_IMAGES, Math.max(1, Number(maxImages) || MAX_CASE_IMAGES));

  uploadImages(files, {
    onSuccess: (res) => {
      const uploadedUrls = Array.isArray(res?.urls) ? res.urls : [];
      if (uploadedUrls.length === 0) {
        setError(t('editor.noUrlsReturnedError', 'Upload completed, but no image URLs were returned.'));
        return;
      }
      setSelectedImages((prev) => {
        const merged = [...prev];
        for (const url of uploadedUrls) {
          if (!merged.includes(url) && merged.length < cap) {
            merged.push(url);
          }
        }
        setCoverImage((curr) => curr || merged[0] || '');
        return merged;
      });
      onUploaded?.();
    },
    onError: (err) => {
      setError(err?.response?.data?.message || t('editor.uploadImagesError', 'Failed to upload images. Please try again.'));
    },
  });
}

/**
 * Shared hook managing card-first staged device images with on-demand Crop/Edit
 * and safe objectURL lifecycle cleanup for AddCaseModal & EditCaseModal.
 */
function useStagedCaseImages({
  selectedImages,
  maxCaseImages,
  openUpgradeModal,
  uploadImages,
  setSelectedImages,
  setCoverImage,
  setError,
  t,
}) {
  const [stagedItems, setStagedItems] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const urlsRef = useRef(new Set());

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const clearStagedItems = () => {
    setStagedItems((prev) => {
      prev.forEach((item) => {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
          urlsRef.current.delete(item.previewUrl);
        }
      });
      return [];
    });
  };

  const handleFilesSelected = (pickedFiles) => {
    const combinedSelected = [
      ...selectedImages,
      ...stagedItems.map((item) => item.previewUrl),
    ];
    const valid = validateDeviceCaseFiles({
      files: pickedFiles,
      selectedImages: combinedSelected,
      maxImages: maxCaseImages,
      onLimitReached: () =>
        openUpgradeModal({
          defaultPlan: maxCaseImages < 6 ? 'pro' : 'elite',
          triggerFeature: 'maxCaseImages',
          quotaInfo: { current: combinedSelected.length, limit: maxCaseImages },
        }),
      setError,
      t,
    });
    if (valid.length === 0) return;

    const nextItems = valid.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      urlsRef.current.add(previewUrl);
      return { file, previewUrl, isEdited: false };
    });
    setStagedItems((prev) => [...prev, ...nextItems]);
  };

  const handleRemoveStaged = (idx) => {
    setStagedItems((prev) => {
      const target = prev[idx];
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        urlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleConfirmStagedEdit = (editedFiles) => {
    const editedFile = editedFiles?.[0];
    const targetIdx = editingIndex;
    setEditingIndex(null);
    if (targetIdx === null || !editedFile) return;

    setStagedItems((prev) =>
      prev.map((item, i) => {
        if (i !== targetIdx) return item;
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
          urlsRef.current.delete(item.previewUrl);
        }
        const previewUrl = URL.createObjectURL(editedFile);
        urlsRef.current.add(previewUrl);
        return {
          file: editedFile,
          previewUrl,
          isEdited: editedFile !== item.file,
        };
      }),
    );
  };

  const handleUploadStaged = (onDone) => {
    if (stagedItems.length === 0) {
      onDone?.();
      return;
    }
    uploadDeviceCaseFiles({
      files: stagedItems.map((item) => item.file),
      maxImages: maxCaseImages,
      uploadImages,
      setSelectedImages,
      setCoverImage,
      setError,
      onUploaded: () => {
        clearStagedItems();
        onDone?.();
      },
      t,
    });
  };

  return {
    stagedItems,
    editingIndex,
    setEditingIndex,
    handleFilesSelected,
    handleRemoveStaged,
    handleConfirmStagedEdit,
    handleUploadStaged,
  };
}

function StagedCasePhotosTray({ items, isUploading, onEdit, onRemove, onUploadAll }) {
  const { t } = useTranslation(['portfolio', 'common']);
  if (!items || items.length === 0) return null;

  return (
    <div className="border-2 border-primary/30 rounded-2xl p-3 sm:p-4 bg-primary/5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-base-content">
            {t('common:imageEditor.stagedTitle', {
              count: items.length,
              defaultValue: `Ready to Upload (${items.length})`,
            })}
          </p>
          <p className="text-[11px] text-base-content/65">
            {t('common:imageEditor.stagedHint', 'Tap Edit on any photo to crop, flip, or enhance before uploading.')}
          </p>
        </div>

        <button
          type="button"
          disabled={isUploading}
          onClick={() => onUploadAll?.()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-primary text-primary-content hover:bg-primary/90 shadow-md shadow-primary/20 transition-all cursor-pointer disabled:opacity-50"
        >
          {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          <span>
            {isUploading
              ? t('editor.uploadingShort', 'Uploading...')
              : t('common:imageEditor.uploadStagedBtn', {
                  count: items.length,
                  defaultValue: `Upload Selected (${items.length})`,
                })}
          </span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2.5">
        {items.map((item, idx) => (
          <StagedImageCard
            key={item.previewUrl}
            previewUrl={item.previewUrl}
            isEdited={Boolean(item.isEdited)}
            disabled={isUploading}
            onEdit={() => onEdit(idx)}
            onRemove={() => onRemove(idx)}
          />
        ))}
      </div>
    </div>
  );
}

function DeviceImageUploadZone({
  selectedCount,
  maxImages = MAX_CASE_IMAGES,
  isUploading,
  onFilesSelected,
  onUpgradeClick,
  compact = false,
}) {
  const { t } = useTranslation('portfolio');
  const cap = Math.min(MAX_CASE_IMAGES, Math.max(1, Number(maxImages) || MAX_CASE_IMAGES));
  const remaining = Math.max(0, cap - selectedCount);
  const atPlanCap = remaining === 0 && cap < MAX_CASE_IMAGES && typeof onUpgradeClick === 'function';
  const disabled = isUploading || (remaining === 0 && !atPlanCap);

  const handleChange = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (picked.length > 0) {
      onFilesSelected(picked);
    }
  };

  if (atPlanCap && !compact) {
    return (
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-2 border-dashed border-warning/40 bg-warning/5 rounded-2xl p-4">
        <div className="flex items-center gap-3 text-center sm:text-start">
          <div className="w-10 h-10 rounded-xl bg-warning/15 text-warning border border-warning/30 flex items-center justify-center shrink-0">
            <Lock size={18} />
          </div>
          <div>
            <p className="text-xs font-bold text-base-content">
              {t('editor.maxPhotosReached', { max: cap, defaultValue: `Maximum of ${cap} photos reached` })}
            </p>
            <p className="text-[11px] text-base-content/65">
              {t('cases.photoCapUpgradeHint', {
                max: cap,
                defaultValue: `Your current plan allows ${cap} photos per case. Upgrade to add more.`,
              })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onUpgradeClick}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-primary-content text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer shrink-0"
        >
          <Sparkles size={13} />
          <span>{t('cases.unlockMorePhotos', 'Unlock More Photos')}</span>
        </button>
      </div>
    );
  }

  if (compact) {
    return (
      <label
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
          disabled
            ? 'opacity-50 cursor-not-allowed bg-base-100 text-base-content/50 border-neutral-light'
            : 'cursor-pointer bg-primary/10 text-primary border-primary/30 hover:bg-primary/15'
        }`}
      >
        {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
        {isUploading
          ? t('editor.uploadingShort', 'Uploading...')
          : t('editor.uploadFromDeviceCount', { remaining, defaultValue: `Upload from Device (${remaining} left)` })}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled}
          className="hidden"
          onChange={handleChange}
        />
      </label>
    );
  }

  return (
    <label
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 border-2 border-dashed rounded-2xl p-4 transition-all ${
        disabled
          ? 'opacity-60 cursor-not-allowed border-neutral-light bg-base-100/50'
          : 'cursor-pointer border-primary/35 bg-primary/5 hover:border-primary hover:bg-primary/10'
      }`}
    >
      <div className="flex items-center gap-3 text-center sm:text-start">
        <div className="w-10 h-10 rounded-xl bg-base-200 border border-neutral-light flex items-center justify-center text-primary shrink-0">
          {isUploading ? <Loader2 size={20} className="animate-spin" /> : <Upload size={20} />}
        </div>
        <div>
          <p className="text-xs font-bold text-base-content">
            {isUploading
              ? t('editor.uploadingFromDevice', 'Uploading photos from device...')
              : remaining === 0
                ? t('editor.maxPhotosReached', { max: cap, defaultValue: `Maximum of ${cap} photos reached` })
                : t('editor.uploadFromDeviceGallery', 'Upload from Device / Gallery')}
          </p>
          <p className="text-[11px] text-base-content/60 tabular-nums">
            {t('editor.caseImageRequirements', {
              remaining,
              max: cap,
              defaultValue: `JPG, PNG, or WebP · Max 5 MB each · ${remaining} of ${cap} slots remaining`,
            })}
          </p>
        </div>
      </div>
      <span className="px-3.5 py-1.5 rounded-xl bg-primary text-primary-content text-[11px] font-bold shrink-0">
        {isUploading ? t('editor.uploadingShort', 'Uploading...') : t('editor.chooseFiles', 'Choose Files')}
      </span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={disabled}
        className="hidden"
        onChange={handleChange}
      />
    </label>
  );
}

function buildInitialCaptionMap(caseData) {
  const map = {};
  const imgs = Array.isArray(caseData?.selectedImages) ? caseData.selectedImages : [];
  const labels = Array.isArray(caseData?.stepLabels) ? caseData.stepLabels : [];
  imgs.forEach((url, idx) => {
    const val = typeof labels[idx] === 'string' ? labels[idx].trim().slice(0, 50) : '';
    if (url && val) map[url] = val;
  });
  return map;
}

function buildStepLabelsArray(selectedImages = [], captionMap = {}) {
  const mapped = selectedImages
    .slice(0, MAX_CASE_IMAGES)
    .map((url) => (typeof captionMap[url] === 'string' ? captionMap[url].trim().slice(0, 50) : ''));
  return mapped.some(Boolean) ? mapped : [];
}

function PhotoCaptionControl({ value = '', onChange, t, locked = false, onLockedClick = null }) {
  const [focused, setFocused] = useState(false);

  if (locked) {
    return (
      <div className="p-1.5 bg-base-100 border-t border-neutral-light">
        <button
          type="button"
          onClick={onLockedClick}
          className="w-full flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-base-200/80 hover:bg-primary/10 text-[10px] font-bold text-base-content/65 hover:text-primary border border-neutral-light cursor-pointer transition-colors"
        >
          <span className="truncate">{t('editor.optionalCaptionPlaceholder', 'Step caption')}</span>
          <PlanLockPill requiredPlan="pro" />
        </button>
      </div>
    );
  }
  const quickChips = [
    t('editor.captionChipBefore', 'Before'),
    t('editor.captionChipAfter', 'After'),
    t('editor.captionChipPreOp', 'Pre-op'),
    t('editor.captionChipXray', 'X-Ray'),
    t('editor.captionChipPostOp', 'Post-op'),
  ];

  return (
    <div className="p-1.5 bg-base-100 border-t border-neutral-light space-y-1.5">
      <input
        type="text"
        maxLength={50}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t('editor.optionalCaptionPlaceholder', 'Optional caption (e.g. Pre-op)')}
        className="w-full bg-base-200/80 text-base-content placeholder:text-base-content/45 border border-neutral-light rounded-lg px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary"
      />
      {focused && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {quickChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(chip);
              }}
              className="px-1.5 py-0.5 rounded-md bg-base-200 hover:bg-primary/15 text-[10px] font-semibold text-base-content/75 hover:text-primary border border-neutral-light transition-colors cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BeforeAfterStatusBar({ selectedImages, beforeImage, afterImage, onClear }) {
  const { t } = useTranslation('portfolio');
  if (selectedImages.length < 2) return null;
  const beforeIdx = beforeImage ? selectedImages.indexOf(beforeImage) : -1;
  const afterIdx = afterImage ? selectedImages.indexOf(afterImage) : -1;
  const hasAny = beforeIdx !== -1 || afterIdx !== -1;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-base-100 border border-neutral-light rounded-xl px-3.5 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2 text-base-content/80">
        <span className="font-bold uppercase text-[10px] tracking-wider text-base-content/60">
          {t('editor.beforeAfterSliderLabel', 'Before / After Slider:')}
        </span>
        {hasAny ? (
          <>
            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${beforeIdx !== -1 ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30' : 'bg-base-200 text-base-content/50 border border-neutral-light'}`}>
              {t('editor.beforeLabel', 'Before:')}{' '}
              {beforeIdx !== -1
                ? t('editor.photoNumber', { num: beforeIdx + 1, defaultValue: `Photo #${beforeIdx + 1}` })
                : t('editor.notSet', 'Not set')}
            </span>
            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${afterIdx !== -1 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' : 'bg-base-200 text-base-content/50 border border-neutral-light'}`}>
              {t('editor.afterLabel', 'After:')}{' '}
              {afterIdx !== -1
                ? t('editor.photoNumber', { num: afterIdx + 1, defaultValue: `Photo #${afterIdx + 1}` })
                : t('editor.notSet', 'Not set')}
            </span>
          </>
        ) : (
          <span className="text-[11px] text-base-content/60">
            {t('editor.beforeAfterHint', 'Optional — pick a Before & After photo below (defaults to first 2 photos).')}
          </span>
        )}
      </div>
      {hasAny && (
        <button
          type="button"
          onClick={onClear}
          className="text-[11px] font-bold text-base-content/60 hover:text-error transition-colors cursor-pointer"
        >
          {t('common:actions.clear', 'Clear')}
        </button>
      )}
    </div>
  );
}

const DEFAULT_VISIBILITY = Object.freeze({
  clinicInfo: true,
  yearsOfExperience: true,
  casesCount: true,
  bio: true,
  specialties: true,
  cv: true,
  whatsapp: true,
  phone: true,
  email: true,
  locationCard: true,
  socialLinks: true,
});

function VisibilityToggle({ visible, onToggle, label, locked = false }) {
  const { t } = useTranslation('portfolio');
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={visible}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer select-none shrink-0 ${
        locked
          ? 'bg-base-200 text-base-content/70 border-neutral-light hover:border-primary/40'
          : visible
            ? 'bg-primary/10 text-primary border-primary/25 hover:bg-primary/20'
            : 'bg-base-300 text-base-content/60 border-neutral-light hover:bg-base-200'
      }`}
      title={
        visible
          ? t('visibility.clickToHide', 'Visible on public portfolio. Click to hide.')
          : t('visibility.clickToShow', 'Hidden on public portfolio. Click to show.')
      }
    >
      {locked ? (
        <Lock size={11} className="shrink-0 text-primary" />
      ) : visible ? (
        <Eye size={13} className="shrink-0" />
      ) : (
        <EyeOff size={13} className="shrink-0 text-base-content/50" />
      )}
      <span>{label || (visible ? t('visibility.visible', 'Visible') : t('visibility.hidden', 'Hidden'))}</span>
      {locked && <PlanLockPill requiredPlan="pro" />}
    </button>
  );
}

function ProfileIdentityForm({
  portfolio,
  updatePortfolio,
  isUpdating,
  visibility,
  onToggleVisibility,
}) {
  const { t } = useTranslation(['portfolio', 'common']);
  const { can } = usePlan();
  const canAllVisibility = can('allowAllVisibilityFlags');
  const [slugInput, setSlugInput] = useState(portfolio.slug || '');
  const [bio, setBio] = useState(portfolio.bio || '');
  const [yearsOfExperience, setYearsOfExperience] = useState(portfolio.yearsOfExperience || 0);
  const [servicesInput, setServicesInput] = useState((portfolio.services || []).join(', '));
  const [contactEmail, setContactEmail] = useState(portfolio.contactEmail || '');
  const [contactPhone, setContactPhone] = useState(portfolio.contactPhone || '');
  const [clinicName, setClinicName] = useState(portfolio.clinicName || '');
  const [clinicAddress, setClinicAddress] = useState(portfolio.clinicAddress || '');
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [profileError, setProfileError] = useState('');
  const successTimerRef = useRef(null);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setUpdateSuccess(false);
    setProfileError('');
    if (successTimerRef.current) clearTimeout(successTimerRef.current);

    const payload = {
      bio,
      yearsOfExperience: parseInt(yearsOfExperience, 10) || 0,
      services: servicesInput.split(',').map((s) => s.trim()).filter(Boolean),
      contactEmail,
      contactPhone,
      clinicName,
      clinicAddress,
      showClinicInfo: visibility?.clinicInfo !== false,
      visibility,
    };

    const trimmedSlug = slugInput.trim().toLowerCase();
    if (trimmedSlug && trimmedSlug !== portfolio.slug) {
      payload.slug = trimmedSlug;
    }

    updatePortfolio(payload, {
      onSuccess: (updated) => {
        if (updated?.slug) setSlugInput(updated.slug);
        setUpdateSuccess(true);
        successTimerRef.current = setTimeout(() => setUpdateSuccess(false), 3000);
      },
      onError: (err) => {
        setProfileError(
          err?.response?.data?.message ||
            t('editor.saveProfileError', 'Failed to save profile changes. Please try again.'),
        );
      },
    });
  };

  const slugPreview = slugInput
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  return (
    <div className="bg-base-200 border border-neutral-light rounded-2xl overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-neutral-light flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Briefcase size={16} className="text-primary" />
          </div>
          <h2 className="text-base font-bold text-base-content">
            {t('editor.profileIdentity', 'Profile Identity')}
          </h2>
        </div>
        <AnimatePresence>
          {updateSuccess && (
            <motion.span
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="text-success text-xs font-bold flex items-center gap-1 bg-success/10 px-3 py-1.5 rounded-full"
            >
              <CheckCircle2 size={14} /> {t('editor.savedSuccess', 'Saved Successfully')}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <form onSubmit={handleSaveProfile} className="p-4 sm:p-6 space-y-6 sm:space-y-8">
        {profileError && (
          <div className="p-3.5 rounded-xl bg-error/10 border border-error/25 flex items-center gap-2.5 text-error text-xs font-bold">
            <AlertCircle size={16} className="shrink-0" />
            <span>{profileError}</span>
          </div>
        )}

        {/* Custom Portfolio URL / Slug */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-base-content flex items-center gap-2">
            <Link2 size={16} className="text-primary" />{' '}
            {t('editor.customUrl', 'Custom Portfolio URL')}
          </label>
          <div className="flex flex-col sm:flex-row sm:items-center rounded-xl border border-neutral-light bg-base-100 overflow-hidden focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
            <span className="px-4 py-2.5 sm:py-3 text-xs font-semibold text-base-content/55 bg-base-200/70 border-b sm:border-b-0 sm:border-e border-neutral-light select-all truncate">
              {window.location.origin}/portfolio/
            </span>
            <input
              type="text"
              value={slugInput}
              onChange={(e) => {
                setSlugInput(e.target.value);
                setProfileError('');
              }}
              placeholder={t('editor.slugPlaceholder', 'dr-your-name')}
              className="flex-1 bg-transparent py-2.5 sm:py-3 px-4 text-sm font-semibold text-base-content focus:outline-none"
            />
          </div>
          <p className="text-[11px] text-base-content/60">
            {t('editor.slugPatternHint', 'Letters, numbers, and hyphens only (3–60 characters). Preview:')}{' '}
            <span className="font-mono text-primary">/portfolio/{slugPreview || portfolio.slug}</span>
          </p>
        </div>

        {/* Bio */}
        <div
          className={`space-y-2 p-3.5 sm:p-4 rounded-xl border transition-all ${
            visibility?.bio === false
              ? 'opacity-75 bg-base-100/50 border-dashed border-base-content/20'
              : 'bg-base-100 border-neutral-light'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <label className="text-sm font-bold text-base-content flex items-center gap-2">
              {t('visibility.bio', 'Professional Summary')}
            </label>
            <VisibilityToggle
              visible={visibility?.bio !== false}
              onToggle={() => onToggleVisibility('bio')}
            />
          </div>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
            className="w-full bg-base-100 border border-neutral-light rounded-xl p-4 text-sm text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none leading-relaxed"
            placeholder={t(
              'editor.professionalSummaryPlaceholder',
              'Introduce yourself to patients. Mention your specialties, philosophy, and professional background...',
            )}
          />
        </div>

        {/* Experience and Services */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div
            className={`space-y-2 p-3.5 sm:p-4 rounded-xl border transition-all ${
              visibility?.yearsOfExperience === false
                ? 'opacity-75 bg-base-100/50 border-dashed border-base-content/20'
                : 'bg-base-100 border-neutral-light'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-bold text-base-content">
                {t('visibility.yearsOfExperience', 'Years of Clinical Experience')}
              </label>
              <VisibilityToggle
                visible={visibility?.yearsOfExperience !== false}
                locked={!canAllVisibility}
                onToggle={() => onToggleVisibility('yearsOfExperience')}
              />
            </div>
            <div className="relative">
              <Clock className="absolute start-4 top-1/2 -translate-y-1/2 text-base-content/60" size={16} />
              <input
                type="number"
                value={yearsOfExperience}
                onChange={(e) => setYearsOfExperience(e.target.value)}
                min="0"
                className="w-full bg-base-100 border border-neutral-light rounded-xl py-3 ps-10 pe-4 text-sm text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>
          </div>

          <div
            className={`space-y-2 p-3.5 sm:p-4 rounded-xl border transition-all ${
              visibility?.specialties === false
                ? 'opacity-75 bg-base-100/50 border-dashed border-base-content/20'
                : 'bg-base-100 border-neutral-light'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-bold text-base-content">
                {t('visibility.specialties', 'Clinical Specialties')}
              </label>
              <VisibilityToggle
                visible={visibility?.specialties !== false}
                locked={!canAllVisibility}
                onToggle={() => onToggleVisibility('specialties')}
              />
            </div>
            <input
              type="text"
              value={servicesInput}
              onChange={(e) => setServicesInput(e.target.value)}
              placeholder={t('editor.specialtiesPlaceholder', 'e.g. Implants, Cosmetic Dentistry, Orthodontics')}
              className="w-full bg-base-100 border border-neutral-light rounded-xl py-3 px-4 text-sm text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
            <p className="text-[10px] text-base-content/60 font-medium">
              {t('editor.separateWithCommas', 'Separate specialties with commas.')}
            </p>
          </div>
        </div>

        {/* Contact Information */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-neutral-light">
          {/* Public Inquiry Email */}
          <div
            className={`space-y-2 p-3.5 sm:p-4 rounded-xl border transition-all ${
              visibility?.email === false
                ? 'opacity-75 bg-base-100/50 border-dashed border-base-content/20'
                : 'bg-base-100 border-neutral-light'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-bold text-base-content flex items-center gap-2">
                <Mail size={16} className="text-primary shrink-0" />
                <span className="truncate">{t('visibility.email', 'Public Inquiry Email')}</span>
              </label>
              <VisibilityToggle
                visible={visibility?.email !== false}
                locked={!canAllVisibility}
                onToggle={() => onToggleVisibility('email')}
              />
            </div>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder={t('editor.emailPlaceholder', 'dr.name@example.com')}
              className="w-full bg-base-100 border border-neutral-light rounded-xl py-3 px-4 text-sm text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>

          {/* WhatsApp / Phone with dual toggles */}
          <div
            className={`space-y-2 p-3.5 sm:p-4 rounded-xl border transition-all ${
              visibility?.whatsapp === false && visibility?.phone === false
                ? 'opacity-75 bg-base-100/50 border-dashed border-base-content/20'
                : 'bg-base-100 border-neutral-light'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-bold text-base-content flex items-center gap-2">
                <Phone size={16} className="text-[#25D366] shrink-0" />
                <span className="truncate">{t('editor.whatsappPhone', 'WhatsApp / Phone')}</span>
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                <VisibilityToggle
                  visible={visibility?.whatsapp !== false}
                  onToggle={() => onToggleVisibility('whatsapp')}
                  label={`${t('visibility.waPrefix', 'WA')}: ${visibility?.whatsapp !== false ? t('visibility.visible', 'Visible') : t('visibility.hidden', 'Hidden')}`}
                />
                <VisibilityToggle
                  visible={visibility?.phone !== false}
                  locked={!canAllVisibility}
                  onToggle={() => onToggleVisibility('phone')}
                  label={`${t('visibility.callPrefix', 'Call')}: ${visibility?.phone !== false ? t('visibility.visible', 'Visible') : t('visibility.hidden', 'Hidden')}`}
                />
              </div>
            </div>
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder={t('editor.phonePlaceholder', '+20 123 456 7890')}
              className="w-full bg-base-100 border border-neutral-light rounded-xl py-3 px-4 text-sm text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
        </div>

        {/* Clinic Information (Name & Location Card) */}
        <div className="space-y-4 pt-4 border-t border-neutral-light">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Clinic Name */}
            <div
              className={`space-y-2 p-3.5 sm:p-4 rounded-xl border transition-all ${
                visibility?.clinicInfo === false
                  ? 'opacity-75 bg-base-100/50 border-dashed border-base-content/20'
                  : 'bg-base-100 border-neutral-light'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-bold text-base-content flex items-center gap-2">
                  <MapPin size={16} className="text-error shrink-0" />
                  <span className="truncate">{t('visibility.clinicInfo', 'Clinic Name & Location')}</span>
                </label>
                <VisibilityToggle
                  visible={visibility?.clinicInfo !== false}
                  onToggle={() => onToggleVisibility('clinicInfo')}
                />
              </div>
              <input
                type="text"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                placeholder={t('editor.clinicNamePlaceholder', 'e.g. Dental Care Center')}
                className="w-full bg-base-100 border border-neutral-light rounded-xl py-3 px-4 text-sm text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>

            {/* Clinic Address (Location Card) */}
            <div
              className={`space-y-2 p-3.5 sm:p-4 rounded-xl border transition-all ${
                visibility?.locationCard === false
                  ? 'opacity-75 bg-base-100/50 border-dashed border-base-content/20'
                  : 'bg-base-100 border-neutral-light'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-bold text-base-content flex items-center gap-2">
                  <MapPin size={16} className="text-primary shrink-0" />
                  <span className="truncate">{t('visibility.locationCard', 'Clinic Location Card')}</span>
                </label>
                <VisibilityToggle
                  visible={visibility?.locationCard !== false}
                  locked={!canAllVisibility}
                  onToggle={() => onToggleVisibility('locationCard')}
                />
              </div>
              <input
                type="text"
                value={clinicAddress}
                onChange={(e) => setClinicAddress(e.target.value)}
                placeholder={t('editor.clinicAddressPlaceholder', 'Full street address or city...')}
                className="w-full bg-base-100 border border-neutral-light rounded-xl py-3 px-4 text-sm text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>
          </div>
        </div>

        {/* Header Badges & Social Links Visibility Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-neutral-light">
          {/* Documented Cases Count Badge */}
          <div
            className={`space-y-2 p-3.5 sm:p-4 rounded-xl border transition-all ${
              visibility?.casesCount === false
                ? 'opacity-75 bg-base-100/50 border-dashed border-base-content/20'
                : 'bg-base-100 border-neutral-light'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Briefcase size={16} className="text-primary shrink-0" />
                <span className="text-sm font-bold text-base-content truncate">
                  {t('visibility.casesCount', 'Documented Cases Badge')}
                </span>
              </div>
              <VisibilityToggle
                visible={visibility?.casesCount !== false}
                locked={!canAllVisibility}
                onToggle={() => onToggleVisibility('casesCount')}
              />
            </div>
            <p className="text-[11px] text-base-content/60 leading-relaxed">
              {t('visibility.casesCountDesc', 'Display the documented cases trust badge in your public portfolio header banner.')}
            </p>
          </div>

          {/* Social Media Links */}
          <div
            className={`space-y-2 p-3.5 sm:p-4 rounded-xl border transition-all ${
              visibility?.socialLinks === false
                ? 'opacity-75 bg-base-100/50 border-dashed border-base-content/20'
                : 'bg-base-100 border-neutral-light'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Link2 size={16} className="text-primary shrink-0" />
                <span className="text-sm font-bold text-base-content truncate">
                  {t('visibility.socialLinks', 'Social Media Links')}
                </span>
              </div>
              <VisibilityToggle
                visible={visibility?.socialLinks !== false}
                locked={!canAllVisibility}
                onToggle={() => onToggleVisibility('socialLinks')}
              />
            </div>
            <p className="text-[11px] text-base-content/60 leading-relaxed">
              {t('visibility.socialLinksDesc', 'Display external profiles and social media icons on your public portfolio page.')}
            </p>
          </div>
        </div>

        <div className="pt-4 flex items-center justify-end">
          <button
            type="submit"
            disabled={isUpdating}
            className="bg-primary text-primary-content px-10 py-3 rounded-xl font-bold text-sm hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-primary/20 cursor-pointer"
          >
            {isUpdating ? <Loader2 className="animate-spin" size={20} /> : t('editor.applyChanges', 'Apply Profile Changes')}
          </button>
        </div>
      </form>
    </div>
  );
}

/**
 * Generate a compact windowed page list with ellipsis (at most 7 items).
 */
function getWindowedPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) pages.push(i);
    return pages;
  }

  const pages = [1];
  if (currentPage > 3) {
    pages.push('ellipsis-left');
  }

  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (currentPage <= 3) {
    pages.push(2, 3, 4);
  } else if (currentPage >= totalPages - 2) {
    pages.push(totalPages - 3, totalPages - 2, totalPages - 1);
  } else {
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
  }

  if (currentPage < totalPages - 2) {
    pages.push('ellipsis-right');
  }

  pages.push(totalPages);

  const unique = [];
  const seenNumbers = new Set();
  for (const item of pages) {
    if (typeof item === 'number') {
      if (!seenNumbers.has(item)) {
        seenNumbers.add(item);
        unique.push(item);
      }
    } else {
      unique.push(item);
    }
  }
  return unique;
}

// Inline clinical SVG illustrations for empty-portfolio mini previews & live poster sample demo
const SAMPLE_PREOP_SVG_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#18181B"/>
        <stop offset="100%" stop-color="#09090B"/>
      </linearGradient>
    </defs>
    <rect width="600" height="750" fill="url(#bg)"/>
    <circle cx="300" cy="360" r="220" fill="#27272A" opacity="0.45"/>
    <path d="M210 230 C165 230 140 285 150 350 C162 425 205 510 228 595 C240 632 272 628 282 570 L296 470 C300 450 300 450 304 470 L318 570 C328 628 360 632 372 595 C395 510 438 425 450 350 C460 285 435 230 390 230 C345 230 328 258 300 258 C272 258 255 230 210 230 Z" fill="#52525B" stroke="#E4E4E7" stroke-width="10"/>
    <path d="M236 285 C255 340 252 445 246 530 M364 285 C345 340 348 445 354 530" stroke="#EA580C" stroke-width="7" stroke-linecap="round" fill="none"/>
    <text x="300" y="690" text-anchor="middle" fill="#A1A1AA" font-family="sans-serif" font-size="22" font-weight="bold">DIAGNOSTIC PRE-OP</text>
  </svg>`
)}`;

const SAMPLE_POSTOP_SVG_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750">
    <defs>
      <linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1E3A8A"/>
        <stop offset="100%" stop-color="#0F172A"/>
      </linearGradient>
    </defs>
    <rect width="600" height="750" fill="url(#bg2)"/>
    <circle cx="300" cy="360" r="225" fill="#2563EB" opacity="0.24"/>
    <path d="M210 230 C165 230 140 285 150 350 C162 425 205 510 228 595 C240 632 272 628 282 570 L296 470 C300 450 300 450 304 470 L318 570 C328 628 360 632 372 595 C395 510 438 425 450 350 C460 285 435 230 390 230 C345 230 328 258 300 258 C272 258 255 230 210 230 Z" fill="#F8FAFC" stroke="#93C5FD" stroke-width="10"/>
    <path d="M242 292 C258 345 256 440 250 518 M358 292 C342 345 344 440 350 518" stroke="#2563EB" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M235 258 Q300 292 365 258" stroke="#60A5FA" stroke-width="8" stroke-linecap="round" fill="none"/>
    <text x="300" y="690" text-anchor="middle" fill="#DBEAFE" font-family="sans-serif" font-size="22" font-weight="bold">RESTORED RESULT</text>
  </svg>`
)}`;

function buildSamplePreviewCase(styleId, isArabic) {
  const categoryByStyle = {
    'radiograph-split': isArabic ? 'علاج جذور' : 'Endodontics',
    'surgical-filmstrip': isArabic ? 'زراعة الأسنان' : 'Implant',
    'clinical-signature': isArabic ? 'تجميل الأسنان' : 'Cosmetic',
    classic: isArabic ? 'ترميم وتجميل' : 'Restorative',
  };
  const cat = categoryByStyle[styleId] || categoryByStyle.classic;
  return {
    _id: `sample-${styleId}`,
    title: isArabic ? 'حالة سريرية تجريبية · ترميم متكامل' : 'Sample Case · Full Clinical Restoration',
    description: isArabic
      ? 'معاينة توضيحية لشكل عرض الحالات السريرية قبل وبعد.'
      : 'Sample visual preview showing how your clinical photos and stage captions render in this style.',
    treatmentType: [cat],
    category: cat,
    beforeImage: SAMPLE_PREOP_SVG_URI,
    afterImage: SAMPLE_POSTOP_SVG_URI,
    coverImage: SAMPLE_POSTOP_SVG_URI,
    images: [SAMPLE_PREOP_SVG_URI, SAMPLE_POSTOP_SVG_URI],
    selectedImages: [SAMPLE_PREOP_SVG_URI, SAMPLE_POSTOP_SVG_URI],
    stepLabels: isArabic ? ['قبل العلاج', 'النتيجة النهائية'] : ['Pre-op', 'Final Result'],
  };
}

function MiniDentalIcon({ variant = 'tooth', className = 'w-5 h-5' }) {
  if (variant === 'radiograph') {
    return (
      <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
        <rect x="2" y="2" width="32" height="32" rx="4" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.5" />
        <path d="M12.5 9C10 9 8.5 11.5 9.2 14.8C9.8 18.2 12 22.4 13.2 26.8C13.8 28.8 15.6 28.6 16.2 25.5L17.2 20.6C17.5 19.4 18.5 19.4 18.8 20.6L19.8 25.5C20.4 28.6 22.2 28.8 22.8 26.8C24 22.4 26.2 18.2 26.8 14.8C27.5 11.5 26 9 23.5 9C21.2 9 19.8 10.6 18 10.6C16.2 10.6 14.8 9 12.5 9Z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.6" />
        <path d="M14.4 13.2C15.2 16 15.1 20 14.7 23.5M21.6 13.2C20.8 16 20.9 20 21.3 23.5" stroke="#EA580C" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <path d="M12.5 8.5C9.5 8.5 7.8 11.2 8.4 14.8C9 18.6 11.4 23 12.8 27.6C13.4 29.6 15.4 29.4 16 26L17.2 20.4C17.5 19.2 18.5 19.2 18.8 20.4L20 26C20.6 29.4 22.6 29.6 23.2 27.6C24.6 23 27 18.6 27.6 14.8C28.2 11.2 26.5 8.5 23.5 8.5C21 8.5 19.8 10.2 18 10.2C16.2 10.2 15 8.5 12.5 8.5Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

// ════════════════════════════════════════════════
//  MAIN EDITOR PAGE
// ════════════════════════════════════════════════
export default function PortfolioEditorPage() {
  const { t, i18n } = useTranslation(['portfolio', 'subscription']);
  const location = useLocation();
  const navigate = useNavigate();
  const [prefillCase, setPrefillCase] = useState(() => location.state?.prefillCase || null);
  const isArabic = i18n.language?.startsWith('ar');
  const user = useAuthStore((s) => s.user);
  const { can, getLimit, limits, openUpgradeModal } = usePlan();
  const canAllVisibility = can('allowAllVisibilityFlags');
  const canCustomCover = can('allowCustomCover');
  const canHideBranding = can('allowHideBranding');
  const canCvUpload = can('allowCvUpload');
  const canLookbookPdf = can('allowLookbookPdf');
  const canJpegExport = can('allowJpegExport');
  const canPptxExport = can('allowPptxExport');
  const canFlipbook = can('allowFlipbook');
  const canCustomFont = can('allowCustomFont');
  const canPosterDownload = can('allowPosterDownload');
  const canPinAndCaption = can('allowCaseCaptionsAndPinning');
  const canPortfolioVideo = can('allowPortfolioVideo');
  const allowedCoverThemes = limits.allowedCoverThemes || ['clinical-blue'];
  const allowedShowcaseStyles = limits.allowedShowcaseStyles || ['classic'];
  const maxPublishedCases = getLimit('maxPublishedCases');
  const maxCaseImagesLimit = getLimit('maxCaseImages') || MAX_CASE_IMAGES;
  const [page, setPage] = useState(1);
  const limit = 12;
  const [selectedCategory, setSelectedCategory] = useState('');
  const { data: portfolio, isLoading } = useMyPortfolio(page, limit, selectedCategory);

  const totalPages = portfolio?.pagination?.totalPages || 1;
  const casesSectionRef = useRef(null);
  const stylePickerRef = useRef(null);

  useEffect(() => {
    if (portfolio && page > totalPages) {
      setPage(Math.max(1, totalPages));
    }
  }, [portfolio, page, totalPages]);

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages || newPage === page) return;
    setPage(newPage);
    if (casesSectionRef.current) {
      casesSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const { mutate: createPortfolio, isPending: isCreating } = useCreatePortfolio();
  const { mutate: updatePortfolio, isPending: isUpdating } = useUpdatePortfolio();
  const { mutate: updateVisibilityMutation } = useUpdateVisibility();
  const { mutate: updateShowcaseStyle, isPending: isUpdatingStyle } = useUpdateShowcaseStyle();
  const { mutate: uploadCoverPhoto, isPending: isUploadingCover } = useUploadPortfolioCover();
  const { mutate: uploadCv, isPending: isUploadingCv } = useUploadPortfolioCv();
  const { mutate: deleteCv, isPending: isDeletingCv } = useDeletePortfolioCv();
  const { mutate: togglePortfolio, isPending: isToggling } = useTogglePortfolio();
  const { mutate: deleteCase } = useDeleteCase();

  // Local visibility overrides for optimistic UI
  const [localVisibility, setLocalVisibility] = useState({});

  // Merge server visibility with local user overrides and defaults
  const visibility = {
    ...DEFAULT_VISIBILITY,
    ...(portfolio?.visibility || {}),
    ...(portfolio?.showClinicInfo === false && portfolio?.visibility?.clinicInfo === undefined ? { clinicInfo: false } : {}),
    ...localVisibility,
  };

  const handleToggleVisibility = (key) => {
    if (!CORE_VISIBILITY_KEYS.has(key) && !canAllVisibility) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'allowAllVisibilityFlags',
      });
      return;
    }
    const nextVal = visibility[key] === false;
    const updated = {
      ...visibility,
      [key]: nextVal,
    };
    setLocalVisibility((prev) => ({
      ...prev,
      [key]: nextVal,
    }));
    updateVisibilityMutation(updated, {
      onSuccess: () => {
        setLocalVisibility((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      },
      onError: () => {
        setLocalVisibility((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        toast.error(t('visibility.updateError', 'Failed to update visibility'));
      },
    });
  };

  const handleShowAllVisibility = () => {
    if (!canAllVisibility) {
      const hasHiddenCore = Array.from(CORE_VISIBILITY_KEYS).some((k) => visibility[k] === false);
      if (!hasHiddenCore) {
        openUpgradeModal({
          defaultPlan: 'pro',
          triggerFeature: 'allowAllVisibilityFlags',
        });
        return;
      }
      const coreVisible = {
        ...visibility,
        clinicInfo: true,
        bio: true,
        whatsapp: true,
      };
      setLocalVisibility({ clinicInfo: true, bio: true, whatsapp: true });
      updateVisibilityMutation(coreVisible, {
        onSuccess: () => {
          setLocalVisibility({});
          toast.success(t('visibility.allShownToast', 'All public fields are now visible'));
        },
        onError: () => {
          setLocalVisibility({});
          toast.error(t('visibility.updateError', 'Failed to update visibility'));
        },
      });
      return;
    }

    const allVisible = {
      clinicInfo: true,
      yearsOfExperience: true,
      casesCount: true,
      bio: true,
      specialties: true,
      cv: true,
      whatsapp: true,
      phone: true,
      email: true,
      locationCard: true,
      socialLinks: true,
    };
    setLocalVisibility(allVisible);
    updateVisibilityMutation(allVisible, {
      onSuccess: () => {
        setLocalVisibility({});
        toast.success(t('visibility.allShownToast', 'All public fields are now visible'));
      },
      onError: () => {
        setLocalVisibility({});
        toast.error(t('visibility.updateError', 'Failed to update visibility'));
      },
    });
  };

  const visibleCount = Object.keys(DEFAULT_VISIBILITY).filter((k) => visibility[k] !== false).length;
  const totalAllCases = portfolio?.totalAllCases ?? (portfolio?.publishedCases?.length || 0);
  const featuredCasesCount = (portfolio?.publishedCases || []).filter((c) => c.isFeatured).length;

  // Modal states
  const [addCaseModal, setAddCaseModal] = useState(() => Boolean(location.state?.prefillCase));
  const [editCaseModal, setEditCaseModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [shareQrModalOpen, setShareQrModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Cover feedback state
  const [coverError, setCoverError] = useState('');
  const [coverSaved, setCoverSaved] = useState(false);
  const [stagedCover, setStagedCover] = useState(null);
  const [isCoverEditorOpen, setIsCoverEditorOpen] = useState(false);
  const stagedCoverUrlRef = useRef('');

  useEffect(() => {
    return () => {
      if (stagedCoverUrlRef.current) {
        URL.revokeObjectURL(stagedCoverUrlRef.current);
        stagedCoverUrlRef.current = '';
      }
    };
  }, []);

  // CV feedback state
  const [cvError, setCvError] = useState('');
  const [cvSaved, setCvSaved] = useState(false);
  const [isPreviewingCv, setIsPreviewingCv] = useState(false);
  const [cvPreviewUrl, setCvPreviewUrl] = useState('');
  const cvPreviewUrlRef = useRef('');

  useEffect(() => {
    return () => {
      if (cvPreviewUrlRef.current) {
        URL.revokeObjectURL(cvPreviewUrlRef.current);
        cvPreviewUrlRef.current = '';
      }
    };
  }, []);

  // Showcase Style feedback state
  const [styleSaved, setStyleSaved] = useState(false);
  const styleSavedTimerRef = useRef(null);
  const [posterExportingCaseId, setPosterExportingCaseId] = useState(null);
  const [posterPreviewCase, setPosterPreviewCase] = useState(null);
  const [posterPreviewStyleOverride, setPosterPreviewStyleOverride] = useState(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef(null);
  const [exportFormat, setExportFormat] = useState(null);
  const [exportProgress, setExportProgress] = useState(null);
  const [flipbookOpen, setFlipbookOpen] = useState(false);
  const [flipbookCases, setFlipbookCases] = useState(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutsideClick = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setExportMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [exportMenuOpen]);

  // Tab state
  const [activeTab, setActiveTab] = useState(() => (location.state?.prefillCase ? 'cases' : 'profile')); // 'profile' | 'cases'

  // Claimed portfolio data from Landing Page Hero
  const [claimedData] = useState(() => {
    try {
      const stored = sessionStorage.getItem('dentstory_claimed_portfolio');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const handleCreatePortfolio = () => {
    const payload = {};
    if (claimedData?.claimedSlug) {
      payload.slug = claimedData.claimedSlug;
    }
    createPortfolio(payload, {
      onSuccess: () => {
        try {
          sessionStorage.removeItem('dentstory_claimed_portfolio');
        } catch {
          // ignore storage error
        }
      },
    });
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/portfolio/${portfolio.slug}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    if (!portfolio.isPublished) {
      toast(
        t(
          'editor.draftCopyReminder',
          'Link copied! Remember to click "Go Live Now" before patients can view your portfolio.',
        ),
        {
          icon: <AlertTriangle size={16} className="text-warning shrink-0" />,
          duration: 4500,
        },
      );
    }
  };

  const flashCoverSaved = () => {
    setCoverSaved(true);
    setTimeout(() => setCoverSaved(false), 2500);
  };

  const clearStagedCover = () => {
    if (stagedCoverUrlRef.current) {
      URL.revokeObjectURL(stagedCoverUrlRef.current);
      stagedCoverUrlRef.current = '';
    }
    setStagedCover(null);
  };

  const handleCoverFileSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCoverError('');
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setCoverError(t('editor.allowedImageTypesError', 'Only JPG, PNG, and WebP images are allowed.'));
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setCoverError(t('editor.coverSizeLimitError', 'Cover photo must be 5 MB or smaller.'));
      return;
    }
    clearStagedCover();
    const previewUrl = URL.createObjectURL(file);
    stagedCoverUrlRef.current = previewUrl;
    setStagedCover({ file, previewUrl, isEdited: false });
  };

  const handleConfirmCoverEdit = (editedFiles) => {
    const file = editedFiles?.[0];
    setIsCoverEditorOpen(false);
    if (!file || !stagedCover) return;
    if (stagedCoverUrlRef.current) {
      URL.revokeObjectURL(stagedCoverUrlRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    stagedCoverUrlRef.current = previewUrl;
    setStagedCover({
      file,
      previewUrl,
      isEdited: file !== stagedCover.file,
    });
  };

  const handleSaveStagedCover = () => {
    if (!stagedCover?.file || isUploadingCover) return;
    setCoverError('');
    uploadCoverPhoto(stagedCover.file, {
      onSuccess: () => {
        clearStagedCover();
        flashCoverSaved();
      },
      onError: (err) =>
        setCoverError(err?.response?.data?.message || t('editor.coverUploadError', 'Failed to upload cover photo.')),
    });
  };

  const handleRemoveCoverPhoto = () => {
    setCoverError('');
    updatePortfolio({ coverPhoto: null }, {
      onSuccess: () => flashCoverSaved(),
      onError: (err) =>
        setCoverError(err?.response?.data?.message || t('editor.coverRemoveError', 'Failed to remove cover photo.')),
    });
  };

  const handleSelectCoverTheme = (themeId) => {
    if (!allowedCoverThemes.includes(themeId)) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'allowedCoverThemes',
      });
      return;
    }
    setCoverError('');
    updatePortfolio({ coverTheme: themeId }, {
      onSuccess: () => flashCoverSaved(),
      onError: (err) =>
        setCoverError(err?.response?.data?.message || t('editor.coverThemeError', 'Failed to update cover theme.')),
    });
  };

  const handleToggleHideBranding = () => {
    if (!canHideBranding) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'allowHideBranding',
      });
      return;
    }
    updatePortfolio({ hideBranding: !portfolio?.hideBranding }, {
      onSuccess: () => flashCoverSaved(),
      onError: (err) =>
        setCoverError(
          err?.response?.data?.message || t('editor.brandingVisibilityError', 'Failed to update branding visibility.'),
        ),
    });
  };

  const handleSelectFontStyle = (fontId) => {
    if (!canCustomFont && fontId !== 'modern') {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'allowCustomFont',
      });
      return;
    }
    setCoverError('');
    updatePortfolio({ fontStyle: fontId }, {
      onSuccess: () => flashCoverSaved(),
      onError: (err) =>
        setCoverError(
          err?.response?.data?.message || t('fonts.updateError', 'Failed to update typography style.'),
        ),
    });
  };

  const flashStyleSaved = () => {
    setStyleSaved(true);
    if (styleSavedTimerRef.current) clearTimeout(styleSavedTimerRef.current);
    styleSavedTimerRef.current = setTimeout(() => setStyleSaved(false), 2500);
  };

  const handleSelectShowcaseStyle = (styleId) => {
    if (!allowedShowcaseStyles.includes(styleId)) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'allowedShowcaseStyles',
      });
      return;
    }
    updateShowcaseStyle(styleId, {
      onSuccess: () => {
        flashStyleSaved();
        toast.success(t('editor.savedSuccess', 'Saved Successfully'));
      },
      onError: (err) => {
        toast.error(err?.response?.data?.message || t('editor.styleUpdateError', 'Failed to update showcase style.'));
      },
    });
  };

  const getShowcaseStyleLabel = (styleId = 'classic') => {
    switch (styleId) {
      case 'surgical-filmstrip':
        return t('editor.styleFilmstrip', 'Surgical Filmstrip');
      case 'radiograph-split':
        return t('editor.styleRadiograph', 'Radiograph Split');
      case 'clinical-signature':
        return t('editor.styleSignature', 'Clinical Signature');
      default:
        return t('editor.styleClassic', 'Clinical Classic');
    }
  };

  const handlePreviewStyleCard = (styleId) => {
    const firstCase = portfolio?.publishedCases?.[0] || null;
    setPosterPreviewStyleOverride(styleId);
    setPosterPreviewCase(firstCase || buildSamplePreviewCase(styleId, isArabic));
  };

  const handleJumpToStylePicker = () => {
    setActiveTab('profile');
    setTimeout(() => {
      stylePickerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 90);
  };

  const handleDownloadCasePoster = async (c) => {
    if (!canPosterDownload) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'allowPosterDownload',
      });
      return;
    }
    if (posterExportingCaseId) return;
    setPosterExportingCaseId(c._id);
    try {
      const effectiveStyle =
        c.cardStyle && c.cardStyle !== 'inherit'
          ? c.cardStyle
          : portfolio?.showcaseStyle || 'classic';

      await exportCasePoster({
        caseData: c,
        dentistName: user?.name ? formatDoctorDisplayName(user.name, isArabic) : 'Dentist',
        clinicName: portfolio?.clinicName || '',
        style: effectiveStyle,
        isArabic,
      });
      toast.success(t('public.posterGenerated', 'Social poster exported successfully!'));
    } catch (err) {
      console.error('Error generating poster:', err);
      toast.error(t('public.posterFailed', 'Failed to generate social poster.'));
    } finally {
      setPosterExportingCaseId(null);
    }
  };

  const loadAllPortfolioCasesForExport = async () => {
    const publishedInMemory = (portfolio?.publishedCases || []).filter(
      (c) => c?.isPublished !== false,
    );
    let exportCases = publishedInMemory;
    let resolvedTotalCount = totalAllCases;

    if (
      portfolio?.slug &&
      publishedInMemory.length < 40 &&
      totalAllCases > publishedInMemory.length
    ) {
      const res = await api.get(
        `/api/portfolio/public/${encodeURIComponent(portfolio.slug)}?page=1&limit=40`,
      );
      const fetched = (res?.data?.cases || []).filter((c) => c?.isPublished !== false);
      if (fetched.length > 0) {
        exportCases = fetched;
      }
      if (typeof res?.data?.pagination?.totalItems === 'number') {
        resolvedTotalCount = res.data.pagination.totalItems;
      }
    }

    const payloadPortfolio = {
      ...portfolio,
      visibility,
      dentist: portfolio?.dentist || {
        name: user?.name || '',
        profilePhoto: user?.profilePhoto || null,
      },
    };

    return { payloadPortfolio, exportCases, resolvedTotalCount };
  };

  const handleExportFormat = async (format) => {
    setExportMenuOpen(false);
    if (format === 'pdf' && !canLookbookPdf) {
      openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowLookbookPdf' });
      return;
    }
    if (format === 'jpeg' && !canJpegExport) {
      openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowJpegExport' });
      return;
    }
    if (format === 'pptx' && !canPptxExport) {
      openUpgradeModal({ defaultPlan: 'elite', triggerFeature: 'allowPptxExport' });
      return;
    }
    if (format === 'flipbook' && !canFlipbook) {
      openUpgradeModal({ defaultPlan: 'elite', triggerFeature: 'allowFlipbook' });
      return;
    }
    if (exportFormat || !portfolio) return;

    setExportFormat(format);
    setExportProgress(null);
    try {
      const { payloadPortfolio, exportCases, resolvedTotalCount } =
        await loadAllPortfolioCasesForExport();

      if (format === 'flipbook') {
        setFlipbookCases(exportCases);
        setFlipbookOpen(true);
        return;
      }

      if (format === 'pdf') {
        await exportPortfolioPdf({
          portfolio: payloadPortfolio,
          cases: exportCases,
          totalCasesCount: resolvedTotalCount,
          slug: portfolio?.slug,
          isArabic,
          onProgress: (progress) => setExportProgress(progress),
        });
        toast.success(t('editor.pdfExported', 'Portfolio PDF exported!'));
      } else if (format === 'jpeg') {
        await exportPortfolioJpeg({
          portfolio: payloadPortfolio,
          cases: exportCases,
          totalCasesCount: resolvedTotalCount,
          slug: portfolio?.slug,
          isArabic,
          onProgress: (progress) => setExportProgress(progress),
        });
        toast.success(t('exports.jpegSuccess', 'JPEG Image Pack exported!'));
      } else if (format === 'pptx') {
        await exportPortfolioPptx({
          portfolio: payloadPortfolio,
          cases: exportCases,
          slug: portfolio?.slug,
          isArabic,
          onProgress: (progress) => setExportProgress(progress),
        });
        toast.success(t('exports.pptxSuccess', 'PowerPoint source exported!'));
      }
    } catch (err) {
      console.error(`Error exporting portfolio (${format}):`, err);
      toast.error(
        format === 'pdf'
          ? t('editor.pdfFailed', 'Failed to generate portfolio PDF.')
          : t('exports.exportFailed', 'Failed to generate portfolio export.'),
      );
    } finally {
      setExportFormat(null);
      setExportProgress(null);
    }
  };

  const flashCvSaved = () => {
    setCvSaved(true);
    setTimeout(() => setCvSaved(false), 2500);
  };

  const handleCvFileSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCvError('');
    if (file.type !== 'application/pdf') {
      setCvError(t('editor.cvPdfOnly', 'Only PDF documents are allowed.'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCvError(t('editor.cvSizeLimit', 'CV file must be 5 MB or smaller.'));
      return;
    }
    uploadCv(file, {
      onSuccess: () => {
        flashCvSaved();
        toast.success(t('editor.savedSuccess', 'CV updated successfully'));
      },
      onError: (err) => {
        const msg = err?.response?.data?.message || t('editor.cvUploadFailed', 'Failed to upload CV.');
        setCvError(msg);
        toast.error(msg);
      },
    });
  };

  const handleRemoveCv = () => {
    setCvError('');
    deleteCv(undefined, {
      onSuccess: () => {
        flashCvSaved();
        toast.success(t('editor.savedSuccess', 'CV removed successfully'));
      },
      onError: (err) => {
        const msg = err?.response?.data?.message || t('editor.cvRemoveFailed', 'Failed to remove CV.');
        setCvError(msg);
        toast.error(msg);
      },
    });
  };

  const handleCloseCvPreview = () => {
    if (cvPreviewUrlRef.current) {
      URL.revokeObjectURL(cvPreviewUrlRef.current);
      cvPreviewUrlRef.current = '';
    }
    setCvPreviewUrl('');
  };

  const handlePreviewCv = async () => {
    if (!portfolio?.cvUrl || isPreviewingCv) return;
    try {
      setIsPreviewingCv(true);
      const res = await api.get('/api/portfolio/me/cv/preview', { responseType: 'blob' });
      const blobUrl = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      if (cvPreviewUrlRef.current) {
        URL.revokeObjectURL(cvPreviewUrlRef.current);
      }
      cvPreviewUrlRef.current = blobUrl;
      setCvPreviewUrl(blobUrl);
    } catch (err) {
      console.error('CV Preview error:', err);
      toast.error(t('editor.cvPreviewError', 'Failed to load CV preview.'));
    } finally {
      setIsPreviewingCv(false);
    }
  };

  const { mutate: reorderCase } = useReorderCase();
  const { mutate: toggleFeaturedMutation, isPending: isTogglingFeatured } = useToggleFeaturedCase();
  const { mutate: movePositionMutation, isPending: isMovingPosition } = useMoveCasePosition();

  const [rankPopoverCaseId, setRankPopoverCaseId] = useState(null);
  const [directRankInput, setDirectRankInput] = useState('');

  const handleReorder = (caseId, direction) => {
    if (!canPinAndCaption) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'allowCaseCaptionsAndPinning',
      });
      return;
    }
    reorderCase(
      { caseId, direction },
      {
        onSuccess: () => {
          toast.success(t('toast.caseReordered', 'Cases reordered successfully'));
        },
        onError: (err) => {
          toast.error(err?.response?.data?.message || t('cases.reorderError', 'Failed to reorder cases'));
        },
      }
    );
  };

  const handleToggleFeatured = (caseId, isFeatured) => {
    if (!canPinAndCaption) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'allowCaseCaptionsAndPinning',
      });
      return;
    }
    toggleFeaturedMutation(
      { caseId, isFeatured },
      {
        onSuccess: (data) => {
          toast.success(
            data?.isFeatured
              ? t('cases.casePinned', 'Case featured and pinned to top')
              : t('cases.caseUnpinned', 'Case unpinned')
          );
        },
        onError: (err) => {
          toast.error(err?.response?.data?.message || t('cases.featureUpdateError', 'Failed to update featured status'));
        },
      }
    );
  };

  const handleMovePosition = (caseId, targetPosition) => {
    if (!canPinAndCaption) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'allowCaseCaptionsAndPinning',
      });
      return;
    }
    const pos = parseInt(targetPosition, 10);
    if (isNaN(pos) || pos < 1) {
      toast.error(t('editor.rankInvalidToast', 'Please enter a valid rank position.'));
      return;
    }
    movePositionMutation(
      { caseId, position: pos },
      {
        onSuccess: () => {
          setRankPopoverCaseId(null);
          toast.success(t('cases.positionUpdated', 'Case position updated successfully'));
        },
        onError: (err) => {
          toast.error(err?.response?.data?.message || t('toast.updateError', 'Failed to move case position'));
        },
      }
    );
  };

  const handleDirectRankSubmit = (caseId) => {
    handleMovePosition(caseId, directRankInput);
  };

  const handleDeleteCase = (caseId) => {
    deleteCase(caseId, {
      onSuccess: () => {
        setConfirmDelete(null);
        if (page > 1 && portfolio?.publishedCases?.length === 1) {
          setPage((p) => Math.max(1, p - 1));
        }
      },
    });
  };

  // ── Loading state ──
  if (isLoading) {
    return <PortfolioEditorSkeleton />;
  }

  // ── No portfolio yet — show creation CTA ──
  if (!portfolio) {
    return (
      <div className="space-y-5 sm:space-y-6">
        <SEO title={t('editor.title', 'Portfolio Editor')} noindex />
        <div>
          <h1 className="text-xl lg:text-2xl font-extrabold text-base-content tracking-tight">
            {t('editor.portfolioLabel', 'Portfolio')}
          </h1>
          <p className="text-xs sm:text-sm text-base-content/70 mt-0.5">
            {t('editor.createSubtitle', 'Create your public portfolio to showcase your dental work.')}
          </p>
        </div>

        <Card className="p-8 sm:p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-5">
            <Briefcase size={32} className="text-primary" />
          </div>
          <h2 className="text-xl font-extrabold text-base-content mb-2">
            {t('editor.createPortfolioTitle', 'Create Your Portfolio')}
          </h2>
          <p className="text-sm text-base-content/60 max-w-md mx-auto mb-6">
            {t(
              'editor.createPortfolioDesc',
              'Build a beautiful, shareable page to showcase your clinical work to patients and colleagues. Like Behance, but for dentists.',
            )}
          </p>

          <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 max-w-md mx-auto mb-8 text-start">
            <h3 className="text-sm font-bold text-primary mb-3 flex items-center gap-2">
              <AlertCircle size={16} /> {t('editor.howToAddPhotos', 'How to build your portfolio?')}
            </h3>
            <p className="text-xs text-base-content/70 leading-relaxed mb-3">
              {t('editor.howToAddPhotosDesc', 'You can start showcasing your work right away in two easy ways:')}
            </p>
            <ol className="text-xs text-base-content/70 list-decimal list-inside space-y-2 ms-1 font-medium">
              <li>
                <strong>{t('editor.howToBuildList.step1Bold', 'Upload directly from your phone or computer gallery')}</strong>{' '}
                {t('editor.howToBuildList.step1Rest', '(up to 8 photos per case).')}
              </li>
              <li>
                {t('editor.howToBuildList.step2Pre', 'Or pick existing clinical photos from your')}{' '}
                <strong>{t('editor.howToBuildList.step2Library', 'Session Media Library')}</strong>.
              </li>
              <li>
                {t('editor.howToBuildList.step3Pre', 'Mark your')}{' '}
                <strong>{t('editor.howToBuildList.step3Mid', 'Before & After')}</strong>{' '}
                {t('editor.howToBuildList.step3Post', 'photos, preview your draft, and go live!')}
              </li>
            </ol>
          </div>
          {claimedData?.claimedSlug && (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-primary/10 border border-primary/20 text-xs font-bold text-primary mb-6 max-w-md mx-auto">
              <Link2 size={15} className="shrink-0 text-primary" />
              <span className="truncate">
                {t('editor.reservedLink', 'Reserved Link:')}{' '}
                <span className="font-mono underline">dentstory.site/portfolio/{claimedData.claimedSlug}</span>
              </span>
            </div>
          )}

          <Button
            onClick={handleCreatePortfolio}
            loading={isCreating}
            className="px-8"
          >
            <Plus size={18} />
            {claimedData?.claimedSlug
              ? t('editor.createPortfolioSlug', {
                  slug: claimedData.claimedSlug,
                  defaultValue: `Create Portfolio (${claimedData.claimedSlug})`,
                })
              : t('editor.createBtn', 'Create Portfolio')}
          </Button>
        </Card>
      </div>
    );
  }

  // ── Portfolio exists — show editor ──
  const publicUrl = `${window.location.origin}/portfolio/${portfolio.slug}`;

  return (
    <div className="space-y-5 sm:space-y-6">
      <SEO title={t('editor.title', 'Portfolio Editor')} noindex />

      {/* ── 1. Identity Dashboard Header ── */}
      <div className="bg-base-200 border border-neutral-light shadow-sm rounded-2xl p-4 sm:p-6 relative z-30">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
          <div className="absolute top-0 end-0 w-64 h-64 bg-primary/5 rounded-full -me-32 -mt-32" />
        </div>

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 shrink-0">
              <Globe className="text-primary" size={26} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-base-content tracking-tight">
                  {t('editor.publicPortfolio', 'Public Portfolio')}
                </h1>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${portfolio.isPublished
                  ? 'bg-success/10 text-success border-success/20'
                  : 'bg-warning/15 text-warning border-warning/30'
                  }`}>
                  {portfolio.isPublished ? t('editor.live', 'Live') : t('editor.draft', 'Draft')}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 max-w-full">
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-base-content/65 hover:text-primary transition-colors min-w-0 max-w-full truncate"
                >
                  <Link2 size={12} className="text-primary shrink-0" />
                  <span className="truncate">{publicUrl}</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  title={copied ? t('editor.copiedUrl', 'Copied!') : t('editor.copyPortfolioUrl', 'Copy URL')}
                  aria-label={copied ? t('editor.copiedUrl', 'Copied!') : t('editor.copyPortfolioUrl', 'Copy URL')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-base-100 hover:bg-base-300 text-base-content/75 hover:text-primary border border-neutral-light transition-all cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <Check size={12} className="text-success shrink-0" />
                      <span className="text-success font-extrabold text-[10px]">{t('editor.copiedUrl', 'Copied!')}</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} className="shrink-0" />
                      <span className="text-[10px] font-bold">{t('editor.copyPortfolioUrl', 'Copy URL')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto shrink-0">
            {/* Toggle Published */}
            <button
              type="button"
              disabled={isToggling}
              onClick={() => togglePortfolio()}
              className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all border disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${portfolio.isPublished
                ? 'bg-base-100 text-error border-error/30 hover:bg-error/5'
                : 'bg-primary text-primary-content border-transparent hover:bg-primary/90 shadow-lg shadow-primary/20'
                }`}
            >
              {isToggling ? (
                <Loader2 size={16} className="animate-spin" />
              ) : portfolio.isPublished ? (
                <GlobeLock size={16} />
              ) : (
                <Globe size={16} />
              )}
              {isToggling
                ? t('editor.updatingStatus', 'Updating...')
                : portfolio.isPublished
                  ? t('editor.unpublish', 'Unpublish')
                  : t('editor.goLive', 'Go Live Now')}
            </button>

            {/* Copy, Preview & PDF Export (Always available — Preview Draft when unpublished) */}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <a
                href={publicUrl}
                target="_blank"
                rel="noreferrer"
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 hover:text-primary transition-all whitespace-nowrap"
              >
                <Eye size={16} className="shrink-0" />
                <span>
                  {portfolio.isPublished
                    ? t('editor.preview', 'Preview')
                    : t('editor.previewDraft', 'Preview Draft')}
                </span>
              </a>
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-base-100 text-base-content/75 border border-neutral-light hover:border-primary/40 hover:text-primary transition-all cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check size={16} className="text-success shrink-0" /> : <Share2 size={16} className="shrink-0" />}
                <span>{copied ? t('editor.copied', 'Copied') : t('editor.share', 'Share')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShareQrModalOpen(true)}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-bold bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 hover:text-primary transition-all cursor-pointer whitespace-nowrap"
                title={t('shareQr.title', 'Share & Reception QR Code')}
              >
                <QrCode size={16} className="text-primary shrink-0" />
                <span>{t('shareQr.btnLabel', 'QR Code')}</span>
              </button>
              <div className="relative z-30 flex-1 sm:flex-none" ref={exportMenuRef}>
                <button
                  type="button"
                  disabled={Boolean(exportFormat)}
                  onClick={() => setExportMenuOpen((prev) => !prev)}
                  aria-expanded={exportMenuOpen}
                  aria-haspopup="menu"
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 hover:text-primary transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {exportFormat ? (
                    <Loader2 size={16} className="animate-spin shrink-0 text-primary" />
                  ) : (
                    <FileDown size={16} className="shrink-0 text-primary" />
                  )}
                  <span>
                    {exportFormat
                      ? `${t('exports.generating', 'Exporting...')}${
                          exportProgress ? ` (${exportProgress.current}/${exportProgress.total})` : ''
                        }`
                      : t('exports.menuBtn', 'Export & Formats')}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`shrink-0 transition-transform duration-200 ${exportMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                <AnimatePresence>
                  {exportMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      role="menu"
                      className="absolute end-0 mt-2 w-64 sm:w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-base-200 border border-neutral-light shadow-2xl z-50 p-1.5 space-y-1"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExportFormat('pdf')}
                        className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl text-start hover:bg-base-100 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <FileDown size={15} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-base-content truncate">
                              {t('exports.pdfTitle', 'Lookbook PDF (.pdf)')}
                            </p>
                            <p className="text-[11px] text-base-content/60 truncate">
                              {t('exports.pdfDesc', 'Multi-page A4 print & WhatsApp brochure')}
                            </p>
                          </div>
                        </div>
                        {!canLookbookPdf && <PlanLockPill requiredPlan="pro" />}
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExportFormat('jpeg')}
                        className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl text-start hover:bg-base-100 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-info/10 text-info flex items-center justify-center shrink-0">
                            <Images size={15} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-base-content truncate">
                              {t('exports.jpegTitle', 'JPEG Image Pack (.zip)')}
                            </p>
                            <p className="text-[11px] text-base-content/60 truncate">
                              {t('exports.jpegDesc', 'High-DPI pages ready for social & WhatsApp')}
                            </p>
                          </div>
                        </div>
                        {!canJpegExport && <PlanLockPill requiredPlan="pro" />}
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExportFormat('pptx')}
                        className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl text-start hover:bg-base-100 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-warning/15 text-warning flex items-center justify-center shrink-0">
                            <Presentation size={15} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-base-content truncate">
                              {t('exports.pptxTitle', 'PowerPoint Source (.pptx)')}
                            </p>
                            <p className="text-[11px] text-base-content/60 truncate">
                              {t('exports.pptxDesc', 'Editable 16:9 clinical lecture deck')}
                            </p>
                          </div>
                        </div>
                        {!canPptxExport && <PlanLockPill requiredPlan="elite" />}
                      </button>

                      <div className="border-t border-neutral-light my-1" />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExportFormat('flipbook')}
                        className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl text-start hover:bg-base-100 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-success/10 text-success flex items-center justify-center shrink-0">
                            <BookOpen size={15} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-base-content truncate">
                              {t('exports.flipbookTitle', 'Interactive Online Flipbook')}
                            </p>
                            <p className="text-[11px] text-base-content/60 truncate">
                              {canFlipbook
                                ? t('exports.flipbookDescActive', 'Live on your public portfolio')
                                : t('exports.flipbookDescPreview', 'Preview reader · Elite unlocks public link')}
                            </p>
                          </div>
                        </div>
                        {!canFlipbook && <PlanLockPill requiredPlan="elite" />}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Full-Width 2-Step Interactive Journey Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
        {/* Step 1: Profile & Visibility */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('profile');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`group relative text-start p-4 sm:p-5 rounded-2xl transition-all duration-200 cursor-pointer ${
            activeTab === 'profile'
              ? 'border-2 border-primary bg-primary/5 ring-4 ring-primary/10 shadow-sm'
              : 'bg-base-100 border border-neutral-light hover:border-primary/50 hover:bg-base-200/50 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  activeTab === 'profile'
                    ? 'bg-primary text-primary-content shadow-sm shadow-primary/25'
                    : 'bg-base-200 text-base-content/70 group-hover:text-primary group-hover:bg-primary/10'
                }`}
              >
                <User size={20} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                      activeTab === 'profile'
                        ? 'bg-primary/15 text-primary'
                        : 'bg-base-200 text-base-content/60'
                    }`}
                  >
                    {t('editor.step1Badge', 'Step 1')}
                  </span>
                  {activeTab === 'profile' && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                      {t('editor.activeStatus', 'Active')}
                    </span>
                  )}
                </div>
                <h2 className="text-base sm:text-lg font-bold text-base-content mt-1 truncate">
                  {t('editor.step1Title', 'Profile & Visibility')}
                </h2>
              </div>
            </div>

            <div className="shrink-0 flex items-center pt-1">
              {activeTab !== 'profile' && (
                <ChevronRight
                  size={18}
                  className="text-base-content/40 group-hover:text-primary group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5 transition-all"
                />
              )}
            </div>
          </div>

          <p className="text-xs text-base-content/65 mt-2.5 line-clamp-1">
            {t('editor.step1Subtitle', 'Bio, specialties, CV & field visibility')}
          </p>

          {/* Live Status Indicators */}
          <div className="flex flex-wrap items-center gap-2 mt-3.5 pt-3 border-t border-neutral-light/60">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-base-200 text-base-content/80 border border-neutral-light/80">
              <Eye size={12} className="text-primary shrink-0" />
              <span>{visibleCount}/11 {t('editor.visibleFields', 'Fields Visible')}</span>
            </span>
            {portfolio?.cvUrl && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-primary/10 text-primary border border-primary/20">
                <FileText size={12} className="shrink-0" />
                <span>{t('editor.cvAttached', 'CV Attached')}</span>
              </span>
            )}
          </div>
        </button>

        {/* Step 2: Clinical Cases */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('cases');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`group relative text-start p-4 sm:p-5 rounded-2xl transition-all duration-200 cursor-pointer ${
            activeTab === 'cases'
              ? 'border-2 border-primary bg-primary/5 ring-4 ring-primary/10 shadow-sm'
              : 'bg-base-100 border border-neutral-light hover:border-primary/50 hover:bg-base-200/50 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  activeTab === 'cases'
                    ? 'bg-primary text-primary-content shadow-sm shadow-primary/25'
                    : 'bg-base-200 text-base-content/70 group-hover:text-primary group-hover:bg-primary/10'
                }`}
              >
                <ImageIcon size={20} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                      activeTab === 'cases'
                        ? 'bg-primary/15 text-primary'
                        : 'bg-base-200 text-base-content/60'
                    }`}
                  >
                    {t('editor.step2Badge', 'Step 2')}
                  </span>
                  {activeTab === 'cases' && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                      {t('editor.activeStatus', 'Active')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <h2 className="text-base sm:text-lg font-bold text-base-content truncate">
                    {t('editor.step2Title', 'Clinical Cases')}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-primary/10 text-primary border border-primary/25">
                    {totalAllCases}
                  </span>
                </div>
              </div>
            </div>

            <div className="shrink-0 flex items-center pt-1">
              {activeTab !== 'cases' && (
                <ChevronRight
                  size={18}
                  className="text-base-content/40 group-hover:text-primary group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5 transition-all"
                />
              )}
            </div>
          </div>

          <p className="text-xs text-base-content/65 mt-2.5 line-clamp-1">
            {t('editor.step2Subtitle', 'Before & after cases, categories & priority')}
          </p>

          {/* Live Status Indicators */}
          <div className="flex flex-wrap items-center gap-2 mt-3.5 pt-3 border-t border-neutral-light/60">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-base-200 text-base-content/80 border border-neutral-light/80">
              <span>{totalAllCases} {t('editor.totalCases', 'Cases Documented')}</span>
            </span>
            {featuredCasesCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-warning/15 text-warning-content dark:text-warning border border-warning/30">
                <Star size={12} className="text-warning fill-warning shrink-0" />
                <span>{featuredCasesCount} {t('editor.pinnedCases', 'Pinned to Top')}</span>
              </span>
            )}
          </div>
        </button>
      </div>

      {activeTab === 'profile' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key="profile" className="space-y-6">
          {/* ── Public Portfolio Visibility Master Bar ── */}
          <div className="bg-base-200 border border-neutral-light rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <Eye size={20} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-base-content">
                    {t('visibility.summaryTitle', 'Public Portfolio Visibility Controls')}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/25">
                    {visibleCount} / 11 {t('visibility.visible', 'Visible')}
                  </span>
                </div>
                <p className="text-xs text-base-content/60 mt-0.5">
                  {t('visibility.summarySubtitle', 'fields currently visible to visitors')}
                </p>
              </div>
            </div>

            {visibleCount < 11 && (
              <button
                type="button"
                onClick={handleShowAllVisibility}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-primary text-primary-content hover:bg-primary/90 transition-all shadow-md shadow-primary/20 shrink-0 cursor-pointer"
              >
                <Eye size={14} />
                <span>{t('visibility.showAll', 'Show All')}</span>
              </button>
            )}
          </div>

          {/* ── Account Identity Shortcut (Avatar & Display Name) ── */}
          <div className="bg-base-200 border border-neutral-light rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-14 h-14 rounded-full overflow-hidden ring-2 ring-primary/25 bg-base-100 shrink-0">
                <SafeImage
                  src={user?.profilePhoto?.url}
                  alt={user?.name || 'Doctor profile'}
                  className="w-full h-full object-cover"
                  fallback={<User size={24} className="text-primary/40" />}
                  fallbackClassName="w-full h-full flex items-center justify-center bg-primary/10"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-bold text-base-content truncate">
                  {formatDoctorDisplayName(user?.name || 'Dentist', isArabic)}
                </p>
                <p className="text-xs text-base-content/60">
                  {t(
                    'editor.accountIdentityDesc',
                    'Your public portfolio displays your account profile photo and display name.',
                  )}
                </p>
              </div>
            </div>
            <Link
              to="/profile"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 hover:text-primary transition-all shrink-0"
            >
              <span>{t('editor.updateAccountSettingsBtn', 'Update Photo & Name in Account Settings')}</span>
              <ExternalLink size={13} />
            </Link>
          </div>

          {/* ── Profile Cover Appearance Customizer ── */}
          {(() => {
            const activeCoverTheme = portfolio.coverTheme || 'clinical-blue';
            const activePreset = getCoverThemePreset(activeCoverTheme);
            const hasCustomCover = Boolean(portfolio.coverPhoto);
            return (
              <div className="bg-base-200 border border-neutral-light rounded-2xl overflow-hidden shadow-sm">
                <div className="px-4 sm:px-6 py-4 border-b border-neutral-light flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <ImageIcon size={16} className="text-primary" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-base-content">
                        {t('editor.coverAppearanceTitle', 'Profile Cover Appearance')}
                      </h2>
                      <p className="text-[11px] text-base-content/60">
                        {t(
                          'editor.coverAppearanceSubtitle',
                          'Upload a custom clinic banner or choose a curated clinical preset.',
                        )}
                      </p>
                    </div>
                  </div>
                  {coverSaved && (
                    <span className="text-success text-xs font-bold flex items-center gap-1 bg-success/10 px-3 py-1.5 rounded-full shrink-0">
                      <CheckCircle2 size={14} /> {t('editor.updatedBadge', 'Updated')}
                    </span>
                  )}
                </div>

                <div className="p-4 sm:p-6 space-y-5">
                  {coverError && (
                    <div className="p-3.5 rounded-xl bg-error/10 border border-error/20 flex items-center gap-2.5 text-error text-xs font-bold">
                      <AlertCircle size={16} className="shrink-0" />
                      <span>{coverError}</span>
                    </div>
                  )}

                  {/* Live Branded DentStory Cover Preview */}
                  <BrandedPortfolioCover
                    coverPhoto={stagedCover ? { url: stagedCover.previewUrl } : portfolio.coverPhoto}
                    coverTheme={activeCoverTheme}
                    alt={t('editor.coverAppearanceTitle', 'Profile cover preview')}
                    className="w-full h-36 sm:h-44 rounded-2xl"
                    patternId="editor-portfolio-cover-grid"
                    compact
                    interactive={false}
                  >
                    <span
                      className={`absolute bottom-3 start-3 z-10 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-md border ${
                        !hasCustomCover && !stagedCover && activePreset.isLightSurface
                          ? 'bg-base-100/85 text-base-content border-neutral-light dark:bg-white/15 dark:text-white dark:border-white/20'
                          : 'bg-black/45 text-white border-white/15'
                      }`}
                    >
                      {stagedCover
                        ? stagedCover.isEdited
                          ? t('common:imageEditor.editedBadge', 'Edited')
                          : t('common:imageEditor.previewBadge', 'Preview')
                        : hasCustomCover
                          ? t('editor.customCoverBadge', 'Custom Cover Photo')
                          : activePreset.name}
                    </span>
                  </BrandedPortfolioCover>

                  {/* Staged Cover Controls Card */}
                  {stagedCover && (
                    <div className="p-3 rounded-xl border border-primary/35 bg-primary/5 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-16 h-9 rounded-lg overflow-hidden border border-primary/30 bg-base-200 shrink-0">
                          <img
                            src={stagedCover.previewUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-base-content truncate max-w-[180px]">
                              {stagedCover.file.name}
                            </span>
                            {stagedCover.isEdited && (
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
                          disabled={isUploadingCover}
                          onClick={() => setIsCoverEditorOpen(true)}
                          title={t('common:imageEditor.editPhoto', 'Edit & Crop')}
                          aria-label={t('common:imageEditor.editPhoto', 'Edit & Crop')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 transition-colors cursor-pointer"
                        >
                          <Crop size={13} className="text-primary" />
                          <span>{t('common:imageEditor.editPhoto', 'Edit & Crop')}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isUploadingCover}
                          onClick={handleSaveStagedCover}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-primary text-primary-content hover:bg-primary/90 shadow-sm cursor-pointer disabled:opacity-50"
                        >
                          {isUploadingCover ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                          <span>{t('common:imageEditor.saveCoverBtn', 'Save Cover')}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isUploadingCover}
                          onClick={clearStagedCover}
                          title={t('common:actions.cancel', 'Cancel')}
                          aria-label={t('common:actions.cancel', 'Cancel')}
                          className="p-1.5 rounded-xl bg-base-100 text-base-content/70 border border-neutral-light hover:text-error hover:border-error/40 transition-colors cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Upload / Remove Cover Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {!canCustomCover ? (
                        <button
                          type="button"
                          onClick={() =>
                            openUpgradeModal({
                              defaultPlan: 'pro',
                              triggerFeature: 'allowCustomCover',
                            })
                          }
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 transition-all cursor-pointer"
                        >
                          <Upload size={15} className="text-primary" />
                          <span>{t('editor.uploadCoverPhoto', 'Upload Cover Photo')}</span>
                          <PlanLockPill requiredPlan="pro" />
                        </button>
                      ) : (
                        <label
                          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                            isUploadingCover
                              ? 'opacity-60 cursor-not-allowed bg-base-100 text-base-content/60 border-neutral-light'
                              : 'cursor-pointer bg-primary text-primary-content border-primary hover:bg-primary/90 shadow-md shadow-primary/20'
                          }`}
                        >
                          {isUploadingCover ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                          <span>
                            {isUploadingCover
                              ? t('editor.uploadingCover', 'Uploading Cover...')
                              : t('editor.uploadCoverPhoto', 'Upload Cover Photo')}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={isUploadingCover}
                            className="hidden"
                            onChange={handleCoverFileSelect}
                          />
                        </label>
                      )}

                      {hasCustomCover && (
                        <button
                          type="button"
                          disabled={isUpdating || isUploadingCover}
                          onClick={handleRemoveCoverPhoto}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-base-100 text-error border border-error/30 hover:bg-error/10 disabled:opacity-50 transition-all cursor-pointer"
                        >
                          <Trash2 size={14} />
                          <span>{t('editor.removeCoverPhoto', 'Remove Cover Photo')}</span>
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-base-content/60">
                      {t('editor.coverRequirements', 'JPG, PNG, or WebP · Max 5 MB · Recommended 1600×500')}
                    </p>
                  </div>

                  {/* Curated Cover Theme Presets */}
                  <div className="pt-4 border-t border-neutral-light space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-base-content">
                        {t('editor.curatedCoverPresets', 'Curated Cover Presets')}
                      </span>
                      {hasCustomCover && (
                        <span className="text-[11px] text-base-content/60">
                          {t('editor.customCoverOverrideHint', 'Shown whenever no custom cover photo is set')}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {PORTFOLIO_COVER_THEMES.map((preset) => {
                        const isSelected = activeCoverTheme === preset.id;
                        const isThemeLocked = !allowedCoverThemes.includes(preset.id);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleSelectCoverTheme(preset.id)}
                            className={`group text-start rounded-xl p-2 bg-base-100 border-2 transition-all cursor-pointer disabled:opacity-60 ${
                              isSelected
                                ? 'border-primary shadow-md shadow-primary/15'
                                : 'border-neutral-light hover:border-primary/40'
                            }`}
                          >
                            <div className={`w-full h-12 rounded-lg relative overflow-hidden border border-black/10 ${preset.swatchClass}`}>
                              {isSelected && (
                                <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-primary text-primary-content flex items-center justify-center shadow">
                                  <Check size={12} strokeWidth={3} />
                                </span>
                              )}
                              {isThemeLocked && (
                                <span className="absolute top-1.5 start-1.5">
                                  <PlanLockPill requiredPlan="pro" />
                                </span>
                              )}
                            </div>
                            <p className="mt-2 text-xs font-bold text-base-content truncate px-0.5">
                              {preset.name}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Hide DentStory Branding Pill Toggle (Pro+) */}
                  <div className="pt-4 border-t border-neutral-light flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-base-content">
                          {t('subscription:featureLabels.allowHideBranding')}
                        </span>
                        {!canHideBranding && <PlanLockPill requiredPlan="pro" />}
                      </div>
                      <p className="text-[11px] text-base-content/60">
                        {isArabic
                          ? 'إخفاء شارة DentStory من أعلى البورتفوليو العام وتذييله.'
                          : 'Hide the DentStory branding badge from your public portfolio cover.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={handleToggleHideBranding}
                      aria-pressed={Boolean(portfolio?.hideBranding)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        !canHideBranding
                          ? 'bg-base-100 text-base-content/70 border-neutral-light hover:border-primary/40'
                          : portfolio?.hideBranding
                            ? 'bg-primary text-primary-content border-primary'
                            : 'bg-base-100 text-base-content/75 border-neutral-light hover:border-primary/40'
                      }`}
                    >
                      {!canHideBranding ? <Lock size={12} /> : portfolio?.hideBranding ? <EyeOff size={13} /> : <Eye size={13} />}
                      <span>
                        {portfolio?.hideBranding && canHideBranding
                          ? (isArabic ? 'مخفي' : 'Branding Hidden')
                          : (isArabic ? 'ظاهر' : 'Visible')}
                      </span>
                    </button>
                  </div>

                  {/* Typography / Font Style Selector (Pro+) */}
                  {(() => {
                    const currentFont = portfolio?.fontStyle || 'modern';
                    return (
                      <div className="pt-4 border-t border-neutral-light space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <Type size={14} className="text-primary shrink-0" />
                              <span className="text-xs font-bold text-base-content">
                                {t('fonts.sectionTitle', 'Portfolio Typography')}
                              </span>
                              {!canCustomFont && <PlanLockPill requiredPlan="pro" />}
                            </div>
                            <p className="text-[11px] text-base-content/60">
                              {t('fonts.sectionSubtitle', 'Curated Latin & Arabic font pairing for your public portfolio and Flipbook.')}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {PORTFOLIO_FONT_STYLES.map((preset) => {
                            const isActiveFont = currentFont === preset.id;
                            const isLockedFont = !canCustomFont && preset.id !== 'modern';
                            const labelKey =
                              preset.id === 'editorial'
                                ? 'fonts.editorialTitle'
                                : preset.id === 'classic'
                                  ? 'fonts.classicTitle'
                                  : 'fonts.modernTitle';
                            const descKey =
                              preset.id === 'editorial'
                                ? 'fonts.editorialDesc'
                                : preset.id === 'classic'
                                  ? 'fonts.classicDesc'
                                  : 'fonts.modernDesc';
                            const fallbackLabel =
                              preset.id === 'editorial'
                                ? 'Editorial Serif'
                                : preset.id === 'classic'
                                  ? 'Clinical Classic'
                                  : 'Modern Sans';
                            const fallbackDesc =
                              preset.id === 'editorial'
                                ? 'Playfair Display + Amiri'
                                : preset.id === 'classic'
                                  ? 'Plus Jakarta + Tajawal'
                                  : 'Inter + Cairo';

                            return (
                              <button
                                key={preset.id}
                                type="button"
                                disabled={isUpdating}
                                onClick={() => handleSelectFontStyle(preset.id)}
                                className={`relative rounded-xl border p-3 text-start transition-all cursor-pointer ${
                                  isActiveFont
                                    ? 'border-primary ring-2 ring-primary/25 bg-primary/5'
                                    : 'border-neutral-light bg-base-100 hover:border-primary/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                  <span
                                    style={{
                                      fontFamily: isArabic
                                        ? preset.headingFontAr
                                        : preset.headingFontEn,
                                    }}
                                    className="text-base font-black text-base-content leading-none"
                                  >
                                    {isArabic ? 'أبجد' : 'Aa'}
                                  </span>
                                  {isLockedFont ? (
                                    <Lock size={13} className="text-base-content/50 shrink-0" />
                                  ) : isActiveFont ? (
                                    <CheckCircle2 size={14} className="text-primary shrink-0" />
                                  ) : null}
                                </div>
                                <p className="text-xs font-bold text-base-content truncate">
                                  {t(labelKey, fallbackLabel)}
                                </p>
                                <p className="text-[11px] text-base-content/60 truncate">
                                  {t(descKey, fallbackDesc)}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })()}

          {/* ── Editorial Showcase Style Selector ── */}
          {(() => {
            const currentStyle = portfolio.showcaseStyle || 'classic';
            const firstCase = portfolio?.publishedCases?.[0] || null;
            const samplePhotoA =
              firstCase?.beforeImage ||
              firstCase?.coverImage ||
              firstCase?.selectedImages?.[0] ||
              firstCase?.images?.[0] ||
              '';
            const samplePhotoB =
              firstCase?.afterImage ||
              firstCase?.selectedImages?.[1] ||
              firstCase?.images?.[1] ||
              samplePhotoA;
            const samplePhotoC =
              firstCase?.selectedImages?.[2] ||
              firstCase?.images?.[2] ||
              samplePhotoA;
            const sigName = user?.name
              ? formatDoctorDisplayName(user.name, false)
              : 'Dr. Signature';

            const STYLES = [
              {
                id: 'classic',
                name: t('editor.styleClassic', 'Clinical Classic'),
                desc: t(
                  'editor.styleClassicDesc',
                  'Clean, balanced clinical card layout suited for all dental specialties.',
                ),
                recommended: t('editor.styleClassicRec', 'All Specialties'),
                wireframe: (
                  <div className="w-full h-28 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 flex flex-col justify-between gap-1.5 overflow-hidden shadow-xs">
                    <div className="grid grid-cols-2 gap-1 flex-1 min-h-0">
                      <div className="relative rounded-md overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                        <SafeImage
                          src={samplePhotoA}
                          alt=""
                          className="w-full h-full object-cover"
                          fallback={<MiniDentalIcon variant="tooth" className="w-6 h-6 text-slate-400" />}
                          fallbackClassName="w-full h-full flex items-center justify-center bg-slate-100 dark:bg-slate-800"
                        />
                        <span className="absolute bottom-1 start-1 px-1 py-px rounded text-[6px] font-bold uppercase bg-black/65 text-white leading-none">
                          Before
                        </span>
                      </div>
                      <div className="relative rounded-md overflow-hidden bg-blue-50 dark:bg-slate-800 border border-blue-200/80 dark:border-blue-800/50">
                        <SafeImage
                          src={samplePhotoB}
                          alt=""
                          className="w-full h-full object-cover"
                          fallback={<MiniDentalIcon variant="tooth" className="w-6 h-6 text-blue-600 dark:text-blue-400" />}
                          fallbackClassName="w-full h-full flex items-center justify-center bg-blue-50/70 dark:bg-slate-800"
                        />
                        <span className="absolute bottom-1 end-1 px-1 py-px rounded text-[6px] font-bold uppercase bg-blue-600 text-white leading-none">
                          After
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 pt-0.5">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="h-1.5 w-3/4 rounded-full bg-slate-800/80 dark:bg-slate-200/80" />
                        <div className="h-1 w-1/2 rounded-full bg-slate-400/60 dark:bg-slate-500/70" />
                      </div>
                      <span className="px-1.5 py-0.5 rounded-full bg-blue-600/10 text-blue-700 dark:text-blue-300 border border-blue-600/20 text-[7px] font-bold shrink-0">
                        Esthetic
                      </span>
                    </div>
                  </div>
                ),
              },
              {
                id: 'surgical-filmstrip',
                name: t('editor.styleFilmstrip', 'Surgical Filmstrip'),
                desc: t(
                  'editor.styleFilmstripDesc',
                  'Sequential step-by-step filmstrip (01 → 04) ideal for surgery and implants.',
                ),
                recommended: t('editor.styleFilmstripRec', 'Surgery & Implants'),
                wireframe: (
                  <div
                    dir="ltr"
                    className="w-full h-28 rounded-lg bg-[#0B0D10] border border-white/15 px-2 py-1.5 flex flex-col justify-between text-[#F8FAFC] overflow-hidden"
                  >
                    {/* Top film perforations */}
                    <div className="flex items-center justify-between px-0.5">
                      {[0, 1, 2, 3, 4, 5, 6].map((dot) => (
                        <span
                          key={dot}
                          className="w-1.5 h-1 rounded-[1px] bg-[#1F2430] border border-white/20"
                        />
                      ))}
                    </div>
                    {/* Sequential film frames */}
                    <div className="grid grid-cols-3 gap-1 flex-1 my-1 min-h-0">
                      {[samplePhotoA, samplePhotoC, samplePhotoB].map((src, idx) => (
                        <div
                          key={idx}
                          className="relative rounded-xs overflow-hidden bg-[#151922] border border-white/15"
                        >
                          <SafeImage
                            src={src}
                            alt=""
                            className="w-full h-full object-cover"
                            fallback={<MiniDentalIcon variant="tooth" className="w-5 h-5 text-slate-400" />}
                            fallbackClassName="w-full h-full flex items-center justify-center bg-[#151922]"
                          />
                        </div>
                      ))}
                    </div>
                    {/* Connected 01 · 02 · 03 timeline nodes */}
                    <div className="relative flex items-center justify-between px-3 py-0.5">
                      <span className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-[1px] bg-white/25" />
                      {['01', '02', '03'].map((stepNum, i) => (
                        <span
                          key={stepNum}
                          className={`relative z-10 px-1 rounded-full text-[6.5px] font-mono font-bold leading-tight border ${
                            i === 2
                              ? 'bg-white text-[#0B0D10] border-white'
                              : 'bg-[#151922] text-slate-200 border-white/30'
                          }`}
                        >
                          {stepNum}
                        </span>
                      ))}
                    </div>
                    {/* Bottom film perforations */}
                    <div className="flex items-center justify-between px-0.5">
                      {[0, 1, 2, 3, 4, 5, 6].map((dot) => (
                        <span
                          key={dot}
                          className="w-1.5 h-1 rounded-[1px] bg-[#1F2430] border border-white/20"
                        />
                      ))}
                    </div>
                  </div>
                ),
              },
              {
                id: 'radiograph-split',
                name: t('editor.styleRadiograph', 'Radiograph Split'),
                desc: t(
                  'editor.styleRadiographDesc',
                  'Carbon black & burnt-orange diagnostic layout built for endodontics and X-rays.',
                ),
                recommended: t('editor.styleRadiographRec', 'Endo & X-Rays'),
                wireframe: (
                  <div
                    dir="ltr"
                    className="w-full h-28 rounded-lg bg-[#09090B] border border-[#27272A] flex text-[#FAFAFA] overflow-hidden"
                  >
                    {/* Start vertical ENDO outlined initials + mm ruler ticks */}
                    <div className="w-[34%] bg-[#111114] border-r border-[#EA580C]/60 px-1.5 py-1.5 flex items-center justify-between relative shrink-0">
                      <div className="flex flex-col items-center justify-center leading-[0.95] font-black text-[11px] tracking-tight select-none mx-auto">
                        {['E', 'N', 'D', 'O'].map((ch, idx) => (
                          <span
                            key={idx}
                            style={{
                              WebkitTextStroke: '1px rgba(251, 146, 60, 0.9)',
                              color: idx === 0 ? 'rgba(234, 88, 12, 0.25)' : 'transparent',
                            }}
                          >
                            {ch}
                          </span>
                        ))}
                      </div>
                      <div className="flex flex-col justify-between h-full py-0.5 items-end">
                        {[0, 1, 2, 3, 4, 5, 6].map((tIdx) => (
                          <span
                            key={tIdx}
                            className={`h-[1px] bg-[#EA580C] ${tIdx % 2 === 0 ? 'w-2' : 'w-1 opacity-60'}`}
                          />
                        ))}
                      </div>
                    </div>
                    {/* End monochrome radiograph frames */}
                    <div className="flex-1 p-1.5 flex flex-col gap-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-[6px] font-mono uppercase tracking-wider text-zinc-400">
                          X-RAY · SERIES
                        </span>
                        <span className="px-1 py-px rounded-xs bg-[#EA580C] text-white text-[6px] font-mono font-bold leading-none">
                          DX
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-1 flex-1 min-h-0">
                        <div className="relative rounded-xs overflow-hidden bg-zinc-900 border border-[#27272A]">
                          <SafeImage
                            src={samplePhotoA}
                            alt=""
                            className="w-full h-full object-cover grayscale contrast-125"
                            fallback={<MiniDentalIcon variant="radiograph" className="w-6 h-6 text-zinc-300" />}
                            fallbackClassName="w-full h-full flex items-center justify-center bg-zinc-900"
                          />
                        </div>
                        <div className="relative rounded-xs overflow-hidden bg-zinc-900 border border-[#EA580C]/55">
                          <SafeImage
                            src={samplePhotoB}
                            alt=""
                            className="w-full h-full object-cover grayscale contrast-125"
                            fallback={<MiniDentalIcon variant="radiograph" className="w-6 h-6 text-orange-300" />}
                            fallbackClassName="w-full h-full flex items-center justify-center bg-zinc-900"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                id: 'clinical-signature',
                name: t('editor.styleSignature', 'Clinical Signature'),
                desc: t(
                  'editor.styleSignatureDesc',
                  'Split-tone aesthetic poster highlighting Before & After results with your signature.',
                ),
                recommended: t('editor.styleSignatureRec', 'Cosmetic & Before/After'),
                wireframe: (
                  <div
                    dir="ltr"
                    className="w-full h-28 rounded-lg bg-[#F8FAFC] dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900/60 flex overflow-hidden"
                  >
                    {/* Start royal blue stacked category typography */}
                    <div className="w-[38%] bg-[#2563EB] text-white p-2 flex flex-col justify-between shrink-0">
                      <span className="text-[6px] font-mono uppercase tracking-widest text-blue-100/90">
                        CASE
                      </span>
                      <div className="font-black text-[12px] leading-[0.95] tracking-tight">
                        <div>PE</div>
                        <div className="text-blue-200">DO</div>
                      </div>
                      <span className="w-5 h-[2px] rounded-full bg-white/85" />
                    </div>
                    {/* End dual Before / After frames + signature */}
                    <div className="flex-1 p-1.5 flex flex-col justify-between min-w-0">
                      <div className="grid grid-cols-2 gap-1 flex-1 min-h-0">
                        <div className="relative rounded-xs overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-300/70 dark:border-slate-700">
                          <SafeImage
                            src={samplePhotoA}
                            alt=""
                            className="w-full h-full object-cover grayscale"
                            fallback={<MiniDentalIcon variant="tooth" className="w-5 h-5 text-slate-500" />}
                            fallbackClassName="w-full h-full flex items-center justify-center bg-slate-200 dark:bg-slate-800"
                          />
                        </div>
                        <div className="relative rounded-xs overflow-hidden bg-blue-50 dark:bg-slate-800 border border-blue-500/40">
                          <SafeImage
                            src={samplePhotoB}
                            alt=""
                            className="w-full h-full object-cover"
                            fallback={<MiniDentalIcon variant="tooth" className="w-5 h-5 text-blue-600 dark:text-blue-400" />}
                            fallbackClassName="w-full h-full flex items-center justify-center bg-blue-50 dark:bg-slate-800"
                          />
                        </div>
                      </div>
                      {/* Signature flourish */}
                      <div className="pt-1 flex items-center justify-between gap-1">
                        <svg viewBox="0 0 64 14" className="w-11 h-3 text-[#2563EB] dark:text-blue-400 shrink-0" fill="none" aria-hidden="true">
                          <path
                            d="M2 11 C8 3, 13 2, 16 9 C18 12, 23 5, 29 8 C35 10, 41 4, 48 9 C52 11, 58 8, 62 6"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                          />
                        </svg>
                        <span className="text-[6.5px] font-semibold italic text-slate-500 dark:text-slate-400 truncate">
                          {sigName}
                        </span>
                      </div>
                    </div>
                  </div>
                ),
              },
            ];

            return (
              <div
                ref={stylePickerRef}
                className="bg-base-200 border border-neutral-light rounded-2xl overflow-hidden shadow-sm"
              >
                <div className="px-4 sm:px-6 py-4 border-b border-neutral-light flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Sparkles size={16} className="text-primary" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-base-content">
                        {t('editor.showcaseStyleTitle', 'Clinical Case & Poster Style')}
                      </h2>
                      <p className="text-[11px] text-base-content/65">
                        {t(
                          'editor.showcaseStyleSubtitle',
                          'Choose the visual template used to showcase your cases on your public portfolio, social posters, and PDF dossier.',
                        )}
                      </p>
                    </div>
                  </div>
                  {styleSaved && (
                    <span className="text-success text-xs font-bold flex items-center gap-1 bg-success/10 px-3 py-1.5 rounded-full">
                      <CheckCircle2 size={14} /> {t('editor.savedSuccess', 'Updated')}
                    </span>
                  )}
                </div>

                <div className="p-4 sm:p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {STYLES.map((st) => {
                      const isSelected = currentStyle === st.id;
                      const isStyleLocked = !allowedShowcaseStyles.includes(st.id);
                      return (
                        <div
                          key={st.id}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isSelected}
                          onClick={() => !isUpdatingStyle && handleSelectShowcaseStyle(st.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              if (!isUpdatingStyle) handleSelectShowcaseStyle(st.id);
                            }
                          }}
                          className={`group text-start rounded-xl p-3 bg-base-100 border-2 transition-all cursor-pointer flex flex-col justify-between focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                            isUpdatingStyle ? 'opacity-70 pointer-events-none' : ''
                          } ${
                            isSelected
                              ? 'border-primary ring-2 ring-primary/20 shadow-sm'
                              : 'border-neutral-light hover:border-primary/50'
                          }`}
                        >
                          <div>
                            <div className="relative mb-2.5">
                              {st.wireframe}
                              {isSelected && (
                                <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-primary text-primary-content flex items-center justify-center shadow-md z-10">
                                  <Check size={12} strokeWidth={3} />
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <h3 className="text-xs sm:text-sm font-bold text-base-content truncate">
                                {st.name}
                              </h3>
                              {isStyleLocked ? (
                                <PlanLockPill requiredPlan="pro" />
                              ) : isSelected ? (
                                <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full shrink-0">
                                  {t('editor.activeBadge', 'Active')}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1 text-[11px] text-base-content/65 leading-relaxed line-clamp-2">
                              {st.desc}
                            </p>
                          </div>

                          <div className="mt-3 pt-2 border-t border-neutral-light/60 flex items-center justify-between gap-2 text-[10px]">
                            <span className="text-primary font-semibold truncate">
                              {st.recommended}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePreviewStyleCard(st.id);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-base-200 hover:bg-primary hover:text-primary-content text-base-content/80 border border-neutral-light/80 font-bold transition-colors shrink-0 cursor-pointer"
                            >
                              <Eye size={11} />
                              <span>{t('editor.previewStyle', 'Preview')}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ── Doctor CV (PDF) & Featured Video Side-by-Side Grid ── */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
            <div className="bg-base-200 border border-neutral-light rounded-2xl overflow-hidden shadow-sm h-full flex flex-col">
              <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-light flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <FileText size={16} className="text-primary" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-base-content truncate">{t('editor.cvTitle', 'Curriculum Vitae (CV / Resume)')}</h2>
                    <p className="text-[11px] text-base-content/60 truncate">{t('editor.cvSubtitle', 'Upload your professional CV/resume in PDF format for prospective patients and clinics.')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <VisibilityToggle
                    visible={visibility?.cv !== false}
                    locked={!canAllVisibility}
                    onToggle={() => handleToggleVisibility('cv')}
                  />
                  {cvSaved && (
                    <span className="text-success text-xs font-bold flex items-center gap-1 bg-success/10 px-2.5 py-1 rounded-full">
                      <CheckCircle2 size={13} /> {t('editor.savedSuccess', 'Updated')}
                    </span>
                  )}
                </div>
              </div>

              <div
                className={`p-4 sm:p-5 space-y-3.5 flex-1 flex flex-col justify-center transition-all ${
                  visibility?.cv === false ? 'opacity-75 bg-base-100/40 border-dashed border-base-content/20' : ''
                }`}
              >
                {cvError && (
                  <div className="p-3 rounded-xl bg-error/10 border border-error/20 flex items-center gap-2.5 text-error text-xs font-bold">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{cvError}</span>
                  </div>
                )}

                {portfolio.cvUrl ? (
                  <div className="bg-base-100 border border-neutral-light rounded-xl p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-error/10 text-error flex items-center justify-center shrink-0 border border-error/20">
                          <FileText size={20} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs sm:text-sm font-bold text-base-content truncate max-w-[200px]">
                              {portfolio.cvFileName || 'Doctor_CV.pdf'}
                            </p>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-success/12 text-success border border-success/25">
                              {t('editor.cvUploadedBadge', 'PDF Ready')}
                            </span>
                          </div>
                          <p className="text-[11px] text-base-content/60 truncate">
                            {t('editor.cvReadyDesc', 'PDF document linked and visible for download on your public portfolio.')}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-light/70">
                      <button
                        type="button"
                        disabled={isPreviewingCv}
                        onClick={handlePreviewCv}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary text-primary-content hover:bg-primary/90 shadow-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {isPreviewingCv ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Eye size={13} />
                        )}
                        <span>{isPreviewingCv ? t('editor.loadingPreview', 'Loading...') : t('editor.cvPreviewBtn', 'Preview CV')}</span>
                      </button>

                      {!canCvUpload ? (
                        <button
                          type="button"
                          onClick={() =>
                            openUpgradeModal({
                              defaultPlan: 'pro',
                              triggerFeature: 'allowCvUpload',
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-base-200 hover:bg-base-300 text-base-content border border-neutral-light hover:border-primary/40 transition-all cursor-pointer"
                        >
                          <Upload size={13} />
                          <span>{t('editor.cvReplace', 'Replace')}</span>
                          <PlanLockPill requiredPlan="pro" />
                        </button>
                      ) : (
                        <label
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                            isUploadingCv
                              ? 'opacity-60 cursor-not-allowed bg-base-100 text-base-content/60 border-neutral-light'
                              : 'cursor-pointer bg-base-200 hover:bg-base-300 text-base-content border-neutral-light hover:border-primary/40'
                          }`}
                        >
                          {isUploadingCv ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                          <span>{isUploadingCv ? t('editor.cvUploading', 'Uploading...') : t('editor.cvReplace', 'Replace')}</span>
                          <input
                            type="file"
                            accept="application/pdf"
                            disabled={isUploadingCv}
                            className="hidden"
                            onChange={handleCvFileSelect}
                          />
                        </label>
                      )}

                      <button
                        type="button"
                        disabled={isDeletingCv || isUploadingCv}
                        onClick={handleRemoveCv}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-base-100 text-error border border-error/30 hover:bg-error/10 disabled:opacity-50 transition-all cursor-pointer"
                      >
                        {isDeletingCv ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                        <span>{isDeletingCv ? t('editor.cvDeleting', 'Removing...') : t('editor.cvRemove', 'Remove')}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-neutral-light rounded-2xl py-5 px-4 bg-base-100/50 hover:border-primary/40 transition-colors flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-center sm:text-start min-w-0 flex-col sm:flex-row">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <FileText size={20} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-base-content truncate">
                          {t('editor.cvUploadPrompt', 'Upload your Curriculum Vitae (CV)')}
                        </p>
                        <p className="text-[11px] text-base-content/60 mt-0.5 line-clamp-2">
                          {t('editor.cvRequirements', 'PDF only · Maximum 5 MB · Displayed as a download button on your public portfolio')}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {!canCvUpload ? (
                        <button
                          type="button"
                          onClick={() =>
                            openUpgradeModal({
                              defaultPlan: 'pro',
                              triggerFeature: 'allowCvUpload',
                            })
                          }
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 transition-all cursor-pointer"
                        >
                          <Upload size={14} className="text-primary" />
                          <span>{t('editor.cvChoosePdf', 'Select PDF File')}</span>
                          <PlanLockPill requiredPlan="pro" />
                        </button>
                      ) : (
                        <label
                          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                            isUploadingCv
                              ? 'opacity-60 cursor-not-allowed bg-base-100 text-base-content/60 border-neutral-light'
                              : 'cursor-pointer bg-primary text-primary-content border-primary hover:bg-primary/90 shadow-md shadow-primary/20'
                          }`}
                        >
                          {isUploadingCv ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                          <span>{isUploadingCv ? t('editor.cvUploading', 'Uploading CV...') : t('editor.cvChoosePdf', 'Select PDF File')}</span>
                          <input
                            type="file"
                            accept="application/pdf"
                            disabled={isUploadingCv}
                            className="hidden"
                            onChange={handleCvFileSelect}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <FeaturedVideoEditorCard
              key={`${portfolio._id}-video-${portfolio.featuredVideo?.url || 'none'}-${portfolio.featuredVideo?.title || ''}`}
              portfolio={portfolio}
              canPortfolioVideo={canPortfolioVideo}
              openUpgradeModal={openUpgradeModal}
            />
          </div>

          <ProfileIdentityForm
            key={portfolio._id}
            portfolio={portfolio}
            updatePortfolio={updatePortfolio}
            isUpdating={isUpdating}
            visibility={visibility}
            onToggleVisibility={handleToggleVisibility}
          />

          {/* Guided Flow Navigation Banner to Step 2: Cases */}
          <div className="bg-base-200/60 border border-neutral-light rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-3.5 text-center sm:text-start min-w-0">
              <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <ImageIcon size={22} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-base-content">
                  {t('editor.readyForStep2Title', 'Profile configured? Proceed to Clinical Cases')}
                </h3>
                <p className="text-xs text-base-content/65">
                  {t('editor.readyForStep2Subtitle', 'Showcase before & after treatments, sort by specialty, and pin your best work.')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab('cases');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-primary text-primary-content hover:bg-primary/90 shadow-md shadow-primary/25 transition-all cursor-pointer shrink-0 w-full sm:w-auto"
            >
              <span>
                {t('editor.nextStepCases', {
                  count: totalAllCases,
                  defaultValue: `Next Step: Manage Clinical Cases (${totalAllCases})`,
                })}
              </span>
              <ChevronRight size={16} className="rtl:rotate-180 shrink-0" />
            </button>
          </div>
        </motion.div>
      )}

      {/* ── Tab Content: Cases Gallery ── */}
      {activeTab === 'cases' && (() => {
        const totalAllCases = portfolio?.totalAllCases ?? (portfolio?.publishedCases?.length || 0);
        const categories = Array.isArray(portfolio?.categories) ? portfolio.categories : [];

        return (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key="cases">
            <div ref={casesSectionRef} id="cases-section" className="bg-base-200 border border-base-content/10 rounded-2xl overflow-hidden shadow-sm">
              <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-200 dark:border-base-content/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <ImageIcon size={16} className="text-primary" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-base-content">{t('editor.portfolioGallery', 'Clinical Portfolio Gallery')}</h2>
                    {totalAllCases > 0 && (
                      <p className="text-[11px] text-base-content/60 font-medium">
                        {t('editor.filterSubtitle', 'Filter your published clinical cases by treatment specialty')}
                      </p>
                    )}
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 flex items-center gap-1">
                      <ShieldCheck size={12} className="shrink-0" />
                      <span>{t('editor.casesPermanentNote')}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-end">
                  {maxPublishedCases !== null && (
                    <QuotaMeterPill
                      label={t('subscription:gates.quotaCases', {
                        current: totalAllCases,
                        limit: maxPublishedCases,
                      })}
                      current={totalAllCases}
                      limit={maxPublishedCases}
                      featureKey="maxPublishedCases"
                      requiredPlan="pro"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('profile');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-base-100 hover:bg-base-300 text-base-content/80 hover:text-primary border border-neutral-light/80 transition-all cursor-pointer"
                  >
                    <ChevronLeft size={14} className="rtl:rotate-180 shrink-0 text-primary" />
                    <span>{t('editor.backToProfile', 'Back to Profile & Visibility')}</span>
                  </button>

                  <button
                    onClick={() => {
                      if (maxPublishedCases !== null && totalAllCases >= maxPublishedCases) {
                        openUpgradeModal({
                          defaultPlan: 'pro',
                          triggerFeature: 'maxPublishedCases',
                          quotaInfo: { current: totalAllCases, limit: maxPublishedCases },
                        });
                        return;
                      }
                      setAddCaseModal(true);
                    }}
                    className="bg-primary text-white px-4 sm:px-5 py-2 rounded-xl text-xs font-bold hover:bg-primary/90 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm shadow-primary/20"
                  >
                    <Plus size={16} /> {t('editor.addCaseStudy', 'Add Case Study')}
                  </button>
                </div>
              </div>

              {/* Quick Showcase Style Status Bar */}
              <div className="px-4 sm:px-6 py-2.5 bg-primary/5 border-b border-neutral-light flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-xs text-base-content/80 min-w-0">
                  <Sparkles size={14} className="text-primary shrink-0" />
                  <span className="truncate">
                    {t('editor.activeCaseStyleLabel', 'Active Case Style')}:{' '}
                    <strong className="font-bold text-base-content">
                      {getShowcaseStyleLabel(portfolio?.showcaseStyle || 'classic')}
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleJumpToStylePicker}
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline cursor-pointer shrink-0"
                >
                  <span>{t('editor.changeStyle', 'Change Style')}</span>
                  <ChevronRight size={13} className="rtl:rotate-180" />
                </button>
              </div>

              {totalAllCases === 0 ? (
                <div className="text-center py-16 px-4 bg-base-100 rounded-2xl border-2 border-dashed border-base-content/5 m-4 sm:m-6">
                  <div className="w-16 h-16 rounded-full bg-base-200 flex items-center justify-center mx-auto mb-4 shadow-sm">
                    <ImageIcon size={28} className="text-base-content/30" />
                  </div>
                  <h3 className="text-sm font-bold text-base-content mb-2">
                    {t('cases.noClinicalCases', 'No Clinical Cases Yet')}
                  </h3>

                  <div className="bg-base-200 border border-neutral-light rounded-xl p-5 max-w-sm mx-auto mb-6 text-start">
                    <h4 className="text-xs font-bold text-base-content mb-3 flex items-center gap-2">
                      <AlertCircle size={14} className="text-primary" />{' '}
                      {t('editor.readyAddFirstCase', 'Ready to add your first case?')}
                    </h4>
                    <ol className="text-xs text-base-content/70 list-decimal list-inside space-y-2 ms-1 font-medium">
                      <li>
                        {t('editor.casesOnboard1Pre', 'Upload up to')}{' '}
                        <strong className="tabular-nums">
                          {maxCaseImagesLimit}{' '}
                          {t('cases.photoPlural', 'Photos').toLowerCase()}
                        </strong>{' '}
                        {t('editor.casesOnboard1Post', 'directly from your phone or computer gallery')}
                      </li>
                      <li>
                        {t('editor.casesOnboard2Pre', 'Or pick existing clinical photos from your')}{' '}
                        <strong>{t('editor.casesOnboard2Bold', 'Session Media Library')}</strong>
                      </li>
                      <li>
                        {t('editor.casesOnboard3Pre', 'Select a cover & optional')}{' '}
                        <strong>{t('editor.casesOnboard3Bold', 'Before / After')}</strong>{' '}
                        {t('editor.casesOnboard3Post', 'pair to publish!')}
                      </li>
                    </ol>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (maxPublishedCases !== null && totalAllCases >= maxPublishedCases) {
                        openUpgradeModal({
                          defaultPlan: 'pro',
                          triggerFeature: 'maxPublishedCases',
                          quotaInfo: { current: totalAllCases, limit: maxPublishedCases },
                        });
                        return;
                      }
                      setAddCaseModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-primary-content text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer"
                  >
                    <Plus size={15} /> {t('editor.addFirstCaseBtn', 'Add Your First Case Study')}
                  </button>
                </div>
              ) : (
                <>
                  {/* ── Category Filter Bar ── */}
                  <div className="px-4 sm:px-6 py-3.5 bg-base-100/60 border-b border-neutral-light flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      {/* "All" Filter Pill */}
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedCategory !== '') {
                            setSelectedCategory('');
                            setPage(1);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                          !selectedCategory
                            ? 'bg-primary text-primary-content border-primary shadow-sm shadow-primary/20'
                            : 'bg-base-200 text-base-content/75 border-neutral-light hover:border-primary/50 hover:text-primary hover:bg-base-300'
                        }`}
                      >
                        <span>{t('editor.allCategories', 'All')}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                            !selectedCategory
                              ? 'bg-primary-content/20 text-primary-content'
                              : 'bg-base-100 text-base-content/70 border border-neutral-light'
                          }`}
                        >
                          {totalAllCases}
                        </span>
                      </button>

                      {/* Per-Category Pills */}
                      {categories.map((cat) => {
                        const isSelected = selectedCategory.toLowerCase() === cat.name.toLowerCase();
                        return (
                          <button
                            key={cat.name}
                            type="button"
                            onClick={() => {
                              if (!isSelected) {
                                setSelectedCategory(cat.name);
                                setPage(1);
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                              isSelected
                                ? 'bg-primary text-primary-content border-primary shadow-sm shadow-primary/20'
                                : 'bg-base-200 text-base-content/75 border-neutral-light hover:border-primary/50 hover:text-primary hover:bg-base-300'
                            }`}
                          >
                            <span>{translatePortfolioSpecialty(cat.name, t)}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                                isSelected
                                  ? 'bg-primary-content/20 text-primary-content'
                                  : 'bg-base-100 text-base-content/70 border border-neutral-light'
                              }`}
                            >
                              {cat.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Reorder Disabled Hint */}
                    {selectedCategory && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] text-base-content/65 bg-base-200/80 border border-neutral-light px-2.5 py-1 rounded-lg">
                        <AlertCircle size={13} className="text-primary shrink-0" />
                        <span>{t('editor.reorderDisabledHint', 'Switch to "All" to reorder cases')}</span>
                      </div>
                    )}
                  </div>

                  {(!portfolio.publishedCases || portfolio.publishedCases.length === 0) ? (
                    <div className="text-center py-16 px-4 bg-base-100 rounded-2xl border-2 border-dashed border-base-content/5 m-4 sm:m-6">
                      <div className="w-14 h-14 rounded-full bg-base-200 flex items-center justify-center mx-auto mb-3 shadow-sm text-base-content/40">
                        <Search size={24} />
                      </div>
                      <h3 className="text-sm font-bold text-base-content mb-1">
                        {t('editor.noCasesInCategory', 'No cases in this category')}
                      </h3>
                      <p className="text-xs text-base-content/60 mb-5 max-w-sm mx-auto">
                        {t('editor.noCasesInCategoryDesc', 'There are no published case studies matching the selected filter.')}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory('');
                          setPage(1);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-content text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer shadow-sm shadow-primary/20"
                      >
                        {t('editor.showAllCases', 'Show all cases')}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-10 p-5 sm:p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {portfolio.publishedCases.map((c) => {
                    const hasBeforeAfter =
                      Boolean(c.beforeImage) &&
                      Boolean(c.afterImage) &&
                      c.beforeImage !== c.afterImage;
                    const totalImages = Array.isArray(c.selectedImages)
                      ? c.selectedImages.length
                      : c.coverImage
                        ? 1
                        : 0;
                    const treatmentList = Array.isArray(c.treatmentType)
                      ? c.treatmentType.filter(Boolean)
                      : c.treatmentType
                        ? [c.treatmentType]
                        : ['General'];
                    const primaryTreatment = treatmentList[0] || 'General';

                    return (
                      <div
                        key={c._id}
                        className="group flex flex-col h-full bg-base-100 border border-neutral-light rounded-2xl overflow-hidden hover:border-primary/40 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300"
                      >
                        <div className="aspect-[4/3] bg-base-200 overflow-hidden relative shrink-0">
                          {hasBeforeAfter ? (
                            <div className="grid grid-cols-2 w-full h-full relative">
                              <div className="relative w-full h-full overflow-hidden">
                                <SafeImage
                                  src={c.beforeImage}
                                  alt={`${c.title} — Before`}
                                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                                  fallback={<ImageIcon size={28} className="text-base-content/15" />}
                                  fallbackClassName="w-full h-full flex items-center justify-center bg-base-200"
                                />
                              </div>
                              <div className="relative w-full h-full overflow-hidden">
                                <SafeImage
                                  src={c.afterImage}
                                  alt={`${c.title} — After`}
                                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                                  fallback={<ImageIcon size={28} className="text-base-content/15" />}
                                  fallbackClassName="w-full h-full flex items-center justify-center bg-base-200"
                                />
                              </div>
                              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                              <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-white/85 dark:bg-base-100/90 shadow-[0_0_8px_rgba(0,0,0,0.4)]" />
                              <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-base-200/95 text-primary border border-neutral-light shadow-md backdrop-blur-sm flex items-center justify-center">
                                <ArrowLeftRight size={12} />
                              </div>
                              <span className={`pointer-events-none absolute bottom-2 start-2 px-2 py-0.5 rounded-md text-[9px] font-bold ${!isArabic ? 'uppercase tracking-wider' : ''} bg-black/65 text-white border border-white/15 backdrop-blur-md shadow-sm`}>
                                {t('public.beforeBadge', 'Before')}
                              </span>
                              <span className={`pointer-events-none absolute bottom-2 end-2 px-2 py-0.5 rounded-md text-[9px] font-bold ${!isArabic ? 'uppercase tracking-wider' : ''} bg-primary text-primary-content shadow-sm`}>
                                {t('public.afterBadge', 'After')}
                              </span>
                            </div>
                          ) : (
                            <>
                              <SafeImage
                                src={c.coverImage || c.selectedImages?.[0]}
                                alt={c.title}
                                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                                fallback={<ImageIcon size={32} className="text-base-content/15" />}
                                fallbackClassName="w-full h-full flex items-center justify-center bg-base-200"
                              />
                              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                              {totalImages > 1 && (
                                <span className="pointer-events-none absolute bottom-2 end-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums bg-black/60 text-white border border-white/15 backdrop-blur-md shadow-sm">
                                  <Images size={11} />
                                  {totalImages}
                                </span>
                              )}
                            </>
                          )}

                          {/* Top-start controls: Rank Badge + Pin/Star Button + Category Pill */}
                          <div className="absolute top-2.5 start-2.5 flex items-center gap-1.5 z-10 max-w-[65%]">
                            {/* Interactive Rank Badge */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!canPinAndCaption) {
                                  openUpgradeModal({
                                    defaultPlan: 'pro',
                                    triggerFeature: 'allowCaseCaptionsAndPinning',
                                  });
                                  return;
                                }
                                if (rankPopoverCaseId === c._id) {
                                  setRankPopoverCaseId(null);
                                } else {
                                  setRankPopoverCaseId(c._id);
                                  setDirectRankInput(String(c.globalRank || c.order + 1));
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-extrabold tabular-nums bg-black/75 hover:bg-black text-white border border-white/20 backdrop-blur-md shadow-sm transition-all cursor-pointer shrink-0"
                              title={t('cases.changeRank', 'Change case order / rank')}
                            >
                              <span>#{c.globalRank || c.order + 1}</span>
                              {canPinAndCaption ? (
                                <ArrowUpDown size={10} className="opacity-70" />
                              ) : (
                                <Lock size={9} className="text-amber-300" />
                              )}
                            </button>

                            {/* Pin / Featured Star Button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleFeatured(c._id, !c.isFeatured);
                              }}
                              disabled={isTogglingFeatured}
                              className={`w-6 h-6 rounded-lg flex items-center justify-center backdrop-blur-md transition-all cursor-pointer shadow-sm shrink-0 disabled:opacity-60 ${
                                c.isFeatured
                                  ? 'bg-amber-500 text-white border border-amber-400'
                                  : 'bg-black/60 hover:bg-black/85 text-white/70 hover:text-amber-400 border border-white/20'
                              }`}
                              title={c.isFeatured ? t('cases.unpinCase', 'Unpin case') : t('cases.pinCase', 'Pin case to top (Feature)')}
                            >
                              <Star size={12} className={c.isFeatured ? 'fill-white text-white' : ''} />
                            </button>

                            {/* Treatment Category Pill */}
                            <span className={`pointer-events-none inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold ${!isArabic ? 'uppercase tracking-wide' : ''} bg-base-200/90 text-base-content border border-neutral-light backdrop-blur-md shadow-sm truncate`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                              <span className="truncate">{translatePortfolioSpecialty(primaryTreatment, t)}</span>
                            </span>
                          </div>

                          {/* Rank Reordering Popover */}
                          {rankPopoverCaseId === c._id && (
                            <div
                              className="absolute inset-x-2 top-10 sm:top-11 z-30 bg-base-100/95 dark:bg-base-200/95 backdrop-blur-lg border border-neutral-light shadow-2xl rounded-xl p-3 text-start animate-in fade-in zoom-in-95 duration-150"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-neutral-light">
                                <span className="text-xs font-bold text-base-content flex items-center gap-1.5">
                                  <ArrowUpDown size={13} className="text-primary shrink-0" />
                                  <span>{t('cases.caseOrder', 'Case Priority Order')}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setRankPopoverCaseId(null)}
                                  className="w-5 h-5 rounded-md text-base-content/60 hover:text-base-content hover:bg-base-300 flex items-center justify-center transition-colors cursor-pointer"
                                  title={t('public.close', 'Close')}
                                >
                                  <X size={12} />
                                </button>
                              </div>

                              {/* Quick "Move to #1" Button */}
                              <button
                                type="button"
                                disabled={(c.globalRank || c.order + 1) === 1 || isMovingPosition}
                                onClick={() => handleMovePosition(c._id, 1)}
                                className="w-full mb-2.5 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <ArrowUpToLine size={13} className="shrink-0" />
                                <span>{t('cases.moveToTop', 'Move to #1 (Top)')}</span>
                              </button>

                              {/* Direct Rank Input */}
                              <div className="space-y-1">
                                <label className="text-[10px] font-semibold text-base-content/70 block">
                                  {t('cases.jumpToRank', 'Jump to Rank')} (1 - {totalAllCases})
                                </label>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min="1"
                                    max={totalAllCases}
                                    value={directRankInput}
                                    onChange={(e) => setDirectRankInput(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleDirectRankSubmit(c._id);
                                      }
                                    }}
                                    className="w-full bg-base-200 border border-neutral-light rounded-lg px-2.5 py-1 text-xs text-base-content font-bold focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                                    placeholder="1"
                                  />
                                  <button
                                    type="button"
                                    disabled={isMovingPosition || !directRankInput}
                                    onClick={() => handleDirectRankSubmit(c._id)}
                                    className="px-3 py-1 rounded-lg text-xs font-bold bg-primary text-primary-content hover:bg-primary/90 transition-all shrink-0 disabled:opacity-50 cursor-pointer shadow-sm shadow-primary/20"
                                  >
                                    {isMovingPosition ? <Loader2 size={12} className="animate-spin" /> : t('cases.apply', 'Apply')}
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          <div className="absolute top-2 end-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-start gap-1 p-1 z-10">
                            {/* Reordering Controls — only available in 'All' view to preserve global order */}
                            {!selectedCategory && (
                              <div className="flex flex-col gap-1 me-1">
                                <button
                                  onClick={() => handleReorder(c._id, 'up')}
                                  className="w-7 h-7 sm:w-6 sm:h-6 rounded-lg bg-black/60 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/80 transition-colors"
                                  title={t('cases.moveUp', 'Move Up')}
                                >
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6" /></svg>
                                </button>
                                <button
                                  onClick={() => handleReorder(c._id, 'down')}
                                  className="w-7 h-7 sm:w-6 sm:h-6 rounded-lg bg-black/60 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/80 transition-colors"
                                  title={t('cases.moveDown', 'Move Down')}
                                >
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                </button>
                              </div>
                            )}

                            {/* Action Buttons */}
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => setPosterPreviewCase(c)}
                                className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-slate-800/85 hover:bg-slate-900 text-white flex items-center justify-center shadow-lg transition-all active:scale-90 cursor-pointer"
                                title={t('editor.livePosterPreview', 'Live Poster Preview')}
                              >
                                <Eye size={15} className="sm:size-[13px]" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadCasePoster(c)}
                                disabled={posterExportingCaseId === c._id}
                                className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-black/75 hover:bg-black text-white flex items-center justify-center shadow-lg transition-all active:scale-90 cursor-pointer disabled:opacity-50"
                                title={t('editor.downloadPoster', 'Download Social Poster (PNG)')}
                              >
                                {posterExportingCaseId === c._id ? (
                                  <Loader2 size={14} className="animate-spin" />
                                ) : (
                                  <ImageIcon size={15} className="sm:size-[13px]" />
                                )}
                              </button>
                              <button
                                onClick={() => setEditCaseModal(c)}
                                className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-primary text-white flex items-center justify-center shadow-lg hover:bg-primary/90 transition-all active:scale-90"
                                title={t('cases.editCase', 'Edit Case')}
                              >
                                <Pencil size={16} className="sm:size-[14px]" />
                              </button>
                              <button
                                onClick={() => setConfirmDelete(c._id)}
                                className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-red-600 text-white flex items-center justify-center shadow-lg hover:bg-red-700 transition-all active:scale-90"
                                title={t('cases.deleteCase', 'Delete Case')}
                              >
                                <Trash2 size={16} className="sm:size-[14px]" />
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 flex flex-col flex-1">
                          <div className="mb-3">
                            <h3 className="text-sm font-bold text-base-content line-clamp-1 group-hover:text-primary transition-colors">
                              {c.title}
                            </h3>
                            {c.description && (
                              <p className="mt-1 text-xs text-base-content/65 line-clamp-2 leading-relaxed">
                                {c.description}
                              </p>
                            )}
                          </div>
                          <div className="mt-auto pt-3 border-t border-neutral-light/70 flex items-center justify-between gap-2">
                            {hasBeforeAfter ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-primary/10 text-primary">
                                <ArrowLeftRight size={10} />
                                {t('public.beforeAfter', 'Before & After')}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-base-content/60">
                                <Images size={11} />
                                {totalImages}{' '}
                                {totalImages === 1
                                  ? t('cases.photoSingular', 'Photo')
                                  : t('cases.photoPlural', 'Photos')}
                              </span>
                            )}
                            <span className="text-[10px] text-base-content/60 font-medium italic">
                              {t('cases.published', 'Published')}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* ── Pagination Controls ── */}
                {portfolio.pagination?.totalPages > 1 && (() => {
                  const totalPages = portfolio.pagination.totalPages;
                  const pageItems = getWindowedPageNumbers(page, totalPages);

                  return (
                    <div className="border-t border-neutral-light/70 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
                      {/* Page Status Caption */}
                      <div className="text-xs font-bold text-base-content/70 text-center sm:text-start">
                        {t('public.pageOf', { page, total: totalPages, defaultValue: `Page ${page} of ${totalPages}` })}
                      </div>

                      {/* Pagination Action Bar */}
                      <div className="flex items-center justify-center gap-1 sm:gap-1.5 flex-wrap">
                        {/* Previous Button */}
                        <button
                          type="button"
                          disabled={page <= 1}
                          onClick={() => handlePageChange(page - 1)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 hover:bg-base-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                          title={t('public.prev', 'Prev')}
                          aria-label={t('public.prev', 'Prev')}
                        >
                          <ChevronLeft size={14} className="rtl:rotate-180 shrink-0" />
                          <span className="hidden xs:inline">{t('public.prev', 'Prev')}</span>
                        </button>

                        {/* Windowed Page Number Pills */}
                        <div className="flex items-center gap-1">
                          {pageItems.map((item, idx) => {
                            if (typeof item === 'string') {
                              return (
                                <span
                                  key={`ellipsis-${idx}`}
                                  className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-xs font-bold text-base-content/40 select-none"
                                >
                                  …
                                </span>
                              );
                            }

                            const isCurrent = item === page;
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => handlePageChange(item)}
                                aria-current={isCurrent ? 'page' : undefined}
                                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                                  isCurrent
                                    ? 'bg-primary text-primary-content shadow-sm shadow-primary/25 ring-2 ring-primary/20'
                                    : 'bg-base-100 hover:bg-base-200 text-base-content border border-neutral-light hover:border-primary/40'
                                }`}
                              >
                                {item}
                              </button>
                            );
                          })}
                        </div>

                        {/* Next Button */}
                        <button
                          type="button"
                          disabled={page >= totalPages}
                          onClick={() => handlePageChange(page + 1)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 hover:bg-base-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                          title={t('public.next', 'Next')}
                          aria-label={t('public.next', 'Next')}
                        >
                          <span className="hidden xs:inline">{t('public.next', 'Next')}</span>
                          <ChevronRight size={14} className="rtl:rotate-180 shrink-0" />
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </>
        )}
      </div>
    </motion.div>
  );
})()}

      {/* ── Add Case Modal ── */}
      <AnimatePresence>
        {addCaseModal && (
          <AddCaseModal
            portfolioShowcaseStyle={portfolio?.showcaseStyle || 'classic'}
            clinicName={portfolio?.clinicName || ''}
            initialPrefill={prefillCase}
            onClose={() => {
              setAddCaseModal(false);
              if (prefillCase) {
                setPrefillCase(null);
                navigate(location.pathname, { replace: true, state: null });
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* ── Edit Case Modal ── */}
      <AnimatePresence>
        {editCaseModal && (
          <EditCaseModal
            caseData={editCaseModal}
            portfolioShowcaseStyle={portfolio?.showcaseStyle || 'classic'}
            clinicName={portfolio?.clinicName || ''}
            onClose={() => setEditCaseModal(null)}
          />
        )}
      </AnimatePresence>

      {/* ── Share & Reception QR Code Modal ── */}
      <PortfolioShareQrModal
        isOpen={shareQrModalOpen}
        onClose={() => setShareQrModalOpen(false)}
        publicUrl={publicUrl}
        slug={portfolio?.slug || ''}
        doctorName={user?.name ? formatDoctorDisplayName(user.name, isArabic) : 'Dentist'}
        clinicName={portfolio?.clinicName || ''}
        isPublished={Boolean(portfolio?.isPublished)}
      />

      {/* ── Interactive Online Flipbook Reader Modal ── */}
      <PortfolioFlipbookModal
        isOpen={flipbookOpen}
        onClose={() => setFlipbookOpen(false)}
        portfolio={{
          ...portfolio,
          visibility,
          dentist: portfolio?.dentist || {
            name: user?.name || '',
            profilePhoto: user?.profilePhoto || null,
          },
        }}
        cases={flipbookCases || portfolio?.publishedCases || []}
        slug={portfolio?.slug || ''}
        isPreview={!canFlipbook}
        allowSavePdf={canLookbookPdf}
        onSavePdf={() => handleExportFormat('pdf')}
        isExportingPdf={exportFormat === 'pdf'}
      />

      {/* ── Live Social Poster Preview Modal (Cases Tab & Style Picker) ── */}
      <CasePosterPreviewModal
        isOpen={Boolean(posterPreviewCase)}
        onClose={() => {
          setPosterPreviewCase(null);
          setPosterPreviewStyleOverride(null);
        }}
        caseData={posterPreviewCase}
        initialStyle={
          posterPreviewStyleOverride ||
          (posterPreviewCase?.cardStyle && posterPreviewCase.cardStyle !== 'inherit'
            ? posterPreviewCase.cardStyle
            : portfolio?.showcaseStyle || 'classic')
        }
        dentistName={user?.name ? formatDoctorDisplayName(user.name, isArabic) : 'Dentist'}
        clinicName={portfolio?.clinicName || ''}
        onApplyStyle={posterPreviewStyleOverride ? handleSelectShowcaseStyle : undefined}
      />

      {/* ── Portfolio Cover Image Editor (16:9) ── */}
      <ImageEditorModal
        isOpen={isCoverEditorOpen && Boolean(stagedCover?.file)}
        files={stagedCover?.file ? [stagedCover.file] : []}
        defaultAspect="16:9"
        isProcessing={isUploadingCover}
        onClose={() => setIsCoverEditorOpen(false)}
        onConfirm={handleConfirmCoverEdit}
      />

      {/* ── On-Demand CV PDF Preview Modal ── */}
      <Modal
        open={Boolean(cvPreviewUrl)}
        onClose={handleCloseCvPreview}
        title={portfolio?.cvFileName || t('editor.cvTitle', 'Curriculum Vitae (CV / Resume)')}
        size="xl"
      >
        {cvPreviewUrl && (
          <div className="space-y-3">
            <iframe
              src={cvPreviewUrl}
              title={portfolio?.cvFileName || 'CV Preview'}
              className="w-full h-[70vh] rounded-xl border border-neutral-light bg-base-100"
            />
            <div className="flex items-center justify-between gap-2 text-xs text-base-content/65">
              <span>{t('public.pdfPreviewNote', 'If the PDF preview does not display on your device:')}</span>
              <a
                href={cvPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-base-100 border border-neutral-light font-bold text-primary hover:border-primary/40 transition-colors shrink-0"
              >
                <ExternalLink size={13} />
                <span>{t('public.openPdfNewTab', 'Open PDF in New Tab')}</span>
              </a>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Confirm Delete Modal ── */}
      <AnimatePresence>
        {confirmDelete && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setConfirmDelete(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-pointer"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-base-200 rounded-2xl shadow-xl max-w-sm w-full z-10 border border-neutral-light p-6 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-error/10 flex items-center justify-center mx-auto mb-4">
                <Trash2 size={24} className="text-error" />
              </div>
              <h3 className="font-bold text-lg text-base-content mb-2">
                {t('cases.removeCase', 'Remove Case?')}
              </h3>
              <p className="text-sm text-base-content/70 mb-6">
                {t(
                  'cases.removeCaseDesc',
                  'This will remove the case from your public portfolio. The original session data is not affected.',
                )}
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setConfirmDelete(null)}
                  className="flex-1 px-4 py-2 rounded-xl font-semibold hover:bg-base-100 transition-colors text-base-content/70"
                >
                  {t('cases.cancel', 'Cancel')}
                </button>
                <button
                  onClick={() => handleDeleteCase(confirmDelete)}
                  className="flex-1 px-4 py-2 rounded-xl bg-error text-white font-semibold hover:bg-error/90 transition-colors"
                >
                  {t('common:actions.remove', 'Remove')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Custom categories from localStorage (shared by AddCaseModal & EditCaseModal)
function getCustomCategories() {
  try { return JSON.parse(localStorage.getItem('gd_custom_categories') || '[]'); }
  catch { return []; }
}

function saveCustomCategory(cat) {
  const existing = getCustomCategories();
  if (!existing.includes(cat)) {
    localStorage.setItem('gd_custom_categories', JSON.stringify([...existing, cat]));
  }
}

// ════════════════════════════════════════════════
//  ADD CASE MODAL (Multi-step Image Picker)
// ════════════════════════════════════════════════
function AddCaseModal({
  onClose,
  portfolioShowcaseStyle = 'classic',
  clinicName = '',
  initialPrefill = null,
}) {
  const { t, i18n } = useTranslation(['portfolio', 'common']);
  const isArabic = i18n.language?.startsWith('ar');
  const user = useAuthStore((s) => s.user);
  const { can, getLimit, openUpgradeModal } = usePlan();
  const maxCaseImages = getLimit('maxCaseImages') || MAX_CASE_IMAGES;
  const canPerCaseCardStyle = can('allowPerCaseCardStyle');
  const canCaptions = can('allowCaseCaptionsAndPinning');
  const { data: library, isLoading: isLibraryLoading } = useMediaLibrary();
  const { mutate: publishCase, isPending } = usePublishCase();
  const { mutate: uploadImages, isPending: isUploading } = useUploadPortfolioImages();

  const initialImagesList = Array.isArray(initialPrefill?.images)
    ? initialPrefill.images.filter(Boolean).slice(0, maxCaseImages)
    : [];
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState(() => initialPrefill?.description || '');
  const [category, setCategory] = useState('');
  const [treatmentTypes, setTreatmentTypes] = useState(() =>
    Array.isArray(initialPrefill?.treatmentTypes) ? initialPrefill.treatmentTypes : []
  );
  const [selectedImages, setSelectedImages] = useState(() => initialImagesList);
  const [coverImage, setCoverImage] = useState(() => initialImagesList[0] || '');
  const [beforeImage, setBeforeImage] = useState(null);
  const [afterImage, setAfterImage] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const [customCatInput, setCustomCatInput] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [cardStyle, setCardStyle] = useState('inherit');
  const [imageCaptions, setImageCaptions] = useState({});
  const [isPosterPreviewOpen, setIsPosterPreviewOpen] = useState(false);
  const staged = useStagedCaseImages({
    selectedImages,
    maxCaseImages,
    openUpgradeModal,
    uploadImages,
    setSelectedImages,
    setCoverImage,
    setError,
    t,
  });

  const allCategories = [...new Set([...TREATMENT_TYPES, ...getCustomCategories()])];

  const toggleTreatmentType = (type) => {
    setTreatmentTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]
    );
    setError('');
  };

  const handleAddCustomCategory = () => {
    const trimmed = customCatInput.trim();
    if (!trimmed) return;
    saveCustomCategory(trimmed);
    if (!treatmentTypes.includes(trimmed)) {
      setTreatmentTypes((prev) => [...prev, trimmed]);
    }
    setCustomCatInput('');
    setShowCustomInput(false);
    setError('');
  };

  const toggleImage = (url) => {
    const isSelected = selectedImages.includes(url);
    if (!isSelected && selectedImages.length >= maxCaseImages) {
      if (maxCaseImages < MAX_CASE_IMAGES) {
        openUpgradeModal({
          defaultPlan: maxCaseImages < 6 ? 'pro' : 'elite',
          triggerFeature: 'maxCaseImages',
          quotaInfo: { current: selectedImages.length, limit: maxCaseImages },
        });
        return;
      }
      setError(
        t('cases.maxSelectionError', {
          max: maxCaseImages,
          defaultValue: `You can select a maximum of ${maxCaseImages} images per case.`,
        }),
      );
      return;
    }
    setError('');
    const newSelections = isSelected
      ? selectedImages.filter((u) => u !== url)
      : [...selectedImages, url];
    setSelectedImages(newSelections);
    if (isSelected) {
      setImageCaptions((prev) => {
        if (!(url in prev)) return prev;
        const nextMap = { ...prev };
        delete nextMap[url];
        return nextMap;
      });
      if (coverImage === url) {
        setCoverImage(newSelections.length > 0 ? newSelections[0] : '');
      }
      if (newSelections.length < 2) {
        setBeforeImage(null);
        setAfterImage(null);
      } else {
        if (beforeImage === url) setBeforeImage(null);
        if (afterImage === url) setAfterImage(null);
      }
    }
  };

  const removeImage = (url) => {
    const next = selectedImages.filter((u) => u !== url);
    setSelectedImages(next);
    setImageCaptions((prev) => {
      if (!(url in prev)) return prev;
      const nextMap = { ...prev };
      delete nextMap[url];
      return nextMap;
    });
    if (coverImage === url) {
      setCoverImage(next.length > 0 ? next[0] : '');
    }
    if (next.length < 2) {
      setBeforeImage(null);
      setAfterImage(null);
    } else {
      if (beforeImage === url) setBeforeImage(null);
      if (afterImage === url) setAfterImage(null);
    }
    setError('');
  };

  const toggleBeforeImage = (url) => {
    setError('');
    if (beforeImage === url) {
      setBeforeImage(null);
    } else {
      setBeforeImage(url);
      if (afterImage === url) setAfterImage(null);
    }
  };

  const toggleAfterImage = (url) => {
    setError('');
    if (afterImage === url) {
      setAfterImage(null);
    } else {
      setAfterImage(url);
      if (beforeImage === url) setBeforeImage(null);
    }
  };

  const onDeviceUpload = staged.handleFilesSelected;

  const moveImage = (index, delta) => {
    setSelectedImages((prev) => {
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  };

  const jumpToStep = (targetStep) => {
    setError('');
    if (targetStep <= step) {
      setStep(targetStep);
      return;
    }
    if (selectedImages.length === 0) {
      setError(t('cases.selectImageToProceedError', 'Select or upload at least one image to proceed.'));
      return;
    }
    if (targetStep === 3) {
      if (!title.trim()) {
        setError(t('cases.titleRequiredProceedError', 'Title is required to proceed.'));
        setStep(2);
        return;
      }
      if (treatmentTypes.length === 0) {
        setError(t('cases.selectTreatmentProceedError', 'Select at least one treatment type to proceed.'));
        setStep(2);
        return;
      }
      if (!coverImage && selectedImages.length > 0) setCoverImage(selectedImages[0]);
    }
    setStep(targetStep);
  };

  const nextStep = () => {
    setError('');
    if (step === 1) {
      if (staged.stagedItems.length > 0) {
        staged.handleUploadStaged(() => setStep(2));
        return;
      }
      if (selectedImages.length === 0) {
        setError(t('cases.selectImageToProceedError', 'Select or upload at least one image to proceed.'));
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!title.trim()) {
        setError(t('cases.titleRequiredProceedError', 'Title is required to proceed.'));
        return;
      }
      if (treatmentTypes.length === 0) {
        setError(t('cases.selectTreatmentProceedError', 'Select at least one treatment type to proceed.'));
        return;
      }
      if (!coverImage && selectedImages.length > 0) setCoverImage(selectedImages[0]);
      setStep(3);
    }
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (isPending || isUploading) return;
    setError('');

    if (!title.trim()) {
      setError(t('cases.titleRequiredPublishError', 'Title is required to publish.'));
      return;
    }
    if (selectedImages.length === 0) {
      setError(t('cases.selectImagePublishError', 'Select or upload at least one image to publish.'));
      return;
    }
    if (selectedImages.length > maxCaseImages) {
      if (maxCaseImages < MAX_CASE_IMAGES) {
        openUpgradeModal({
          defaultPlan: maxCaseImages < 6 ? 'pro' : 'elite',
          triggerFeature: 'maxCaseImages',
          quotaInfo: { current: selectedImages.length, limit: maxCaseImages },
        });
        return;
      }
      setError(
        t('editor.maxImagesError', {
          max: maxCaseImages,
          defaultValue: `Maximum of ${maxCaseImages} images allowed per case.`,
        }),
      );
      return;
    }
    if ((beforeImage && !afterImage) || (!beforeImage && afterImage)) {
      setError(
        t(
          'cases.beforeAfterPairError',
          'Please select both a Before and After image, or clear the partial selection.',
        ),
      );
      return;
    }

    const resolvedCover = selectedImages.includes(coverImage) ? coverImage : selectedImages[0];
    const parsedStepLabels = buildStepLabelsArray(selectedImages, imageCaptions);

    publishCase({
      title: title.trim(),
      description,
      category,
      cardStyle,
      stepLabels: parsedStepLabels,
      treatmentType: treatmentTypes.length > 0 ? treatmentTypes : ['General'],
      selectedImages,
      coverImage: resolvedCover,
      beforeImage: beforeImage || null,
      afterImage: afterImage || null,
    }, {
      onSuccess: () => onClose(),
      onError: (err) => setError(err?.response?.data?.message || t('cases.publishFailedError', 'Failed to publish case')),
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#191919]/60 backdrop-blur-sm cursor-pointer"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 50 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 50 }}
        className="relative bg-base-200 rounded-t-3xl sm:rounded-3xl shadow-2xl max-w-2xl w-full z-10 border border-neutral-light max-h-[90dvh] sm:max-h-[85vh] flex flex-col overflow-hidden"
      >
        <div className="p-4 sm:p-6 border-b border-neutral-light bg-base-100/60 shrink-0">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <h3 className="font-bold text-lg sm:text-xl text-base-content tracking-tight">
              {t('cases.postNewResult', 'Post New Result')}
            </h3>
            <button onClick={onClose} className="p-2 rounded-xl border border-neutral-light hover:bg-base-100 transition-colors text-base-content">
              <X size={20} />
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {[
              { id: 1, label: t('cases.photosStep', '1. Photos') },
              { id: 2, label: t('cases.detailsStep', '2. Details') },
              { id: 3, label: t('cases.previewBeforeAfterStep', '3. Preview & Before/After') },
            ].map((item) => {
              const isActive = step === item.id;
              const isDone = step > item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToStep(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-primary text-primary-content border-primary shadow-sm shadow-primary/20'
                      : isDone
                        ? 'bg-primary/10 text-primary border-primary/25 hover:bg-primary/15'
                        : 'bg-base-200 text-base-content/65 border-neutral-light hover:border-primary/40 hover:text-base-content'
                  }`}
                >
                  {isDone && <Check size={12} className="shrink-0" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-error/10 border border-error/20 flex items-center gap-3 text-error text-sm font-bold">
              <AlertCircle size={18} className="shrink-0" />
              {error}
            </div>
          )}

          {step === 1 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-base-100 p-3 rounded-2xl border border-neutral-light shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <div className={`px-3 py-1 rounded-full text-[10px] font-black tabular-nums ${!isArabic ? 'uppercase tracking-widest' : ''} border transition-all ${selectedImages.length >= maxCaseImages ? 'bg-error/10 text-error border-error/30' : 'bg-primary/10 text-primary border-primary/30'}`}>
                    {t('cases.selectedOfMax', {
                      count: selectedImages.length,
                      max: maxCaseImages,
                      defaultValue: `${selectedImages.length} / ${maxCaseImages} Selected`,
                    })}
                  </div>
                  {maxCaseImages < MAX_CASE_IMAGES && (
                    <button
                      type="button"
                      onClick={() =>
                        openUpgradeModal({
                          defaultPlan: maxCaseImages < 6 ? 'pro' : 'elite',
                          triggerFeature: 'maxCaseImages',
                          quotaInfo: { current: selectedImages.length, limit: maxCaseImages },
                        })
                      }
                      className="cursor-pointer"
                    >
                      <PlanLockPill requiredPlan={maxCaseImages < 6 ? 'pro' : 'elite'} />
                    </button>
                  )}
                  <p className={`text-[10px] font-bold text-base-content/60 ${!isArabic ? 'uppercase tracking-tight' : ''}`}>
                    {t('cases.maxPerCase', 'Maximum allowed per case')}
                  </p>
                </div>
                <div className="relative flex-1 max-w-xs">
                  <Search size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-base-content/60" />
                  <input
                    type="text"
                    placeholder={t('cases.searchRecords', 'Search records...')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-base-200 text-base-content border border-neutral-light rounded-xl py-2 ps-11 pe-4 text-xs focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <DeviceImageUploadZone
                selectedCount={selectedImages.length + staged.stagedItems.length}
                maxImages={maxCaseImages}
                isUploading={isUploading}
                onFilesSelected={onDeviceUpload}
                onUpgradeClick={() =>
                  openUpgradeModal({
                    defaultPlan: maxCaseImages < 6 ? 'pro' : 'elite',
                    triggerFeature: 'maxCaseImages',
                    quotaInfo: { current: selectedImages.length + staged.stagedItems.length, limit: maxCaseImages },
                  })
                }
              />

              <StagedCasePhotosTray
                items={staged.stagedItems}
                isUploading={isUploading}
                onEdit={(idx) => staged.setEditingIndex(idx)}
                onRemove={staged.handleRemoveStaged}
                onUploadAll={staged.handleUploadStaged}
              />

              {selectedImages.length > 0 && (
                <div className="border border-neutral-light rounded-2xl p-3 bg-base-100 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={`text-[10px] font-bold tabular-nums ${!isArabic ? 'uppercase tracking-widest' : ''} text-base-content/60`}>
                      {t('cases.selectedPhotosCount', {
                        count: selectedImages.length,
                        max: maxCaseImages,
                        defaultValue: `Selected Photos (${selectedImages.length} / ${maxCaseImages})`,
                      })}
                    </p>
                    {selectedImages.length >= 2 && (
                      <span className="text-[10px] text-primary font-semibold">
                        {t('cases.quickBeforeAfterHint', 'Tag Before / After right here if needed')}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {selectedImages.map((img, i) => {
                      const isBefore = beforeImage === img;
                      const isAfter = afterImage === img;
                      return (
                        <div key={img} className="flex flex-col items-center gap-1">
                          <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-primary/40 bg-base-200">
                            <SafeImage src={img} className="w-full h-full object-cover" alt={`${i + 1}`} />
                            <button
                              type="button"
                              onClick={() => removeImage(img)}
                              className="absolute top-0.5 end-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-error transition-colors"
                              title={t('cases.removeImage', 'Remove image')}
                            >
                              <X size={10} />
                            </button>
                          </div>
                          {selectedImages.length >= 2 && (
                            <div className="grid grid-cols-2 gap-0.5 w-16">
                              <button
                                type="button"
                                onClick={() => toggleBeforeImage(img)}
                                className={`py-0.5 rounded text-[9px] font-bold transition-colors cursor-pointer ${
                                  isBefore
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-base-200 text-base-content/70 hover:text-amber-600'
                                }`}
                                title={t('cases.beforeBtn', 'Before')}
                              >
                                {t('cases.beforeShort', 'B')}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleAfterImage(img)}
                                className={`py-0.5 rounded text-[9px] font-bold transition-colors cursor-pointer ${
                                  isAfter
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-base-200 text-base-content/70 hover:text-emerald-600'
                                }`}
                                title={t('cases.afterBtn', 'After')}
                              >
                                {t('cases.afterShort', 'A')}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-base-content/60">
                  {t('cases.chooseFromMediaLibrary', 'Or Choose from Session Media Library')}
                </p>
                {isLibraryLoading ? (
                  <MediaLibrarySkeleton />
                ) : (
                  library?.filter(session => session.patientName.toLowerCase().includes(searchQuery.toLowerCase())).map((session) => (
                    <div key={session.sessionId} className="border border-neutral-light rounded-2xl p-4 bg-base-100">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-base-content uppercase tracking-tight">{session.patientName}</span>
                        <span className="text-[10px] font-medium text-base-content/60">{new Date(session.date).toLocaleDateString()}</span>
                      </div>
                      <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                        {session.images.map((img, i) => (
                          <div key={i} onClick={() => toggleImage(img)} className={`aspect-square rounded-xl overflow-hidden cursor-pointer relative border-2 ${selectedImages.includes(img) ? 'border-primary shadow-lg scale-95' : 'border-transparent hover:border-primary/40'}`}>
                            <SafeImage src={img} className="w-full h-full object-cover" alt="" />
                            {selectedImages.includes(img) && (
                              <div className="absolute top-1 end-1 w-5 h-5 rounded-full bg-primary text-primary-content flex items-center justify-center">
                                <Check size={12} strokeWidth={4} />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-bold text-base-content">
                  {t('cases.clinicalTitle', 'Clinical Title *')}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('cases.clinicalTitlePlaceholder', 'e.g. Upper Jaw Reconstruction')}
                  className="w-full bg-base-100 text-base-content border border-neutral-light rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-base-content">
                  {t('cases.procedureSummary', 'Procedure Summary')}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  className="w-full bg-base-100 text-base-content border border-neutral-light rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-base-content">
                  {t('cases.cardHighlightTag', 'Card Highlight Tag (Optional — shown publicly)')}
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder={t('cases.cardHighlightPlaceholder', 'e.g. Smile Makeover, Single Visit, Full Arch')}
                  className="w-full bg-base-100 text-base-content border border-neutral-light rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div className="space-y-3">
                <label className="text-sm font-bold text-base-content">
                  {t('cases.treatmentType', 'Treatment Type *')}
                </label>

                {/* Selected tags */}
                {treatmentTypes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {treatmentTypes.map((cat) => (
                      <span
                        key={cat}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg bg-primary/10 text-primary border border-primary/20"
                      >
                        {translatePortfolioSpecialty(cat, t)}
                        <button
                          type="button"
                          onClick={() => toggleTreatmentType(cat)}
                          className="hover:text-error transition-colors ms-0.5"
                        >
                          <X size={12} strokeWidth={3} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Category chips */}
                <div className="flex flex-wrap gap-2">
                  {allCategories.map((type) => {
                    const isSelected = treatmentTypes.includes(type);
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => toggleTreatmentType(type)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${isSelected
                          ? 'bg-primary text-primary-content border-primary shadow-md shadow-primary/20'
                          : 'bg-base-100 text-base-content/70 border-neutral-light hover:border-primary'
                          }`}
                      >
                        {translatePortfolioSpecialty(type, t)}
                      </button>
                    );
                  })}

                  {/* Add Custom button */}
                  {!showCustomInput && (
                    <button
                      type="button"
                      onClick={() => setShowCustomInput(true)}
                      className="px-4 py-2 rounded-xl text-xs font-bold border border-dashed border-primary/40 text-primary/70 hover:border-primary hover:text-primary hover:bg-primary/5 transition-all flex items-center gap-1"
                    >
                      <Plus size={12} />
                      {t('cases.custom', 'Custom')}
                    </button>
                  )}
                </div>

                {/* Custom category input */}
                {showCustomInput && (
                  <div className="flex gap-2 mt-1">
                    <input
                      type="text"
                      autoFocus
                      className="flex-1 bg-base-100 text-base-content border border-neutral-light rounded-xl py-2 px-4 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      placeholder={t('cases.customPlaceholder', 'Type custom category...')}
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
                      className="px-4 py-2 bg-primary text-primary-content rounded-xl text-xs font-bold disabled:opacity-40 transition-all"
                    >
                      {t('cases.add', 'Add')}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowCustomInput(false); setCustomCatInput(''); }}
                      className="p-2 rounded-xl text-base-content/60 hover:bg-base-100 transition-all"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>

              {/* Showcase Card Style Override */}
              <div className="space-y-2 pt-2 border-t border-neutral-light/60">
                <label className="text-sm font-bold text-base-content flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span>{t('editor.cardStyle', 'Card Style')}</span>
                    {!canPerCaseCardStyle && <PlanLockPill requiredPlan="pro" />}
                  </span>
                  <span className="text-[11px] font-normal text-base-content/60">
                    {t('cases.optionalOverride', 'Optional override')}
                  </span>
                </label>
                <select
                  value={cardStyle}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    if (!canPerCaseCardStyle && nextVal !== 'inherit') {
                      openUpgradeModal({
                        defaultPlan: 'pro',
                        triggerFeature: 'allowPerCaseCardStyle',
                      });
                      return;
                    }
                    setCardStyle(nextVal);
                  }}
                  className="w-full bg-base-100 text-base-content border border-neutral-light rounded-xl py-2.5 px-3 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                >
                  <option value="inherit">{t('editor.inheritStyle', 'Inherit Portfolio Style')}</option>
                  <option value="classic">{t('editor.styleClassic', 'Clinical Classic')}</option>
                  <option value="surgical-filmstrip">{t('editor.styleFilmstrip', 'Surgical Filmstrip')}</option>
                  <option value="radiograph-split">{t('editor.styleRadiograph', 'Radiograph Split')}</option>
                  <option value="clinical-signature">{t('editor.styleSignature', 'Clinical Signature')}</option>
                </select>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
              <div className="bg-base-100 rounded-2xl p-6 border border-neutral-light">
                <h4 className="font-bold text-xl text-base-content mb-2">{title}</h4>
                <p className="text-sm text-base-content/60 leading-relaxed italic">
                  {description || t('cases.noDescriptionProvided', 'No description provided.')}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-base-content/60 uppercase tabular-nums">
                  {t('cases.pickCoverAndOrder', {
                    count: selectedImages.length,
                    max: maxCaseImages,
                    defaultValue: `Pick Cover & Image Order (${selectedImages.length} / ${maxCaseImages})`,
                  })}
                </p>
                {selectedImages.length < maxCaseImages && (
                  <DeviceImageUploadZone
                    selectedCount={selectedImages.length}
                    maxImages={maxCaseImages}
                    isUploading={isUploading}
                    onFilesSelected={onDeviceUpload}
                    compact
                  />
                )}
              </div>
              <BeforeAfterStatusBar
                selectedImages={selectedImages}
                beforeImage={beforeImage}
                afterImage={afterImage}
                onClear={() => { setBeforeImage(null); setAfterImage(null); setError(''); }}
              />
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {selectedImages.map((img, i) => {
                  const isBefore = beforeImage === img;
                  const isAfter = afterImage === img;
                  return (
                    <div key={img} className={`rounded-2xl overflow-hidden border-2 bg-base-100 transition-all flex flex-col ${coverImage === img ? 'border-primary shadow-lg' : 'border-neutral-light hover:border-primary/50'}`}>
                      <div onClick={() => setCoverImage(img)} className="cursor-pointer aspect-square overflow-hidden relative">
                        <SafeImage src={img} className="w-full h-full object-cover" alt={`${i + 1}`} />
                        {selectedImages.length > 1 && (
                          <div className="absolute top-1.5 start-1.5 flex gap-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              disabled={i === 0}
                              onClick={() => moveImage(i, -1)}
                              className="w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center hover:bg-black/85 disabled:opacity-30 transition-colors"
                              title={t('cases.moveEarlier', 'Move Earlier')}
                            >
                              <ChevronLeft size={14} className="rtl:rotate-180" />
                            </button>
                            <button
                              type="button"
                              disabled={i === selectedImages.length - 1}
                              onClick={() => moveImage(i, 1)}
                              className="w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center hover:bg-black/85 disabled:opacity-30 transition-colors"
                              title={t('cases.moveLater', 'Move Later')}
                            >
                              <ChevronRight size={14} className="rtl:rotate-180" />
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); removeImage(img); }}
                          className="absolute top-1.5 end-1.5 w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center hover:bg-error transition-colors"
                          title={t('cases.removeImage', 'Remove image')}
                        >
                          <X size={12} />
                        </button>
                        {coverImage === img && (
                          <span className="absolute bottom-1.5 end-1.5 px-2 py-0.5 bg-primary text-primary-content text-[8px] font-bold rounded-md uppercase tracking-widest shadow">
                            {t('cases.mainBadge', 'Main')}
                          </span>
                        )}
                      </div>
                      {selectedImages.length >= 2 && (
                        <div className="grid grid-cols-2 gap-1 p-1.5 bg-base-200 border-t border-neutral-light">
                          <button
                            type="button"
                            onClick={() => toggleBeforeImage(img)}
                            className={`py-1.5 min-h-[30px] rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                              isBefore
                                ? 'bg-amber-500 text-white shadow-sm'
                                : 'bg-base-100 text-base-content/70 border border-neutral-light hover:border-amber-500/50 hover:text-amber-600 dark:hover:text-amber-400'
                            }`}
                          >
                            {t('cases.beforeBtn', 'Before')}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleAfterImage(img)}
                            className={`py-1.5 min-h-[30px] rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                              isAfter
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : 'bg-base-100 text-base-content/70 border border-neutral-light hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400'
                            }`}
                          >
                            {t('cases.afterBtn', 'After')}
                          </button>
                        </div>
                      )}
                      <PhotoCaptionControl
                        value={imageCaptions[img] || ''}
                        onChange={(val) =>
                          setImageCaptions((prev) => ({ ...prev, [img]: val }))
                        }
                        t={t}
                        locked={!canCaptions}
                        onLockedClick={() =>
                          openUpgradeModal({
                            defaultPlan: 'pro',
                            triggerFeature: 'allowCaseCaptionsAndPinning',
                          })
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </div>

        <div className="p-4 sm:p-6 border-t border-neutral-light bg-base-100/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button onClick={() => setStep(s => s - 1)} className="px-4 sm:px-5 py-2.5 font-bold text-xs text-base-content/70 hover:bg-base-200 rounded-xl border border-neutral-light transition-all">
                {t('cases.back', 'Back')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsPosterPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold border border-neutral-light hover:border-primary text-base-content hover:text-primary transition-all cursor-pointer"
              title={t('editor.livePosterPreview', 'Live Poster Preview')}
            >
              <Eye size={14} />
              <span>{t('editor.livePosterPreview', 'Live Poster Preview')}</span>
            </button>
          </div>
          {step < 3 ? (
            <Button onClick={nextStep} disabled={isUploading} className="px-5 sm:px-8 shadow-xl shadow-primary/20">
              {t('cases.nextStage', 'Next Stage')} <ChevronRight size={18} className="rtl:rotate-180" />
            </Button>
          ) : (
            <Button onClick={handleSubmit} loading={isPending} disabled={isUploading} className="px-6 sm:px-10 shadow-xl shadow-primary/20">
              {t('cases.publishClinicalCase', 'Publish Clinical Case')}
            </Button>
          )}
        </div>
      </motion.div>

      <CasePosterPreviewModal
        isOpen={isPosterPreviewOpen}
        onClose={() => setIsPosterPreviewOpen(false)}
        caseData={{
          _id: 'draft',
          title: title.trim() || t('cases.untitledCase', 'Clinical Case Study'),
          description,
          category,
          treatmentType: treatmentTypes.length > 0 ? treatmentTypes : ['General'],
          selectedImages,
          coverImage: selectedImages.includes(coverImage) ? coverImage : selectedImages[0],
          beforeImage,
          afterImage,
          stepLabels: buildStepLabelsArray(selectedImages, imageCaptions),
          cardStyle,
        }}
        initialStyle={cardStyle && cardStyle !== 'inherit' ? cardStyle : portfolioShowcaseStyle}
        dentistName={user?.name ? formatDoctorDisplayName(user.name, isArabic) : 'Dentist'}
        clinicName={clinicName}
        onApplyStyle={(nextStyle) => {
          if (!canPerCaseCardStyle && nextStyle !== 'classic') {
            openUpgradeModal({
              defaultPlan: 'pro',
              triggerFeature: 'allowPerCaseCardStyle',
            });
            return;
          }
          setCardStyle(nextStyle);
        }}
      />

      <ImageEditorModal
        isOpen={
          staged.editingIndex !== null &&
          Boolean(staged.stagedItems[staged.editingIndex]?.file)
        }
        files={
          staged.editingIndex !== null && staged.stagedItems[staged.editingIndex]?.file
            ? [staged.stagedItems[staged.editingIndex].file]
            : []
        }
        defaultAspect="4:3"
        isProcessing={isUploading}
        onClose={() => staged.setEditingIndex(null)}
        onConfirm={staged.handleConfirmStagedEdit}
      />
    </div>
  );
}

// Small helper for the session listing
function UserIcon({ name }) {
  return (
    <span className="flex items-center gap-1 font-semibold text-base-content/80">
      <FileText size={12} /> {name}
    </span>
  );
}

// ════════════════════════════════════════════════
//  EDIT CASE MODAL
// ════════════════════════════════════════════════
function EditCaseModal({ caseData, onClose, portfolioShowcaseStyle = 'classic', clinicName = '' }) {
  const { t, i18n } = useTranslation(['portfolio', 'common']);
  const isArabic = i18n.language?.startsWith('ar');
  const user = useAuthStore((s) => s.user);
  const { can, getLimit, openUpgradeModal } = usePlan();
  const maxCaseImages = getLimit('maxCaseImages') || MAX_CASE_IMAGES;
  const canPerCaseCardStyle = can('allowPerCaseCardStyle');
  const canCaptions = can('allowCaseCaptionsAndPinning');
  const canPosterDownload = can('allowPosterDownload');
  const { data: library, isLoading: isLibraryLoading } = useMediaLibrary();
  const { mutate: editCase, isPending } = useEditCase();
  const { mutate: uploadImages, isPending: isUploading } = useUploadPortfolioImages();

  const initialTreatments = Array.isArray(caseData.treatmentType)
    ? caseData.treatmentType.filter(Boolean)
    : caseData.treatmentType
      ? [caseData.treatmentType]
      : ['General'];

  const [step, setStep] = useState(1);
  const [title, setTitle] = useState(caseData.title || '');
  const [description, setDescription] = useState(caseData.description || '');
  const [category, setCategory] = useState(caseData.category || '');
  const [treatmentTypes, setTreatmentTypes] = useState(
    initialTreatments.length > 0 ? initialTreatments : ['General']
  );
  const [customCatInput, setCustomCatInput] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [selectedImages, setSelectedImages] = useState(caseData.selectedImages || []);
  const [coverImage, setCoverImage] = useState(caseData.coverImage || (caseData.selectedImages?.[0] || ''));
  const [beforeImage, setBeforeImage] = useState(caseData.beforeImage || null);
  const [afterImage, setAfterImage] = useState(caseData.afterImage || null);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [cardStyle, setCardStyle] = useState(caseData.cardStyle || 'inherit');
  const [imageCaptions, setImageCaptions] = useState(() => buildInitialCaptionMap(caseData));
  const [isExportingPoster, setIsExportingPoster] = useState(false);
  const staged = useStagedCaseImages({
    selectedImages,
    maxCaseImages,
    openUpgradeModal,
    uploadImages,
    setSelectedImages,
    setCoverImage,
    setError,
    t,
  });
  const [isPosterPreviewOpen, setIsPosterPreviewOpen] = useState(false);

  const allCategories = [...new Set([...TREATMENT_TYPES, ...getCustomCategories(), ...treatmentTypes])];

  const toggleTreatmentType = (type) => {
    setTreatmentTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]
    );
    setError('');
  };

  const handleAddCustomCategory = () => {
    const trimmed = customCatInput.trim();
    if (!trimmed) return;
    saveCustomCategory(trimmed);
    if (!treatmentTypes.includes(trimmed)) {
      setTreatmentTypes((prev) => [...prev, trimmed]);
    }
    setCustomCatInput('');
    setShowCustomInput(false);
    setError('');
  };

  const toggleImage = (url) => {
    const isSelected = selectedImages.includes(url);
    if (!isSelected && selectedImages.length >= maxCaseImages) {
      if (maxCaseImages < MAX_CASE_IMAGES) {
        openUpgradeModal({
          defaultPlan: maxCaseImages < 6 ? 'pro' : 'elite',
          triggerFeature: 'maxCaseImages',
          quotaInfo: { current: selectedImages.length, limit: maxCaseImages },
        });
        return;
      }
      setError(
        t('cases.maxSelectionError', {
          max: maxCaseImages,
          defaultValue: `You can select a maximum of ${maxCaseImages} images per case.`,
        }),
      );
      return;
    }
    setError('');
    const newSelections = isSelected
      ? selectedImages.filter((u) => u !== url)
      : [...selectedImages, url];
    setSelectedImages(newSelections);
    if (isSelected) {
      setImageCaptions((prev) => {
        if (!(url in prev)) return prev;
        const nextMap = { ...prev };
        delete nextMap[url];
        return nextMap;
      });
      if (coverImage === url) {
        setCoverImage(newSelections.length > 0 ? newSelections[0] : '');
      }
      if (newSelections.length < 2) {
        setBeforeImage(null);
        setAfterImage(null);
      } else {
        if (beforeImage === url) setBeforeImage(null);
        if (afterImage === url) setAfterImage(null);
      }
    }
  };

  const removeImage = (url) => {
    const next = selectedImages.filter((u) => u !== url);
    setSelectedImages(next);
    setImageCaptions((prev) => {
      if (!(url in prev)) return prev;
      const nextMap = { ...prev };
      delete nextMap[url];
      return nextMap;
    });
    if (coverImage === url) {
      setCoverImage(next.length > 0 ? next[0] : '');
    }
    if (next.length < 2) {
      setBeforeImage(null);
      setAfterImage(null);
    } else {
      if (beforeImage === url) setBeforeImage(null);
      if (afterImage === url) setAfterImage(null);
    }
    setError('');
  };

  const toggleBeforeImage = (url) => {
    setError('');
    if (beforeImage === url) {
      setBeforeImage(null);
    } else {
      setBeforeImage(url);
      if (afterImage === url) setAfterImage(null);
    }
  };

  const toggleAfterImage = (url) => {
    setError('');
    if (afterImage === url) {
      setAfterImage(null);
    } else {
      setAfterImage(url);
      if (beforeImage === url) setBeforeImage(null);
    }
  };

  const onDeviceUpload = staged.handleFilesSelected;

  const moveImage = (index, delta) => {
    setSelectedImages((prev) => {
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  };

  const jumpToStep = (targetStep) => {
    setError('');
    if (targetStep <= step) {
      setStep(targetStep);
      return;
    }
    if (selectedImages.length === 0) {
      setError(t('cases.selectImageToProceedError', 'Select or upload at least one image to proceed.'));
      return;
    }
    if (targetStep === 3) {
      if (!title.trim()) {
        setError(t('cases.titleRequiredProceedError', 'Title is required to proceed.'));
        setStep(2);
        return;
      }
      if (treatmentTypes.length === 0) {
        setError(t('cases.selectTreatmentProceedError', 'Select at least one treatment type to proceed.'));
        setStep(2);
        return;
      }
      if (!coverImage && selectedImages.length > 0) setCoverImage(selectedImages[0]);
    }
    setStep(targetStep);
  };

  const nextStep = () => {
    setError('');
    if (step === 1) {
      if (staged.stagedItems.length > 0) {
        staged.handleUploadStaged(() => setStep(2));
        return;
      }
      if (selectedImages.length === 0) {
        setError(t('cases.selectImageToProceedError', 'Select or upload at least one image to proceed.'));
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!title.trim()) {
        setError(t('cases.titleRequiredProceedError', 'Title is required to proceed.'));
        return;
      }
      if (treatmentTypes.length === 0) {
        setError(t('cases.selectTreatmentProceedError', 'Select at least one treatment type to proceed.'));
        return;
      }
      if (!coverImage && selectedImages.length > 0) setCoverImage(selectedImages[0]);
      setStep(3);
    }
  };

  const handleExportPoster = async () => {
    if (!canPosterDownload) {
      openUpgradeModal({
        defaultPlan: 'pro',
        triggerFeature: 'allowPosterDownload',
      });
      return;
    }
    if (isExportingPoster) return;
    setIsExportingPoster(true);
    try {
      const effectiveStyle = cardStyle && cardStyle !== 'inherit' ? cardStyle : 'classic';
      const parsedStepLabels = buildStepLabelsArray(selectedImages, imageCaptions);

      await exportCasePoster({
        caseData: {
          ...caseData,
          title,
          description,
          treatmentType: treatmentTypes,
          selectedImages,
          coverImage,
          beforeImage,
          afterImage,
          stepLabels: parsedStepLabels,
        },
        dentistName: user?.name ? formatDoctorDisplayName(user.name, isArabic) : 'Dentist',
        clinicName: clinicName || '',
        style: effectiveStyle,
        isArabic,
      });
      toast.success(t('public.posterGenerated', 'Social poster exported successfully!'));
    } catch (err) {
      console.error('Error generating poster:', err);
      toast.error(t('public.posterFailed', 'Failed to generate social poster.'));
    } finally {
      setIsExportingPoster(false);
    }
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (isPending || isUploading) return;
    setError('');

    if (!title.trim()) {
      setError(t('cases.titleRequiredSaveError', 'Title is required to save changes.'));
      return;
    }
    if (treatmentTypes.length === 0) {
      setError(t('cases.selectTreatmentSaveError', 'Select at least one treatment type to save changes.'));
      return;
    }
    if (selectedImages.length === 0) {
      setError(t('cases.selectImageSaveError', 'Select or upload at least one image to save changes.'));
      return;
    }
    if (selectedImages.length > maxCaseImages) {
      if (maxCaseImages < MAX_CASE_IMAGES) {
        openUpgradeModal({
          defaultPlan: maxCaseImages < 6 ? 'pro' : 'elite',
          triggerFeature: 'maxCaseImages',
          quotaInfo: { current: selectedImages.length, limit: maxCaseImages },
        });
        return;
      }
      setError(
        t('editor.maxImagesError', {
          max: maxCaseImages,
          defaultValue: `Maximum of ${maxCaseImages} images allowed per case.`,
        }),
      );
      return;
    }
    if ((beforeImage && !afterImage) || (!beforeImage && afterImage)) {
      setError(
        t(
          'cases.beforeAfterPairError',
          'Please select both a Before and After image, or clear the partial selection.',
        ),
      );
      return;
    }

    const resolvedCover = selectedImages.includes(coverImage) ? coverImage : selectedImages[0];
    const parsedStepLabels = buildStepLabelsArray(selectedImages, imageCaptions);

    editCase({
      caseId: caseData._id,
      title: title.trim(),
      description,
      category,
      cardStyle,
      stepLabels: parsedStepLabels,
      treatmentType: treatmentTypes,
      selectedImages,
      coverImage: resolvedCover,
      beforeImage: beforeImage || null,
      afterImage: afterImage || null,
    }, {
      onSuccess: () => onClose(),
      onError: (err) => setError(err?.response?.data?.message || t('cases.updateFailedError', 'Failed to update case')),
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#191919]/60 backdrop-blur-sm cursor-pointer"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 50 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 50 }}
        className="relative bg-base-200 rounded-t-3xl sm:rounded-3xl shadow-2xl max-w-2xl w-full z-10 border border-neutral-light max-h-[90dvh] sm:max-h-[85vh] flex flex-col overflow-hidden"
      >
        <div className="p-4 sm:p-6 border-b border-neutral-light bg-base-100/60 shrink-0">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <h3 className="font-bold text-lg sm:text-xl text-base-content tracking-tight">
              {t('cases.editCaseStudy', 'Edit Case Study')}
            </h3>
            <button onClick={onClose} className="p-2 rounded-xl border border-neutral-light hover:bg-base-100 transition-colors text-base-content">
              <X size={20} />
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {[
              { id: 1, label: t('cases.photosStep', '1. Photos') },
              { id: 2, label: t('cases.detailsStep', '2. Details') },
              { id: 3, label: t('cases.previewBeforeAfterStep', '3. Preview & Before/After') },
            ].map((item) => {
              const isActive = step === item.id;
              const isDone = step > item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToStep(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-primary text-primary-content border-primary shadow-sm shadow-primary/20'
                      : isDone
                        ? 'bg-primary/10 text-primary border-primary/25 hover:bg-primary/15'
                        : 'bg-base-200 text-base-content/65 border-neutral-light hover:border-primary/40 hover:text-base-content'
                  }`}
                >
                  {isDone && <Check size={12} className="shrink-0" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-error/10 border border-error/20 text-error text-sm font-bold flex items-center gap-3">
              <AlertCircle size={18} className="shrink-0" />
              {error}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-base-100 p-3 rounded-xl border border-neutral-light">
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-black tabular-nums ${!isArabic ? 'uppercase tracking-widest' : ''} text-base-content/60`}>
                    {t('cases.selectedCountLabel', {
                      count: selectedImages.length,
                      max: maxCaseImages,
                      defaultValue: `Selected: ${selectedImages.length} / ${maxCaseImages}`,
                    })}
                  </span>
                  {maxCaseImages < MAX_CASE_IMAGES && (
                    <button
                      type="button"
                      onClick={() =>
                        openUpgradeModal({
                          defaultPlan: maxCaseImages < 6 ? 'pro' : 'elite',
                          triggerFeature: 'maxCaseImages',
                          quotaInfo: { current: selectedImages.length, limit: maxCaseImages },
                        })
                      }
                      className="cursor-pointer"
                    >
                      <PlanLockPill requiredPlan={maxCaseImages < 6 ? 'pro' : 'elite'} />
                    </button>
                  )}
                </div>
                <span className={`text-[10px] font-bold tabular-nums text-primary ${!isArabic ? 'uppercase tracking-tighter' : ''}`}>
                  {t('cases.limitPhotosLabel', {
                    max: maxCaseImages,
                    defaultValue: `Limit: ${maxCaseImages} Photos`,
                  })}
                </span>
              </div>

              <DeviceImageUploadZone
                selectedCount={selectedImages.length + staged.stagedItems.length}
                maxImages={maxCaseImages}
                isUploading={isUploading}
                onFilesSelected={onDeviceUpload}
                onUpgradeClick={() =>
                  openUpgradeModal({
                    defaultPlan: maxCaseImages < 6 ? 'pro' : 'elite',
                    triggerFeature: 'maxCaseImages',
                    quotaInfo: { current: selectedImages.length + staged.stagedItems.length, limit: maxCaseImages },
                  })
                }
              />

              <StagedCasePhotosTray
                items={staged.stagedItems}
                isUploading={isUploading}
                onEdit={(idx) => staged.setEditingIndex(idx)}
                onRemove={staged.handleRemoveStaged}
                onUploadAll={staged.handleUploadStaged}
              />

              {selectedImages.length > 0 && (
                <div className="border border-neutral-light rounded-xl p-3 bg-base-100 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={`text-[10px] font-bold tabular-nums ${!isArabic ? 'uppercase tracking-widest' : ''} text-base-content/60`}>
                      {t('cases.selectedPhotosCount', {
                        count: selectedImages.length,
                        max: maxCaseImages,
                        defaultValue: `Selected Photos (${selectedImages.length} / ${maxCaseImages})`,
                      })}
                    </p>
                    {selectedImages.length >= 2 && (
                      <span className="text-[10px] text-primary font-semibold">
                        {t('cases.quickBeforeAfterHint', 'Tag Before / After right here if needed')}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {selectedImages.map((img, i) => {
                      const isBefore = beforeImage === img;
                      const isAfter = afterImage === img;
                      return (
                        <div key={img} className="flex flex-col items-center gap-1">
                          <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-primary/40 bg-base-200">
                            <SafeImage src={img} className="w-full h-full object-cover" alt={`${i + 1}`} />
                            <button
                              type="button"
                              onClick={() => removeImage(img)}
                              className="absolute top-0.5 end-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-error transition-colors"
                              title={t('cases.removeImage', 'Remove image')}
                            >
                              <X size={10} />
                            </button>
                          </div>
                          {selectedImages.length >= 2 && (
                            <div className="grid grid-cols-2 gap-0.5 w-16">
                              <button
                                type="button"
                                onClick={() => toggleBeforeImage(img)}
                                className={`py-0.5 rounded text-[9px] font-bold transition-colors cursor-pointer ${
                                  isBefore
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-base-200 text-base-content/70 hover:text-amber-600'
                                }`}
                                title={t('cases.beforeBtn', 'Before')}
                              >
                                {t('cases.beforeShort', 'B')}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleAfterImage(img)}
                                className={`py-0.5 rounded text-[9px] font-bold transition-colors cursor-pointer ${
                                  isAfter
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-base-200 text-base-content/70 hover:text-emerald-600'
                                }`}
                                title={t('cases.afterBtn', 'After')}
                              >
                                {t('cases.afterShort', 'A')}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="relative">
                <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-base-content/60" />
                <input
                  type="text"
                  placeholder={t('cases.filterGallery', 'Filter gallery...')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-base-100 text-base-content border border-neutral-light rounded-xl py-2 ps-10 pe-4 text-xs focus:outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-base-content/60">
                  {t('cases.chooseFromMediaLibrary', 'Or Choose from Session Media Library')}
                </p>
                {isLibraryLoading ? (
                  <MediaLibrarySkeleton />
                ) : (
                  library?.filter(s => s.patientName.toLowerCase().includes(searchQuery.toLowerCase())).map(session => (
                    <div key={session.sessionId} className="border border-neutral-light bg-base-100 rounded-xl p-3">
                      <p className="text-xs font-bold mb-2 text-base-content/60">{session.patientName}</p>
                      <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                        {session.images.map((img, idx) => (
                          <div key={idx} onClick={() => toggleImage(img)} className={`aspect-square rounded-lg overflow-hidden cursor-pointer relative border-2 ${selectedImages.includes(img) ? 'border-primary' : 'border-transparent'}`}>
                            <SafeImage src={img} className="w-full h-full object-cover" alt="" />
                            {selectedImages.includes(img) && (
                              <div className="absolute top-1 end-1 w-4 h-4 rounded-full bg-primary text-primary-content flex items-center justify-center">
                                <Check size={10} strokeWidth={4} />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-bold text-base-content">
                  {t('cases.clinicalTitle', 'Clinical Title *')}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('cases.clinicalTitlePlaceholder', 'e.g. Upper Jaw Reconstruction')}
                  className="w-full bg-base-100 text-base-content border border-neutral-light rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-base-content">
                  {t('cases.procedureSummary', 'Procedure Summary')}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  className="w-full bg-base-100 text-base-content border border-neutral-light rounded-xl p-4 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-base-content">
                  {t('cases.cardHighlightTag', 'Card Highlight Tag (Optional — shown publicly)')}
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder={t('cases.cardHighlightPlaceholder', 'e.g. Smile Makeover, Single Visit, Full Arch')}
                  className="w-full bg-base-100 text-base-content border border-neutral-light rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div className="space-y-3">
                <label className="text-sm font-bold text-base-content">
                  {t('cases.treatmentType', 'Treatment Type *')}
                </label>

                {treatmentTypes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {treatmentTypes.map((cat) => (
                      <span
                        key={cat}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg bg-primary/10 text-primary border border-primary/20"
                      >
                        {translatePortfolioSpecialty(cat, t)}
                        <button
                          type="button"
                          onClick={() => toggleTreatmentType(cat)}
                          className="hover:text-error transition-colors ms-0.5"
                        >
                          <X size={12} strokeWidth={3} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {allCategories.map((type) => {
                    const isSelected = treatmentTypes.includes(type);
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => toggleTreatmentType(type)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${isSelected
                          ? 'bg-primary text-primary-content border-primary shadow-md shadow-primary/20'
                          : 'bg-base-100 text-base-content/70 border-neutral-light hover:border-primary'
                          }`}
                      >
                        {translatePortfolioSpecialty(type, t)}
                      </button>
                    );
                  })}

                  {!showCustomInput && (
                    <button
                      type="button"
                      onClick={() => setShowCustomInput(true)}
                      className="px-4 py-2 rounded-xl text-xs font-bold border border-dashed border-primary/40 text-primary/70 hover:border-primary hover:text-primary hover:bg-primary/5 transition-all flex items-center gap-1"
                    >
                      <Plus size={12} />
                      {t('cases.custom', 'Custom')}
                    </button>
                  )}
                </div>

                {showCustomInput && (
                  <div className="flex gap-2 mt-1">
                    <input
                      type="text"
                      autoFocus
                      className="flex-1 bg-base-100 text-base-content border border-neutral-light rounded-xl py-2 px-4 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      placeholder={t('cases.customPlaceholder', 'Type custom category...')}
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
                      className="px-4 py-2 bg-primary text-primary-content rounded-xl text-xs font-bold disabled:opacity-40 transition-all"
                    >
                      {t('cases.add', 'Add')}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowCustomInput(false); setCustomCatInput(''); }}
                      className="p-2 rounded-xl text-base-content/60 hover:bg-base-100 transition-all"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>

              {/* Showcase Card Style Override */}
              <div className="space-y-2 pt-2 border-t border-neutral-light/60">
                <label className="text-sm font-bold text-base-content flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span>{t('editor.cardStyle', 'Card Style')}</span>
                    {!canPerCaseCardStyle && <PlanLockPill requiredPlan="pro" />}
                  </span>
                  <span className="text-[11px] font-normal text-base-content/60">
                    {t('cases.optionalOverride', 'Optional override')}
                  </span>
                </label>
                <select
                  value={cardStyle}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    if (!canPerCaseCardStyle && nextVal !== 'inherit') {
                      openUpgradeModal({
                        defaultPlan: 'pro',
                        triggerFeature: 'allowPerCaseCardStyle',
                      });
                      return;
                    }
                    setCardStyle(nextVal);
                  }}
                  className="w-full bg-base-100 text-base-content border border-neutral-light rounded-xl py-2.5 px-3 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                >
                  <option value="inherit">{t('editor.inheritStyle', 'Inherit Portfolio Style')}</option>
                  <option value="classic">{t('editor.styleClassic', 'Clinical Classic')}</option>
                  <option value="surgical-filmstrip">{t('editor.styleFilmstrip', 'Surgical Filmstrip')}</option>
                  <option value="radiograph-split">{t('editor.styleRadiograph', 'Radiograph Split')}</option>
                  <option value="clinical-signature">{t('editor.styleSignature', 'Clinical Signature')}</option>
                </select>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-base-content/60 uppercase tabular-nums">
                  {t('cases.pickDisplayCoverAndOrder', {
                    count: selectedImages.length,
                    max: maxCaseImages,
                    defaultValue: `Pick Display Cover & Image Order (${selectedImages.length} / ${maxCaseImages})`,
                  })}
                </p>
                {selectedImages.length < maxCaseImages && (
                  <DeviceImageUploadZone
                    selectedCount={selectedImages.length}
                    maxImages={maxCaseImages}
                    isUploading={isUploading}
                    onFilesSelected={onDeviceUpload}
                    compact
                  />
                )}
              </div>
              <BeforeAfterStatusBar
                selectedImages={selectedImages}
                beforeImage={beforeImage}
                afterImage={afterImage}
                onClear={() => { setBeforeImage(null); setAfterImage(null); setError(''); }}
              />
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {selectedImages.map((img, idx) => {
                  const isBefore = beforeImage === img;
                  const isAfter = afterImage === img;
                  return (
                    <div key={img} className={`rounded-xl overflow-hidden border-2 bg-base-100 transition-all flex flex-col ${coverImage === img ? 'border-primary shadow-md' : 'border-neutral-light hover:border-primary/50'}`}>
                      <div onClick={() => setCoverImage(img)} className="cursor-pointer aspect-square overflow-hidden relative">
                        <SafeImage src={img} className="w-full h-full object-cover" alt={`${idx + 1}`} />
                        {selectedImages.length > 1 && (
                          <div className="absolute top-1.5 start-1.5 flex gap-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveImage(idx, -1)}
                              className="w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center hover:bg-black/85 disabled:opacity-30 transition-colors"
                              title={t('cases.moveEarlier', 'Move Earlier')}
                            >
                              <ChevronLeft size={13} className="rtl:rotate-180" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === selectedImages.length - 1}
                              onClick={() => moveImage(idx, 1)}
                              className="w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center hover:bg-black/85 disabled:opacity-30 transition-colors"
                              title={t('cases.moveLater', 'Move Later')}
                            >
                              <ChevronRight size={13} className="rtl:rotate-180" />
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); removeImage(img); }}
                          className="absolute top-1.5 end-1.5 w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center hover:bg-error transition-colors"
                          title={t('cases.removeImage', 'Remove image')}
                        >
                          <X size={12} />
                        </button>
                        {coverImage === img && (
                          <span className="absolute bottom-1.5 end-1.5 px-1.5 py-0.5 bg-primary text-primary-content text-[8px] font-bold rounded uppercase tracking-widest shadow">
                            {t('cases.mainBadge', 'Main')}
                          </span>
                        )}
                      </div>
                      {selectedImages.length >= 2 && (
                        <div className="grid grid-cols-2 gap-1 p-1.5 bg-base-200 border-t border-neutral-light">
                          <button
                            type="button"
                            onClick={() => toggleBeforeImage(img)}
                            className={`py-1.5 min-h-[30px] rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                              isBefore
                                ? 'bg-amber-500 text-white shadow-sm'
                                : 'bg-base-100 text-base-content/70 border border-neutral-light hover:border-amber-500/50 hover:text-amber-600 dark:hover:text-amber-400'
                            }`}
                          >
                            {t('cases.beforeBtn', 'Before')}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleAfterImage(img)}
                            className={`py-1.5 min-h-[30px] rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                              isAfter
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : 'bg-base-100 text-base-content/70 border border-neutral-light hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400'
                            }`}
                          >
                            {t('cases.afterBtn', 'After')}
                          </button>
                        </div>
                      )}
                      <PhotoCaptionControl
                        value={imageCaptions[img] || ''}
                        onChange={(val) =>
                          setImageCaptions((prev) => ({ ...prev, [img]: val }))
                        }
                        t={t}
                        locked={!canCaptions}
                        onLockedClick={() =>
                          openUpgradeModal({
                            defaultPlan: 'pro',
                            triggerFeature: 'allowCaseCaptionsAndPinning',
                          })
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 sm:p-6 border-t border-neutral-light bg-base-100/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button onClick={onClose} className="px-3 sm:px-4 py-2 font-bold text-xs text-base-content/60 hover:text-base-content transition-colors">
              {t('cases.cancel', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={() => setIsPosterPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold border border-neutral-light hover:border-primary text-base-content hover:text-primary transition-all cursor-pointer"
              title={t('editor.livePosterPreview', 'Live Poster Preview')}
            >
              <Eye size={13} />
              <span className="hidden sm:inline">{t('editor.livePosterPreview', 'Live Poster Preview')}</span>
              <span className="sm:hidden">{t('editor.preview', 'Preview')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportPoster}
              disabled={isExportingPoster}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold border border-neutral-light hover:border-primary text-base-content hover:text-primary transition-all cursor-pointer disabled:opacity-50"
              title={t('editor.downloadPoster', 'Download Social Poster (PNG)')}
            >
              {isExportingPoster ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <ImageIcon size={13} />
              )}
              <span className="hidden sm:inline">{isExportingPoster ? t('editor.generatingPoster', 'Exporting...') : t('editor.downloadPoster', 'Download Poster (PNG)')}</span>
              <span className="sm:hidden">{t('public.downloadPoster', 'Poster')}</span>
              {!canPosterDownload && <PlanLockPill requiredPlan="pro" />}
            </button>
          </div>
          <div className="flex gap-2 sm:gap-3">
            {step > 1 && (
              <button onClick={() => setStep(s => s - 1)} className="px-4 sm:px-6 py-2.5 bg-base-100 border border-neutral-light text-base-content rounded-xl font-bold text-xs hover:bg-base-200 transition-colors">
                {t('cases.back', 'Back')}
              </button>
            )}
            {step < 3 ? (
              <button onClick={nextStep} disabled={isUploading} className="bg-primary text-primary-content px-6 sm:px-8 py-2.5 rounded-xl font-bold text-xs shadow-lg shadow-primary/20 disabled:opacity-50">
                {t('cases.next', 'Next')}
              </button>
            ) : (
              <Button onClick={handleSubmit} loading={isPending} disabled={isUploading} className="px-6 sm:px-10">
                {t('cases.confirmEdits', 'Confirm Edits')}
              </Button>
            )}
          </div>
        </div>
      </motion.div>

      <CasePosterPreviewModal
        isOpen={isPosterPreviewOpen}
        onClose={() => setIsPosterPreviewOpen(false)}
        caseData={{
          ...caseData,
          title: title.trim() || t('cases.untitledCase', 'Clinical Case Study'),
          description,
          category,
          treatmentType: treatmentTypes.length > 0 ? treatmentTypes : ['General'],
          selectedImages,
          coverImage: selectedImages.includes(coverImage) ? coverImage : selectedImages[0],
          beforeImage,
          afterImage,
          stepLabels: buildStepLabelsArray(selectedImages, imageCaptions),
          cardStyle,
        }}
        initialStyle={cardStyle && cardStyle !== 'inherit' ? cardStyle : portfolioShowcaseStyle}
        dentistName={user?.name ? formatDoctorDisplayName(user.name, isArabic) : 'Dentist'}
        clinicName={clinicName}
        onApplyStyle={(nextStyle) => {
          if (!canPerCaseCardStyle && nextStyle !== 'classic') {
            openUpgradeModal({
              defaultPlan: 'pro',
              triggerFeature: 'allowPerCaseCardStyle',
            });
            return;
          }
          setCardStyle(nextStyle);
        }}
      />

      <ImageEditorModal
        isOpen={
          staged.editingIndex !== null &&
          Boolean(staged.stagedItems[staged.editingIndex]?.file)
        }
        files={
          staged.editingIndex !== null && staged.stagedItems[staged.editingIndex]?.file
            ? [staged.stagedItems[staged.editingIndex].file]
            : []
        }
        defaultAspect="4:3"
        isProcessing={isUploading}
        onClose={() => staged.setEditingIndex(null)}
        onConfirm={staged.handleConfirmStagedEdit}
      />
    </div>
  );
}
