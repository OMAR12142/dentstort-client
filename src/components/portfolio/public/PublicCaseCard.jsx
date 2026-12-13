import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeftRight, Briefcase, Images, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SafeImage from '../SafeImage';
import { getPortfolioTheme } from '../../../utils/portfolioTheme';
import { useThemeStore } from '../../../store/themeStore';
import {
  formatDoctorDisplayName,
  resolveArtboardFrames,
  resolveFilmstripArtboard,
  resolveSignatureArtboard,
  resolveArtboardStepLabels,
  getCasePosterCategoryDisplay,
  getPhotoCaption,
  toEditorialTitleCase,
  translatePortfolioSpecialty,
} from '../../../utils/portfolioFormatters';

const FILMSTRIP_GRID_COLS = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

/**
 * PublicCaseCard — Renders a clinical case card according to the active style:
 * 1. 'surgical-filmstrip': 4:5 "The Surgical Journey" 4-frame 35mm cinema strip artboard
 * 2. 'clinical-signature': 4:5 split-tone monochrome + blue editorial artboard with stacked typography & cursive signature
 * 3. 'radiograph-split': 4:5 full-bleed radiograph artboard with hollow vertical initials & rotated stage captions
 * 4. 'classic': Standard clinical card layout
 */
export default function PublicCaseCard({
  caseData,
  slug,
  showcaseStyle = 'classic',
  dentistName = '',
  interactiveLink = true,
  onArtboardClick = null,
}) {
  const { t, i18n } = useTranslation('portfolio');
  const isArabic = i18n.language?.startsWith('ar');
  const isDark = useThemeStore((s) => s.isDark);

  const effectiveStyle =
    caseData.cardStyle && caseData.cardStyle !== 'inherit'
      ? caseData.cardStyle
      : showcaseStyle || 'classic';

  const theme = getPortfolioTheme(effectiveStyle, isDark);

  const treatmentList = Array.isArray(caseData.treatmentType)
    ? caseData.treatmentType.filter(Boolean)
    : caseData.treatmentType
      ? [caseData.treatmentType]
      : ['General'];
  const primaryTreatment = treatmentList[0] || 'General';
  const translatedPrimaryTreatment = translatePortfolioSpecialty(primaryTreatment, t);
  const extraTreatmentCount = Math.max(0, treatmentList.length - 1);
  const posterCategory = getCasePosterCategoryDisplay(caseData);

  const doctorDisplayName = dentistName
    ? formatDoctorDisplayName(dentistName, isArabic)
    : isArabic
      ? 'د. طبيب الأسنان'
      : 'Dr. Dentist';

  const renderWrapper = (content, extraClassName = '') => {
    if (!interactiveLink) {
      return (
        <div
          onClick={onArtboardClick || undefined}
          role={onArtboardClick ? 'button' : undefined}
          tabIndex={onArtboardClick ? 0 : undefined}
          onKeyDown={
            onArtboardClick
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onArtboardClick();
                  }
                }
              : undefined
          }
          className={`h-full ${onArtboardClick ? 'cursor-pointer' : ''} ${extraClassName}`}
        >
          {content}
        </div>
      );
    }

    return (
      <div className={`h-full ${extraClassName}`}>
        <Link to={`/portfolio/${slug}/case/${caseData._id}`} className="block h-full group">
          {content}
        </Link>
      </div>
    );
  };

  // ─────────────────────────────────────────────────────────────
  // Template 1: surgical-filmstrip (Connected Clinical Timeline & Viewfinder)
  // ─────────────────────────────────────────────────────────────
  if (effectiveStyle === 'surgical-filmstrip') {
    const { frames, labels, count } = resolveFilmstripArtboard(caseData);
    const gridColsClass = FILMSTRIP_GRID_COLS[count] || 'grid-cols-4';
    const subtitle = posterCategory.categorySubtitle;
    const isArabicDoc = /[\u0600-\u06FF]/.test(doctorDisplayName);
    const eyebrowCategory = posterCategory.isArabicCategory
      ? posterCategory.rawCategory
      : posterCategory.rawCategory.toUpperCase();

    return renderWrapper(
      <article
        className={`relative aspect-[4/5] w-full bg-[#0D0F12] text-white rounded-xl sm:rounded-2xl overflow-hidden flex flex-col justify-between shadow-lg hover:shadow-2xl transition-all duration-300 group-hover:-translate-y-1 border ${
          isDark ? 'border-white/10 hover:border-white/30' : 'border-zinc-300/90 hover:border-zinc-500'
        }`}
      >
        {/* Top Featured Star (kept subtle if featured) */}
        {caseData.isFeatured && (
          <span className="pointer-events-none absolute top-1.5 sm:top-2 start-1.5 sm:start-2.5 z-20 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-bold bg-white text-[#0D0F12] shadow-sm">
            <Star size={9} className="fill-current shrink-0" />
            <span className="hidden sm:inline">{t('cases.featured', 'Featured')}</span>
          </span>
        )}

        {/* Top Header Area (~25% height) */}
        <header className="h-[25%] px-2 sm:px-4 pt-2 sm:pt-3.5 pb-1 sm:pb-1.5 flex flex-col items-center justify-center text-center min-w-0">
          <span
            className={`text-[6.5px] sm:text-[8px] font-mono font-bold tracking-[0.12em] sm:tracking-[0.18em] text-slate-400/90 truncate ${
              caseData.isFeatured ? 'max-w-[78%] sm:max-w-[70%]' : 'max-w-[94%]'
            }`}
          >
            DENTSTORY ARCHIVE // {eyebrowCategory}
          </span>
          <span aria-hidden="true" className="mt-0.5 sm:mt-1 mb-0.5 sm:mb-1 w-6 sm:w-8 h-[1.5px] bg-white/30 rounded-full shrink-0" />
          <h3 className="text-[11px] sm:text-base font-extrabold tracking-tight text-white line-clamp-1 sm:line-clamp-2 break-words leading-snug">
            {caseData.title}
          </h3>
          <p className="hidden sm:block mt-0.5 text-xs italic text-slate-400 line-clamp-1 break-words max-w-[92%]">
            {subtitle}
          </p>
        </header>

        {/* Center Cinema Filmstrip Band (~42% height) */}
        <div className="h-[42%] flex flex-col justify-between bg-[#08090B] border-y border-white/10">
          {/* Top 35mm Sprocket Strip */}
          <div className="px-1.5 sm:px-2.5 py-1 sm:py-1.5 flex items-center justify-between gap-1 overflow-hidden select-none">
            {[...Array(14)].map((_, i) => (
              <span
                key={i}
                className="w-2 h-2 rounded-[2px] bg-[#1A1D24] border border-white/10 shrink-0"
              />
            ))}
          </div>

          {/* Dynamic 1..4 Side-by-Side Clinical Photo Frames + Final Frame Viewfinder */}
          <div className={`flex-1 grid ${gridColsClass} gap-1.5 px-2 py-0.5 min-h-0`}>
            {frames.map((imgUrl, idx) => {
              const isFinalOutcome = idx === count - 1;
              return (
                <div
                  key={idx}
                  className={`relative h-full rounded-[3px] overflow-hidden bg-[#14171D] border ${
                    isFinalOutcome ? 'border-white/35' : 'border-white/10'
                  } ${count === 1 ? 'w-full max-w-[78%] mx-auto' : 'w-full'}`}
                >
                  {imgUrl ? (
                    <SafeImage
                      src={imgUrl}
                      alt={`${caseData.title} — ${labels[idx]}`}
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                      fallback={<Briefcase size={16} className="text-white/15" />}
                      fallbackClassName="w-full h-full flex items-center justify-center bg-[#14171D]"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#161920] to-[#0F1116]">
                      <span className="text-[9px] font-mono text-white/25 tracking-widest">
                        0{idx + 1}
                      </span>
                    </div>
                  )}

                  {/* Final Outcome Corner Viewfinder Brackets */}
                  {isFinalOutcome && (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-1.5 z-10">
                      <span className="absolute top-0 start-0 w-2.5 h-2.5 border-t-[1.5px] border-s-[1.5px] border-white/85" />
                      <span className="absolute top-0 end-0 w-2.5 h-2.5 border-t-[1.5px] border-e-[1.5px] border-white/85" />
                      <span className="absolute bottom-0 start-0 w-2.5 h-2.5 border-b-[1.5px] border-s-[1.5px] border-white/85" />
                      <span className="absolute bottom-0 end-0 w-2.5 h-2.5 border-b-[1.5px] border-e-[1.5px] border-white/85" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom 35mm Sprocket Strip */}
          <div className="px-1.5 sm:px-2.5 py-1 sm:py-1.5 flex items-center justify-between gap-1 overflow-hidden select-none">
            {[...Array(14)].map((_, i) => (
              <span
                key={i}
                className="w-2 h-2 rounded-[2px] bg-[#1A1D24] border border-white/10 shrink-0"
              />
            ))}
          </div>
        </div>

        {/* Connected Clinical Progress Timeline & Stage Captions (~22% height) */}
        <div className={`h-[22%] grid ${gridColsClass} gap-1.5 px-2 items-center text-center`}>
          {labels.map((label, idx) => {
            const isFinalNode = idx === count - 1;
            return (
              <div key={idx} className="flex flex-col items-center justify-center min-w-0">
                {/* Connected Milestone Track */}
                <div className="relative w-full h-3.5 flex items-center justify-center mb-1">
                  {count > 1 ? (
                    <>
                      {idx > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1/2 start-0 w-1/2 h-[1.5px] -translate-y-1/2 bg-white/25"
                        />
                      )}
                      {idx < count - 1 && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1/2 end-0 w-1/2 h-[1.5px] -translate-y-1/2 bg-white/25"
                        />
                      )}
                    </>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-[1px] bg-white/20"
                    />
                  )}
                  <span
                    className={`relative z-10 rounded-full transition-transform ${
                      isFinalNode
                        ? 'w-2.5 h-2.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] ring-2 ring-white/30'
                        : 'w-1.5 h-1.5 bg-slate-400 ring-2 ring-[#0D0F12]'
                    }`}
                  />
                </div>

                <span
                  className={`text-[10px] sm:text-base font-black tracking-tight tabular-nums leading-none ${
                    isFinalNode ? 'text-white' : 'text-white/85'
                  }`}
                >
                  0{idx + 1}
                </span>
                <span
                  className={`mt-0.5 sm:mt-1 text-[6px] sm:text-[8px] font-bold line-clamp-1 sm:line-clamp-2 leading-tight max-w-full px-0.5 ${
                    isFinalNode ? 'text-slate-200' : 'text-slate-400'
                  } ${
                    /[\u0600-\u06FF]/.test(label) ? 'tracking-normal' : 'uppercase tracking-[0.06em] sm:tracking-[0.12em]'
                  }`}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Bottom DentStory Clinician Seal Footer (~11% height) */}
        <footer className="h-[11%] shrink-0 px-1.5 sm:px-3 pb-1 sm:pb-1.5 pt-0.5 sm:pt-1 flex items-center justify-center gap-1 sm:gap-1.5 border-t border-white/5 text-[6.5px] sm:text-[9px] font-bold text-slate-200 min-w-0">
          <span
            dir={isArabicDoc ? 'rtl' : 'ltr'}
            className={`truncate ${
              isArabicDoc ? 'tracking-normal' : 'uppercase tracking-[0.08em] sm:tracking-[0.18em]'
            }`}
          >
            {isArabicDoc ? doctorDisplayName : doctorDisplayName.toUpperCase()}
          </span>
          <span aria-hidden="true" className="text-white/35 shrink-0">·</span>
          <span className="font-mono tracking-[0.06em] sm:tracking-[0.18em] text-slate-400 shrink-0">
            DENTSTORY.SITE
          </span>
        </footer>
      </article>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // Template 2: clinical-signature (4:5 Split-Tone Monochrome + Blue Artboard)
  // ─────────────────────────────────────────────────────────────
  if (effectiveStyle === 'clinical-signature') {
    const {
      topImg,
      bottomImg,
      isSinglePhoto,
      stepPills,
      frameCaptions = ['', ''],
    } = resolveSignatureArtboard(caseData);
    const backdropImg = topImg || bottomImg;
    const stackedLines = posterCategory.signatureLines;
    const isArabicHeadline = posterCategory.isArabicCategory;
    const maxSigLen = Math.max(...stackedLines.map((l) => l.length));
    const sigTextSizeClass = isArabicHeadline
      ? stackedLines.length === 1
        ? 'text-[16px] sm:text-[30px] leading-[1.18] tracking-normal'
        : 'text-[14px] sm:text-[24px] leading-[1.15] tracking-normal'
      : stackedLines.length === 1 && maxSigLen <= 5
        ? 'text-[22px] sm:text-[40px] uppercase tracking-tighter leading-[0.88]'
        : stackedLines.length === 1 && maxSigLen <= 7
          ? 'text-[19px] sm:text-[32px] uppercase tracking-tighter leading-[0.88]'
          : maxSigLen <= 7
            ? 'text-[17px] sm:text-[30px] uppercase tracking-tighter leading-[0.88]'
            : 'text-[14px] sm:text-[23px] uppercase tracking-tighter leading-[0.9]';
    const rawSubtitle =
      (caseData.title && caseData.title.trim()) || posterCategory.categorySubtitle;
    const formattedSubtitle = toEditorialTitleCase(rawSubtitle);

    const renderWatermark = () => (
      <span
        className="pointer-events-none absolute bottom-1 sm:bottom-2 end-1.5 sm:end-2.5 z-10 text-white/80 text-[9px] sm:text-sm italic drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)] truncate max-w-[78%]"
        style={{ fontFamily: "'Brush Script MT', 'Segoe Script', 'Snell Roundhand', cursive" }}
      >
        {doctorDisplayName}
      </span>
    );

    const renderStagePill = (label) =>
      label ? (
        <span className="pointer-events-none absolute top-1 sm:top-1.5 start-1 sm:start-1.5 z-10 px-1 sm:px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-sm border border-white/25 text-[7px] sm:text-[9px] font-bold text-white/95 max-w-[82%] truncate">
          {label}
        </span>
      ) : null;

    const subtitleBanner = (
      <div className="w-[106%] -ms-2 py-1 sm:py-1.5 px-1.5 sm:px-2.5 rounded-sm bg-white/25 backdrop-blur-md border-y border-white/50 shadow-sm text-center flex flex-col items-center justify-center">
        {!isSinglePhoto && (
          <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1 sm:px-1.5 py-0.5 mb-0.5 rounded-full bg-white/25 border border-white/40 text-[6px] sm:text-[8px] font-extrabold uppercase tracking-[0.08em] sm:tracking-[0.12em] text-white">
            <span>{stepPills[0]}</span>
            <span aria-hidden="true" className="inline-block rtl:rotate-180">→</span>
            <span>{stepPills[1]}</span>
          </span>
        )}
        <h3 className="text-[8.5px] sm:text-[11px] font-bold tracking-wide text-white drop-shadow-sm line-clamp-1 sm:line-clamp-2 leading-snug break-words">
          {formattedSubtitle}
        </h3>
      </div>
    );

    return renderWrapper(
      <article
        className={`relative aspect-[4/5] w-full rounded-xl sm:rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 group-hover:-translate-y-1 border ${
          isDark ? 'border-white/15 hover:border-[#3B82F6]/70' : 'border-slate-300/90 hover:border-[#2563EB]'
        }`}
      >
        {/* Asymmetric 42% / 58% Architectural Split Background + Dot-Matrix Grid */}
        <div className="absolute inset-0 flex">
          {/* Start Column (42%): High-contrast monochrome clinical backdrop */}
          <div className="w-[42%] h-full relative overflow-hidden bg-[#121417]">
            {backdropImg && (
              <SafeImage
                src={backdropImg}
                alt=""
                className="w-full h-full object-cover filter grayscale contrast-125 brightness-[0.5] blur-[1.5px] scale-105"
                fallback={null}
                fallbackClassName="w-full h-full bg-[#121417]"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/25 to-black/55" />
          </div>

          {/* End Column (58%): Vibrant royal clinical blue + dot-matrix architectural texture */}
          <div className="w-[58%] h-full relative overflow-hidden bg-gradient-to-br from-[#4B8FD2] via-[#3476D8] to-[#2563EB]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_25%,rgba(255,255,255,0.18),transparent_60%)]" />
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-65"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(255,255,255,0.22) 1px, transparent 1px)',
                backgroundSize: '12px 12px',
              }}
            />
          </div>
        </div>

        {/* Crisp Vertical Hairline Divider along the 42% Seam */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 start-[42%] w-[1px] bg-white/30 z-10"
        />

        {/* Top Featured Star */}
        {caseData.isFeatured && (
          <span className="pointer-events-none absolute top-1.5 sm:top-2.5 start-1.5 sm:start-2.5 z-30 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-bold bg-[#2563EB] text-white shadow-sm">
            <Star size={9} className="fill-current shrink-0" />
            <span className="hidden sm:inline">{t('cases.featured', 'Featured')}</span>
          </span>
        )}

        {/* Vertical Case Index Rail along Top-Start Edge */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute start-1.5 sm:start-2.5 z-20 select-none ${
            caseData.isFeatured ? 'top-7 sm:top-9' : 'top-2 sm:top-3'
          }`}
        >
          <span
            className="block text-[6px] sm:text-[8px] font-mono font-bold tracking-[0.16em] sm:tracking-[0.22em] text-white/60 whitespace-nowrap"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            DENTSTORY // CASE
          </span>
        </div>

        {/* Overlapping Bold Stacked Specialty Typography (Start Side, z-20) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 start-0 w-[62%] z-20 flex flex-col justify-center ps-2 sm:ps-4 select-none"
        >
          {stackedLines.map((line, idx) => (
            <span
              key={idx}
              className={`block font-black text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)] truncate ${sigTextSizeClass}`}
            >
              {line}
            </span>
          ))}
        </div>

        {/* End Side Clinical Frame(s) + Frosted Subtitle Strip */}
        <div className="relative z-10 h-full w-[58%] ms-auto flex flex-col justify-center items-center py-2 sm:py-4 pe-1.5 sm:pe-4 gap-1 sm:gap-2">
          {isSinglePhoto ? (
            <>
              {/* Single Unique Photo: Larger 4:3 Editorial Clinical Frame */}
              <div className="w-full aspect-[4/3] max-h-[58%] relative rounded-md overflow-hidden border-2 border-white shadow-xl bg-slate-900">
                <SafeImage
                  src={topImg}
                  alt={caseData.title}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                  fallback={<Briefcase size={24} className="text-white/25" />}
                  fallbackClassName="w-full h-full flex items-center justify-center bg-slate-900"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/35 via-black/10 to-transparent" />
                {renderStagePill(frameCaptions[0])}
                {renderWatermark()}
              </div>
              {subtitleBanner}
            </>
          ) : (
            <>
              {/* Top Square Frame (Before / Image 1) */}
              <div className="w-full aspect-square max-h-[38%] relative rounded-md overflow-hidden border-2 border-white shadow-xl bg-slate-900">
                <SafeImage
                  src={topImg}
                  alt={`${caseData.title} — ${stepPills[0]}`}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                  fallback={<Briefcase size={24} className="text-white/25" />}
                  fallbackClassName="w-full h-full flex items-center justify-center bg-slate-900"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/35 via-black/10 to-transparent" />
                {renderStagePill(frameCaptions[0])}
                {renderWatermark()}
              </div>

              {/* Center Frosted Procedure Subtitle Banner */}
              {subtitleBanner}

              {/* Bottom Square Frame (After / Image 2) */}
              <div className="w-full aspect-square max-h-[38%] relative rounded-md overflow-hidden border-2 border-white shadow-xl bg-slate-900">
                <SafeImage
                  src={bottomImg}
                  alt={`${caseData.title} — ${stepPills[1]}`}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                  fallback={<Briefcase size={24} className="text-white/25" />}
                  fallbackClassName="w-full h-full flex items-center justify-center bg-slate-900"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/35 via-black/10 to-transparent" />
                {renderStagePill(frameCaptions[1])}
                {renderWatermark()}
              </div>
            </>
          )}
        </div>
      </article>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // Template 3: radiograph-split (4:5 Radiograph + Hollow Vertical Initials)
  // ─────────────────────────────────────────────────────────────
  if (effectiveStyle === 'radiograph-split') {
    const frames = resolveArtboardFrames(caseData, 'radiograph-split');
    const labels = resolveArtboardStepLabels(caseData, 'radiograph-split');
    const { verticalLetters, isArabicVertical } = posterCategory;
    const verticalLetterSizeClass =
      verticalLetters.length >= 5
        ? 'text-lg sm:text-3xl'
        : verticalLetters.length === 4
          ? 'text-xl sm:text-4xl'
          : 'text-2xl sm:text-5xl';
    const backdropImg = frames.find(Boolean) || caseData.coverImage || caseData.selectedImages?.[0];

    return renderWrapper(
      <article
        className={`relative aspect-[4/5] w-full bg-[#111214] text-white rounded-xl sm:rounded-2xl overflow-hidden flex shadow-lg hover:shadow-2xl transition-all duration-300 group-hover:-translate-y-1 border ${
          isDark ? 'border-[#27272A] hover:border-[#EA580C]/70' : 'border-zinc-300/90 hover:border-[#EA580C]'
        }`}
      >
        {/* Full-Bleed Dark Monochrome Dental Radiograph Backdrop */}
        {backdropImg && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <SafeImage
              src={backdropImg}
              alt=""
              className="w-full h-full object-cover filter grayscale contrast-125 brightness-[0.35] scale-105"
              fallback={null}
              fallbackClassName="w-full h-full bg-[#111214]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#111214]/90 via-[#111214]/65 to-[#111214]/85" />
          </div>
        )}

        {/* Top Featured Star */}
        {caseData.isFeatured && (
          <span className="pointer-events-none absolute top-1.5 sm:top-2.5 start-1.5 sm:start-2.5 z-20 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-bold bg-[#EA580C] text-white shadow-sm">
            <Star size={9} className="fill-current shrink-0" />
            <span className="hidden sm:inline">{t('cases.featured', 'Featured')}</span>
          </span>
        )}

        {/* Calibrated Diagnostic Millimeter Ruler Spine at 38% Boundary */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-5 start-[38%] -translate-x-1/2 rtl:translate-x-1/2 z-15 flex flex-col justify-between items-center w-3 select-none"
        >
          <span className="absolute inset-y-0 start-1/2 -translate-x-1/2 w-[1px] bg-white/15" />
          {[...Array(19)].map((_, tickIdx) => (
            <span
              key={tickIdx}
              className={`relative z-10 rounded-full ${
                tickIdx % 5 === 0
                  ? 'w-2.5 h-[1.5px] bg-[#EA580C]/85'
                  : 'w-1.5 h-[1px] bg-white/30'
              }`}
            />
          ))}
        </div>

        {/* Start Column (~38% width): Top Status Telemetry + Outlined Letters + Dossier Plate */}
        <div className="relative z-10 w-[38%] h-full flex flex-col items-center justify-between py-2 sm:py-4 px-1.5 sm:px-2.5">
          {/* Top Status Telemetry */}
          <div className={`w-full flex justify-start ${caseData.isFeatured ? 'mt-4 sm:mt-5' : ''}`}>
            <span className="inline-flex items-center gap-1 px-1 sm:px-1.5 py-0.5 rounded bg-black/55 backdrop-blur-sm border border-white/15 text-[6px] sm:text-[8px] font-mono font-bold tracking-[0.04em] sm:tracking-[0.06em] text-white/90 max-w-full truncate">
              <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-[#EA580C] shrink-0" />
              <span className="truncate">{t('public.verifiedCaseTag', 'Verified Case')}</span>
            </span>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center gap-0.5 sm:gap-1 select-none w-full">
            {isArabicVertical ? (
              <span
                dir="rtl"
                className="text-center font-black text-xs sm:text-xl leading-snug text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)] break-words max-w-full px-1"
              >
                {verticalLetters[0]}
              </span>
            ) : (
              verticalLetters.map((letter, idx) => (
                <span
                  key={idx}
                  className={`${verticalLetterSizeClass} font-black uppercase leading-none tracking-tight`}
                  style={{
                    WebkitTextStroke: '1.2px #FFFFFF',
                    color: 'transparent',
                  }}
                >
                  {letter}
                </span>
              ))
            )}
          </div>

          {/* DentStory Dossier Signature Plate */}
          <div className="w-full flex justify-start">
            <div className="max-w-full px-1 sm:px-2 py-0.5 sm:py-1 rounded-e-md bg-[#09090B]/80 backdrop-blur-md border border-white/15 border-s-2 border-s-[#EA580C] shadow-md">
              <p className="text-[6.5px] sm:text-[9px] font-bold uppercase tracking-wider text-white truncate leading-tight">
                {isArabic ? doctorDisplayName : doctorDisplayName.toUpperCase()}
              </p>
              <p className="text-[5px] sm:text-[7px] font-mono font-semibold tracking-[0.14em] sm:tracking-[0.2em] text-white/60 leading-tight mt-0.5">
                DENTSTORY
              </p>
            </div>
          </div>
        </div>

        {/* End Column (~62% width): 3 Stacked Square Frames + Burnt-Orange HUD Crosshairs */}
        <div className="relative z-10 w-[62%] h-full flex flex-col justify-center gap-1 sm:gap-2.5 py-2 sm:py-3.5 pe-1.5 sm:pe-4 ps-1 sm:ps-1.5">
          {(() => {
            const finalIdx = frames.some(Boolean)
              ? frames.reduce((last, img, i) => (img ? i : last), 0)
              : 2;
            return frames.map((imgUrl, idx) => {
              const isFinalHud = idx === finalIdx;
              return (
                <div key={idx} className="flex items-stretch justify-end gap-1 sm:gap-1.5 flex-1 min-h-0">
                  {/* Rotated Vertical White Stage Label */}
                  <div className="flex items-center justify-center shrink-0 w-3 sm:w-4">
                    <span
                      className="text-[6.5px] sm:text-[9px] font-semibold tracking-wider text-white/90 whitespace-nowrap"
                      style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                    >
                      {labels[idx]}
                    </span>
                  </div>

                  {/* Square Clinical / Radiograph Photo Frame */}
                  <div
                    className={`aspect-square h-full max-w-[78%] relative rounded-md overflow-hidden border bg-[#18181B] shadow-md ${
                      isFinalHud ? 'border-[#EA580C]/65' : 'border-white/25'
                    }`}
                  >
                    {imgUrl ? (
                      <SafeImage
                        src={imgUrl}
                        alt={`${caseData.title} — ${labels[idx]}`}
                        className="w-full h-full object-cover filter grayscale contrast-125 group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                        fallback={<Briefcase size={20} className="text-white/20" />}
                        fallbackClassName="w-full h-full flex items-center justify-center bg-[#18181B]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#18181B]">
                        <span className="text-[9px] font-mono text-white/25">DX</span>
                      </div>
                    )}

                    {/* Burnt-Orange (#EA580C) Corner Crosshair Brackets on Final Frame */}
                    {isFinalHud && (
                      <div aria-hidden="true" className="pointer-events-none absolute inset-1.5 z-10">
                        <span className="absolute top-0 start-0 w-2.5 h-2.5 border-t-[1.5px] border-s-[1.5px] border-[#EA580C]" />
                        <span className="absolute top-0 end-0 w-2.5 h-2.5 border-t-[1.5px] border-e-[1.5px] border-[#EA580C]" />
                        <span className="absolute bottom-0 start-0 w-2.5 h-2.5 border-b-[1.5px] border-s-[1.5px] border-[#EA580C]" />
                        <span className="absolute bottom-0 end-0 w-2.5 h-2.5 border-b-[1.5px] border-e-[1.5px] border-[#EA580C]" />
                      </div>
                    )}
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </article>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // Template 4: classic (Standard Clinical Card — Preserved)
  // ─────────────────────────────────────────────────────────────
  const hasBeforeAfter =
    Boolean(caseData.beforeImage) &&
    Boolean(caseData.afterImage) &&
    caseData.beforeImage !== caseData.afterImage;

  const totalImages = Array.isArray(caseData.selectedImages)
    ? caseData.selectedImages.length
    : caseData.coverImage
      ? 1
      : 0;

  const formattedDate = caseData.publishedAt
    ? new Date(caseData.publishedAt).toLocaleDateString(isArabic ? 'ar-EG' : undefined, {
        month: 'short',
        year: 'numeric',
      })
    : null;

  return renderWrapper(
    <div className={`flex flex-col h-full ${theme.cardBg} rounded-xl sm:rounded-2xl overflow-hidden ${theme.cardHover} shadow-sm hover:shadow-xl group-hover:-translate-y-1 transition-all duration-300`}>
      <div className={`aspect-[4/3] relative overflow-hidden ${theme.mediaBg} shrink-0`}>
        {hasBeforeAfter ? (
          <div className="grid grid-cols-2 w-full h-full relative">
            <div className="relative w-full h-full overflow-hidden">
              <SafeImage
                src={caseData.beforeImage}
                alt={`${caseData.title} — ${t('public.beforeBadge', 'Before')}`}
                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                fallback={<Briefcase size={28} className="text-base-content/15" />}
                fallbackClassName="w-full h-full flex items-center justify-center bg-base-100"
              />
            </div>
            <div className="relative w-full h-full overflow-hidden">
              <SafeImage
                src={caseData.afterImage}
                alt={`${caseData.title} — ${t('public.afterBadge', 'After')}`}
                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                fallback={<Briefcase size={28} className="text-base-content/15" />}
                fallbackClassName="w-full h-full flex items-center justify-center bg-base-100"
              />
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-white/85 dark:bg-base-100/90 shadow-[0_0_8px_rgba(0,0,0,0.4)]" />
            <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-base-200/95 text-primary border border-neutral-light shadow-md backdrop-blur-sm flex items-center justify-center">
              <ArrowLeftRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </div>

            <span className={`pointer-events-none absolute bottom-1.5 sm:bottom-2 start-1.5 sm:start-2 px-1.5 py-0.5 sm:px-2 rounded-md text-[10px] sm:text-xs font-bold ${!isArabic ? 'uppercase tracking-wider' : ''} bg-black/65 text-white border border-white/15 backdrop-blur-md shadow-sm max-w-[44%] truncate`}>
              {getPhotoCaption(caseData, caseData.beforeImage, 0) || t('public.beforeBadge', 'Before')}
            </span>
            <span className={`pointer-events-none absolute bottom-1.5 sm:bottom-2 end-1.5 sm:end-2 px-1.5 py-0.5 sm:px-2 rounded-md text-[10px] sm:text-xs font-bold ${!isArabic ? 'uppercase tracking-wider' : ''} bg-primary text-primary-content shadow-sm max-w-[44%] truncate`}>
              {getPhotoCaption(caseData, caseData.afterImage, 1) || t('public.afterBadge', 'After')}
            </span>
          </div>
        ) : (
          <>
            <SafeImage
              src={caseData.coverImage || caseData.selectedImages?.[0]}
              alt={caseData.title}
              className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
              fallback={<Briefcase size={36} className="text-base-content/15" />}
              fallbackClassName="w-full h-full flex items-center justify-center bg-base-100"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            {(() => {
              const singleCaption = getPhotoCaption(
                caseData,
                caseData.coverImage || caseData.selectedImages?.[0],
                0,
              );
              return singleCaption ? (
                <span className="pointer-events-none absolute bottom-1.5 sm:bottom-2 start-1.5 sm:start-2 px-2 py-0.5 rounded-md text-[9px] sm:text-[11px] font-bold bg-black/65 text-white border border-white/15 backdrop-blur-md shadow-sm max-w-[82%] truncate">
                  {singleCaption}
                </span>
              ) : null;
            })()}
            {totalImages > 1 && (
              <span className="pointer-events-none absolute top-1.5 sm:top-2.5 end-1.5 sm:end-2.5 inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2 rounded-full text-[10px] sm:text-xs font-bold tabular-nums bg-black/60 text-white border border-white/15 backdrop-blur-md shadow-sm">
                <Images size={10} className="shrink-0" />
                <span>{totalImages}</span>
              </span>
            )}
          </>
        )}

        <div className="pointer-events-none absolute top-1.5 sm:top-2.5 start-1.5 sm:start-2.5 flex items-center gap-1 max-w-[70%] sm:max-w-[80%]">
          {caseData.isFeatured && (
            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold ${theme.featuredBadge} shadow-sm backdrop-blur-md shrink-0`}>
              <Star size={10} className="fill-current shrink-0 sm:w-3 sm:h-3" />
              <span className="hidden sm:inline truncate">{t('cases.featured', 'Featured')}</span>
            </span>
          )}
          <span className={`inline-flex items-center gap-1 sm:gap-1.5 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold ${!isArabic ? 'uppercase tracking-wide' : ''} bg-base-200/90 text-base-content border border-neutral-light backdrop-blur-md shadow-sm truncate`}>
            <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
            <span className="truncate">{translatedPrimaryTreatment}</span>
            {extraTreatmentCount > 0 && (
              <span className="text-primary shrink-0 tabular-nums text-[9px] sm:text-[10px]">+{extraTreatmentCount}</span>
            )}
          </span>
        </div>
      </div>

      <div className="p-2.5 sm:p-4 flex flex-col flex-1">
        <div className="mb-2 sm:mb-3">
          <h3 className={`font-semibold sm:font-bold text-xs sm:text-base ${theme.textPrimary} ${theme.cardLinkHover} transition-colors line-clamp-2 break-words leading-snug`}>
            {caseData.title}
          </h3>

          {caseData.description && (
            <div className="hidden sm:block">
              <p className={`mt-1.5 text-sm ${theme.textMuted} line-clamp-2 leading-relaxed`}>
                {caseData.description}
              </p>
            </div>
          )}
        </div>

        <div className={`mt-auto pt-2 sm:pt-3 border-t ${theme.hairlineBorder} flex items-center justify-between gap-1.5 sm:gap-2`}>
          <div className="min-w-0">
            {hasBeforeAfter ? (
              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2 rounded-md text-[10px] sm:text-xs font-bold ${theme.accentBadge} truncate max-w-full`}>
                <ArrowLeftRight size={10} className="shrink-0 sm:w-3 sm:h-3" />
                <span className="truncate">{t('public.beforeAfter')}</span>
              </span>
            ) : totalImages > 1 ? (
              <span className={`inline-flex items-center gap-1 text-[10px] sm:text-xs font-semibold ${theme.textMuted} truncate max-w-full`}>
                <Images size={11} className="shrink-0" />
                <span className="truncate">
                  {t('public.photosCount', { count: totalImages, defaultValue: `${totalImages} Photos` })}
                </span>
              </span>
            ) : formattedDate ? (
              <span className={`text-[10px] sm:text-xs font-medium ${theme.textMuted} truncate block`}>
                {formattedDate}
              </span>
            ) : (
              <span className={`text-[10px] sm:text-xs font-medium ${theme.textMuted} truncate block`}>
                {t('public.clinicalCaseFallback', 'Clinical Case')}
              </span>
            )}
          </div>

          <span className={`inline-flex items-center gap-0.5 sm:gap-1 text-[10px] sm:text-xs font-bold ${theme.textSecondary} ${theme.cardLinkHover} transition-colors shrink-0`}>
            <span className="hidden sm:inline">{t('public.viewCase')}</span>
            <span className="sm:hidden">{t('public.viewShort', 'View')}</span>
            <ArrowRight size={12} className="group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 rtl:rotate-180 transition-transform shrink-0" />
          </span>
        </div>
      </div>
    </div>
  );
}
