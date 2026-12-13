import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Info,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  Scissors,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../Modal';

const MAX_TRIM_DURATION_SEC = 120;
const MIN_TRIM_DURATION_SEC = 1;

function formatTimecode(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function VideoTrimmerContent({
  file,
  initialTitle = '',
  isUploading = false,
  uploadProgress = 0,
  onClose,
  onConfirm,
}) {
  const { t } = useTranslation(['portfolio', 'common']);
  const videoRef = useRef(null);

  const [rawDuration, setRawDuration] = useState(0);
  const [metadataReady, setMetadataReady] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [title, setTitle] = useState(initialTitle || '');

  useEffect(() => {
    const el = videoRef.current;
    if (!file || !el) return undefined;
    const objectUrl = URL.createObjectURL(file);
    el.src = objectUrl;

    return () => {
      el.pause();
      el.removeAttribute('src');
      el.load();
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (!el) return;
    const dur = Number(el.duration);
    if (!Number.isFinite(dur) || dur <= 0) {
      setLoadError(t('videoTrimmer.unreadableVideo', 'Could not read video duration. Please try another MP4/MOV/WebM file.'));
      setMetadataReady(false);
      return;
    }
    const roundedDur = Math.round(dur * 10) / 10;
    const initialEnd = Math.min(roundedDur, MAX_TRIM_DURATION_SEC);
    setLoadError('');
    setRawDuration(roundedDur);
    setStartTime(0);
    setEndTime(initialEnd);
    setCurrentTime(0);
    setMetadataReady(true);
  };

  const handleVideoError = () => {
    setLoadError(t('videoTrimmer.unreadableVideo', 'Could not decode this video in your browser. Please try MP4 (H.264) or WebM.'));
    setMetadataReady(false);
  };

  const seekVideoTo = (seconds) => {
    const el = videoRef.current;
    if (!el || !metadataReady) return;
    const clamped = Math.max(0, Math.min(rawDuration, seconds));
    el.currentTime = clamped;
    setCurrentTime(clamped);
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    const now = Number(el.currentTime) || 0;
    if (endTime > startTime && now >= endTime) {
      el.currentTime = startTime;
      setCurrentTime(startTime);
      return;
    }
    setCurrentTime(now);
  };

  const handleTogglePlay = async () => {
    const el = videoRef.current;
    if (!el || !metadataReady) return;
    if (el.paused) {
      if (el.currentTime < startTime || el.currentTime >= endTime - 0.15) {
        el.currentTime = startTime;
        setCurrentTime(startTime);
      }
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const updateStart = (candidate) => {
    if (!metadataReady || rawDuration <= 0) return;
    const minClip = Math.min(MIN_TRIM_DURATION_SEC, rawDuration);
    const maxStart = Math.max(0, rawDuration - minClip);
    const nextStart = Math.round(Math.max(0, Math.min(maxStart, candidate)) * 10) / 10;

    let nextEnd = endTime;
    if (nextEnd - nextStart < minClip) {
      nextEnd = Math.min(rawDuration, Math.round((nextStart + minClip) * 10) / 10);
    } else if (nextEnd - nextStart > MAX_TRIM_DURATION_SEC) {
      nextEnd = Math.min(rawDuration, Math.round((nextStart + MAX_TRIM_DURATION_SEC) * 10) / 10);
    }

    setStartTime(nextStart);
    setEndTime(nextEnd);
    seekVideoTo(nextStart);
  };

  const updateEnd = (candidate) => {
    if (!metadataReady || rawDuration <= 0) return;
    const minClip = Math.min(MIN_TRIM_DURATION_SEC, rawDuration);
    const nextEnd = Math.round(Math.max(minClip, Math.min(rawDuration, candidate)) * 10) / 10;

    let nextStart = startTime;
    if (nextEnd - nextStart < minClip) {
      nextStart = Math.max(0, Math.round((nextEnd - minClip) * 10) / 10);
    } else if (nextEnd - nextStart > MAX_TRIM_DURATION_SEC) {
      nextStart = Math.max(0, Math.round((nextEnd - MAX_TRIM_DURATION_SEC) * 10) / 10);
    }

    setStartTime(nextStart);
    setEndTime(nextEnd);
    seekVideoTo(Math.max(nextStart, nextEnd - 1.5));
  };

  const handleAutoFit = () => {
    if (!metadataReady || rawDuration <= 0) return;
    const fittedEnd = Math.min(rawDuration, Math.round((startTime + MAX_TRIM_DURATION_SEC) * 10) / 10);
    if (fittedEnd - startTime < Math.min(MIN_TRIM_DURATION_SEC, rawDuration)) {
      setStartTime(0);
      setEndTime(Math.min(rawDuration, MAX_TRIM_DURATION_SEC));
      seekVideoTo(0);
      return;
    }
    setEndTime(fittedEnd);
    seekVideoTo(startTime);
  };

  const selectedDuration = Math.max(0, endTime - startTime);
  const isDurationValid =
    metadataReady &&
    selectedDuration >= Math.min(MIN_TRIM_DURATION_SEC, rawDuration) &&
    selectedDuration <= MAX_TRIM_DURATION_SEC + 0.05;
  const exceedsRawLimit = rawDuration > MAX_TRIM_DURATION_SEC;

  const startPct = rawDuration > 0 ? Math.min(100, (startTime / rawDuration) * 100) : 0;
  const endPct = rawDuration > 0 ? Math.min(100, (endTime / rawDuration) * 100) : 100;
  const playheadPct =
    rawDuration > 0 ? Math.max(0, Math.min(100, (currentTime / rawDuration) * 100)) : 0;

  const handleConfirmUpload = () => {
    if (!isDurationValid || isUploading) return;
    onConfirm({
      file,
      trimStart: Number(startTime.toFixed(2)),
      trimEnd: Number(endTime.toFixed(2)),
      title: title.trim(),
    });
  };

  return (
    <div className="space-y-4">
      {/* Info Banner when raw video exceeds 2 minutes */}
      {exceedsRawLimit && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-info/10 border border-info/30 text-xs text-base-content">
          <Info size={16} className="text-info shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-bold text-base-content">
              {t('videoTrimmer.longVideoNoticeTitle', 'Video exceeds 02:00 — Trim your highlight segment')}
            </p>
            <p className="text-base-content/75 leading-relaxed">
              {t('videoTrimmer.longVideoNoticeBody', {
                total: formatTimecode(rawDuration),
                defaultValue:
                  'Your clip is {{total}} long. Slide the 02:00 window below to choose the exact segment to publish.',
              })}
            </p>
          </div>
        </div>
      )}

      {loadError && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold">
          <AlertCircle size={15} className="shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Video Player Preview */}
      <div className="relative rounded-2xl overflow-hidden bg-black border border-neutral-light aspect-video max-h-[300px] w-full flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          preload="metadata"
          onLoadedMetadata={handleLoadedMetadata}
          onError={handleVideoError}
          onTimeUpdate={handleTimeUpdate}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            seekVideoTo(startTime);
          }}
          onClick={handleTogglePlay}
          className="w-full h-full object-contain cursor-pointer"
        />

        {!metadataReady && !loadError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-white text-xs font-semibold">
            <Loader2 size={22} className="animate-spin text-primary" />
            <span>{t('videoTrimmer.loadingMetadata', 'Preparing video trimmer...')}</span>
          </div>
        )}

        {metadataReady && (
          <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={isUploading}
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/75 hover:bg-black/90 text-white text-xs font-bold border border-white/20 backdrop-blur-md transition-all cursor-pointer"
            >
              {isPlaying ? <Pause size={13} /> : <Play size={13} />}
              <span>
                {isPlaying
                  ? t('videoTrimmer.pause', 'Pause')
                  : t('videoTrimmer.previewSegment', 'Preview Clip')}
              </span>
            </button>

            <span
              dir="ltr"
              className="px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-mono font-bold tabular-nums border border-white/15"
            >
              {formatTimecode(currentTime)} / {formatTimecode(rawDuration)}
            </span>
          </div>
        )}
      </div>

      {/* Interactive Dual-Handle Scrubber (always LTR timeline) */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-base-100 border border-neutral-light space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-base-content">
            <Scissors size={14} className="text-primary shrink-0" />
            <span>{t('videoTrimmer.timelineLabel', 'Trim Range (up to 02:00)')}</span>
          </div>

          <div className="flex items-center gap-2">
            {exceedsRawLimit && (
              <button
                type="button"
                disabled={!metadataReady || isUploading}
                onClick={handleAutoFit}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-primary/10 text-primary border border-primary/25 hover:bg-primary/20 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Sparkles size={12} />
                <span>{t('videoTrimmer.autoFitBtn', 'Auto-Fit 2:00')}</span>
              </button>
            )}
            <span
              dir="ltr"
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold tabular-nums border ${
                isDurationValid
                  ? 'bg-success/10 text-success border-success/30'
                  : 'bg-error/10 text-error border-error/30'
              }`}
            >
              {t('videoTrimmer.selectedDurationBadge', {
                selected: formatTimecode(selectedDuration),
                defaultValue: '{{selected}} / 02:00 max',
              })}
            </span>
          </div>
        </div>

        {/* Dual Range Bar */}
        <div dir="ltr" className="relative h-9 flex items-center select-none">
          <div className="w-full h-2.5 rounded-full bg-base-300 relative overflow-hidden">
            <div
              className="absolute top-0 bottom-0 bg-primary rounded-full transition-all duration-75"
              style={{
                left: `${startPct}%`,
                width: `${Math.max(0, endPct - startPct)}%`,
              }}
            />
            {metadataReady && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
                style={{ left: `${playheadPct}%` }}
              />
            )}
          </div>

          {/* Start Handle Input */}
          <input
            type="range"
            min={0}
            max={Math.max(1, rawDuration)}
            step={0.1}
            value={startTime}
            disabled={!metadataReady || isUploading}
            onChange={(e) => updateStart(Number(e.target.value))}
            aria-label={t('videoTrimmer.startHandleLabel', 'Start time')}
            className="absolute inset-0 w-full h-full appearance-none bg-transparent pointer-events-none z-20 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:cursor-ew-resize [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-primary [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:shadow-md [&::-moz-range-thumb]:cursor-ew-resize"
          />

          {/* End Handle Input */}
          <input
            type="range"
            min={0}
            max={Math.max(1, rawDuration)}
            step={0.1}
            value={endTime}
            disabled={!metadataReady || isUploading}
            onChange={(e) => updateEnd(Number(e.target.value))}
            aria-label={t('videoTrimmer.endHandleLabel', 'End time')}
            className="absolute inset-0 w-full h-full appearance-none bg-transparent pointer-events-none z-30 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-emerald-500 [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:cursor-ew-resize [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-emerald-500 [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:shadow-md [&::-moz-range-thumb]:cursor-ew-resize"
          />
        </div>

        {/* Fine-tune -1s / +1s controls & Timecode Readouts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Start Timecode & Nudge */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-base-200 border border-neutral-light">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-primary shrink-0" />
              <span className="text-[11px] font-bold text-base-content/70">
                {t('videoTrimmer.startLabel', 'Start')}:
              </span>
              <span dir="ltr" className="text-xs font-mono font-bold text-base-content tabular-nums">
                {formatTimecode(startTime)}
              </span>
            </div>
            <div dir="ltr" className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={!metadataReady || isUploading || startTime <= 0}
                onClick={() => updateStart(startTime - 1)}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-base-100 border border-neutral-light text-[11px] font-mono font-bold hover:border-primary/40 disabled:opacity-40 cursor-pointer"
                title="-1s"
              >
                <Minus size={11} />
                <span>1s</span>
              </button>
              <button
                type="button"
                disabled={!metadataReady || isUploading || startTime >= endTime - 1}
                onClick={() => updateStart(startTime + 1)}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-base-100 border border-neutral-light text-[11px] font-mono font-bold hover:border-primary/40 disabled:opacity-40 cursor-pointer"
                title="+1s"
              >
                <Plus size={11} />
                <span>1s</span>
              </button>
            </div>
          </div>

          {/* End Timecode & Nudge */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-base-200 border border-neutral-light">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-[11px] font-bold text-base-content/70">
                {t('videoTrimmer.endLabel', 'End')}:
              </span>
              <span dir="ltr" className="text-xs font-mono font-bold text-base-content tabular-nums">
                {formatTimecode(endTime)}
              </span>
            </div>
            <div dir="ltr" className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={!metadataReady || isUploading || endTime <= startTime + 1}
                onClick={() => updateEnd(endTime - 1)}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-base-100 border border-neutral-light text-[11px] font-mono font-bold hover:border-primary/40 disabled:opacity-40 cursor-pointer"
                title="-1s"
              >
                <Minus size={11} />
                <span>1s</span>
              </button>
              <button
                type="button"
                disabled={!metadataReady || isUploading || endTime >= rawDuration}
                onClick={() => updateEnd(endTime + 1)}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-base-100 border border-neutral-light text-[11px] font-mono font-bold hover:border-primary/40 disabled:opacity-40 cursor-pointer"
                title="+1s"
              >
                <Plus size={11} />
                <span>1s</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Optional Video Title Input */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold text-base-content/80 block">
          {t('featuredVideo.titleLabel', 'Video Title (Optional)')}
        </label>
        <input
          type="text"
          maxLength={120}
          disabled={isUploading}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('featuredVideo.titlePlaceholder', 'e.g. Meet Dr. Ahmed · Clinic Welcome & Case Reel')}
          className="w-full px-3.5 py-2.5 rounded-xl bg-base-100 border border-neutral-light text-sm text-base-content focus:outline-none focus:border-primary disabled:opacity-60"
        />
      </div>

      {/* Upload Progress */}
      {isUploading && (
        <div className="space-y-1.5">
          <progress
            className="progress progress-primary w-full"
            value={uploadProgress}
            max={100}
          />
          <p className="text-xs font-bold text-primary tabular-nums text-center">
            {t('featuredVideo.uploadingPct', { pct: uploadProgress })}
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <button
          type="button"
          disabled={isUploading}
          onClick={onClose}
          className="btn btn-sm btn-ghost rounded-xl"
        >
          {t('common:actions.cancel', 'Cancel')}
        </button>

        <button
          type="button"
          disabled={!isDurationValid || isUploading}
          onClick={handleConfirmUpload}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-primary text-primary-content hover:bg-primary/90 shadow-md shadow-primary/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isUploading ? (
            <Loader2 size={15} className="animate-spin" />
          ) : selectedDuration < rawDuration - 0.5 ? (
            <Scissors size={15} />
          ) : (
            <Upload size={15} />
          )}
          <span>
            {isUploading
              ? t('featuredVideo.uploadingPct', { pct: uploadProgress })
              : t('videoTrimmer.confirmUploadBtn', 'Trim & Publish Video')}
          </span>
          {!isUploading && isDurationValid && <Check size={14} />}
        </button>
      </div>
    </div>
  );
}

export default function VideoTrimmerModal({
  isOpen,
  file,
  initialTitle = '',
  isUploading = false,
  uploadProgress = 0,
  onClose,
  onConfirm,
}) {
  const { t } = useTranslation('portfolio');

  return (
    <Modal
      open={Boolean(isOpen && file)}
      onClose={() => {
        if (!isUploading) onClose?.();
      }}
      title={t('videoTrimmer.modalTitle', 'Trim & Prepare Featured Video')}
      size="lg"
    >
      {isOpen && file && (
        <VideoTrimmerContent
          key={`${file.name}-${file.size}-${file.lastModified}`}
          file={file}
          initialTitle={initialTitle}
          isUploading={isUploading}
          uploadProgress={uploadProgress}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      )}
    </Modal>
  );
}
