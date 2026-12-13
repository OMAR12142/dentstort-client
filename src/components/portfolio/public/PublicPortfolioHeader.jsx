import React from 'react';
import { User, Award, Briefcase, MapPin, Download, Phone, Mail, BookOpen, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SafeImage from '../SafeImage';
import BrandedPortfolioCover from './BrandedPortfolioCover';
import WhatsAppIcon from '../../WhatsAppIcon';
import { formatDoctorDisplayName, buildPortfolioContactLinks } from '../../../utils/portfolioFormatters';
import { getPortfolioTheme } from '../../../utils/portfolioTheme';
import { useThemeStore } from '../../../store/themeStore';
import api from '../../../api/axios';

/**
 * PublicPortfolioHeader — Renders the clinician header across the 4 showcaseStyle layouts
 * using unified tokens from `getPortfolioTheme`.
 * Preserves 100% of visibility flags and iOS WebKit-safe Download CV behavior.
 */
export default function PublicPortfolioHeader({
  dentist,
  slug,
  coverPhoto,
  coverTheme,
  clinicName,
  yearsOfExperience,
  totalCases = 0,
  cvUrl,
  cvFileName,
  visibility,
  onPhotoClick,
  showcaseStyle = 'classic',
  contactInfo = null,
  hideBranding = false,
  theme: passedTheme = null,
  allowFlipbook = false,
  onOpenFlipbook = null,
  isOpeningFlipbook = false,
}) {
  const { t, i18n } = useTranslation('portfolio');
  const isArabic = i18n.language?.startsWith('ar');
  const isDark = useThemeStore((s) => s.isDark);
  const theme = passedTheme || getPortfolioTheme(showcaseStyle, isDark);
  const displayName = formatDoctorDisplayName(dentist?.name, isArabic);

  const rawApiUrl =
    import.meta.env?.VITE_API_URL ||
    import.meta.env?.VITE_API_BASE_URL ||
    api?.defaults?.baseURL ||
    '';

  const apiOrigin = (() => {
    let origin = '';
    if (rawApiUrl && rawApiUrl !== 'undefined' && rawApiUrl !== '/') {
      origin = rawApiUrl.replace(/\/api\/?$/, '').replace(/\/+$/, '');
    }
    if (origin) return origin;
    if (
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ) {
      return 'http://localhost:5001';
    }
    return 'https://dentstory-api.vercel.app';
  })();

  const portfolioSlug = slug || dentist?.slug || '';
  const cvPdfUrl = portfolioSlug
    ? `${apiOrigin}/api/portfolio/public/${encodeURIComponent(portfolioSlug)}/cv.pdf`
    : cvUrl;

  const isIOS =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  const safePdfFileName = cvFileName || `${displayName.replace(/\s+/g, '_')}_CV.pdf`;
  const finalPdfFileName = /\.pdf$/i.test(safePdfFileName) ? safePdfFileName : `${safePdfFileName}.pdf`;
  const finalHref = isIOS ? cvPdfUrl : `${cvPdfUrl}?download=1`;

  const hasVisibleCv = Boolean(cvUrl) && visibility?.cv !== false;
  const hasFlipbookAction = Boolean(allowFlipbook && onOpenFlipbook && totalCases > 0);
  const hasExpPill = yearsOfExperience > 0 && visibility?.yearsOfExperience !== false;
  const hasCasesPill = totalCases > 0 && visibility?.casesCount !== false;
  const hasClinicName = Boolean(clinicName) && visibility?.clinicInfo !== false;

  const renderFlipbookButton = (buttonClassName, iconClassName = '') => {
    if (!hasFlipbookAction) return null;
    return (
      <button
        type="button"
        onClick={onOpenFlipbook}
        disabled={isOpeningFlipbook}
        className={buttonClassName}
        title={t('public.viewAsFlipbook', 'View as Flipbook')}
        aria-label={t('public.viewAsFlipbook', 'View as Flipbook')}
      >
        {isOpeningFlipbook ? (
          <Loader2 size={15} className="animate-spin shrink-0" />
        ) : (
          <BookOpen size={15} className={`${iconClassName} shrink-0`} />
        )}
        <span>{t('public.viewAsFlipbook', 'View as Flipbook')}</span>
      </button>
    );
  };

  const renderCvAnchor = (buttonClassName, badgeClassName, iconClassName = '') => {
    if (!hasVisibleCv) return null;
    return (
      <a
        href={finalHref}
        target="_blank"
        rel="noopener noreferrer"
        {...(!isIOS ? { download: finalPdfFileName } : {})}
        className={buttonClassName}
        title={t('public.downloadCv', 'Download CV')}
        aria-label={t('public.downloadCv', 'Download CV')}
      >
        <Download
          size={15}
          className={`${iconClassName} shrink-0 transition-transform group-hover:scale-110 group-hover:translate-y-0.5`}
        />
        <span>{t('public.downloadCv', 'Download CV')}</span>
        <span className={badgeClassName}>PDF</span>
      </a>
    );
  };

  // ─────────────────────────────────────────────────────────────────
  // 1. Surgical Filmstrip Hero (Cinema Editorial — Light & Dark Parity)
  // ─────────────────────────────────────────────────────────────────
  if (showcaseStyle === 'surgical-filmstrip') {
    return (
      <header className={`${theme.heroBg} relative overflow-hidden`}>
        <div className="pointer-events-none absolute inset-0 opacity-20">
          <BrandedPortfolioCover
            coverPhoto={coverPhoto}
            coverTheme={coverTheme}
            alt=""
            className="w-full h-full object-cover"
            patternId="filmstrip-hero-cover"
            hideBranding={hideBranding}
          />
        </div>
        <div className={`pointer-events-none absolute inset-0 ${theme.heroGradient}`} />

        {/* Top 35mm Sprocket Trim */}
        <div className={`relative z-10 border-b ${theme.sprocketBarBg}`}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-hidden">
              {[...Array(10)].map((_, i) => (
                <span
                  key={i}
                  className={`w-2 h-2.5 rounded-[2px] ${theme.sprocketHoleBg} shrink-0`}
                />
              ))}
            </div>
            <span className={`text-[10px] font-mono ${!isArabic ? 'tracking-widest uppercase' : ''} ${theme.textMuted} shrink-0`}>
              {t('public.surgicalArchiveTag', '35mm Surgical Archive')}
            </span>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-10 relative z-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 text-center sm:text-start min-w-0">
              <div
                onClick={onPhotoClick}
                className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden ${theme.avatarRing} shadow-2xl shrink-0 cursor-pointer transition-transform hover:scale-105 duration-300`}
              >
                <SafeImage
                  src={dentist?.profilePhoto?.url}
                  alt={displayName}
                  className="w-full h-full object-cover"
                  fallback={<User size={38} className={theme.textMuted} />}
                  fallbackClassName={`w-full h-full flex items-center justify-center ${theme.elevatedBg}`}
                />
              </div>

              <div className="space-y-2 min-w-0">
                <h1 className={`text-2xl sm:text-3xl font-black tracking-tight ${theme.textPrimary} ${!isArabic ? 'uppercase' : ''} break-words [overflow-wrap:anywhere] leading-tight`}>
                  {displayName}
                </h1>

                {hasClinicName && (
                  <p className={`inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs sm:text-sm font-semibold ${theme.textSecondary} max-w-full`}>
                    <MapPin size={14} className={`${theme.textMuted} shrink-0`} />
                    <span className="break-words [overflow-wrap:anywhere]">{clinicName}</span>
                  </p>
                )}

                {(hasExpPill || hasCasesPill) && (
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                    {hasExpPill && (
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold tabular-nums ${!isArabic ? 'uppercase' : ''} ${theme.accentBadge}`}>
                        <Award size={12} className="shrink-0" />
                        {t('public.yearsExpPlus', { count: yearsOfExperience })}
                      </span>
                    )}
                    {hasCasesPill && (
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold tabular-nums ${!isArabic ? 'uppercase' : ''} ${theme.accentBadge}`}>
                        <Briefcase size={12} className="shrink-0" />
                        {totalCases === 1
                          ? t('public.documentedCase')
                          : t('public.documentedCases', { count: totalCases })}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {(hasVisibleCv || hasFlipbookAction) && (
              <div className="flex flex-wrap items-center justify-center md:justify-end gap-2.5 shrink-0">
                {renderFlipbookButton(
                  `inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold ${theme.primaryBtn} shadow-lg transition-all cursor-pointer disabled:opacity-60`
                )}
                {renderCvAnchor(
                  `inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold ${theme.secondaryBtn} shadow-lg transition-all cursor-pointer group`,
                  `px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-mono font-extrabold uppercase ${theme.accentBadge}`
                )}
              </div>
            )}
          </div>
        </div>
      </header>
    );
  }

  // ─────────────────────────────────────────────────────────────────
  // 2. Radiograph Split Sidebar Card (Carbon Black + Deep Burnt Orange)
  // ─────────────────────────────────────────────────────────────────
  if (showcaseStyle === 'radiograph-split') {
    return (
      <section className={`${theme.cardBg} rounded-2xl overflow-hidden shadow-sm`}>
        <div className={`px-4 py-2 ${theme.diagnosticBarBg} flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#EA580C] shrink-0" />
            <span className={`text-[10px] font-mono font-bold ${!isArabic ? 'uppercase tracking-widest' : ''} text-[#FB923C]`}>
              DX // {t('public.clinicianDossierTag', 'Clinician Dossier')}
            </span>
          </div>
          <span className="text-[10px] font-mono text-[#A1A1AA]">{t('public.profileTag', 'Profile')}</span>
        </div>

        <div className="p-5 flex flex-col items-center text-center space-y-4">
          <div
            onClick={onPhotoClick}
            className={`w-24 h-24 rounded-2xl overflow-hidden ${theme.avatarRing} shadow-lg cursor-pointer transition-transform hover:scale-105 duration-300`}
          >
            <SafeImage
              src={dentist?.profilePhoto?.url}
              alt={displayName}
              className="w-full h-full object-cover"
              fallback={<User size={36} className={theme.accentText} />}
              fallbackClassName={`w-full h-full flex items-center justify-center ${theme.mediaBg}`}
            />
          </div>

          <div className="space-y-1.5 w-full min-w-0">
            <h1 className={`text-xl font-black ${theme.textPrimary} tracking-tight break-words [overflow-wrap:anywhere] leading-tight`}>
              {displayName}
            </h1>
            {hasClinicName && (
              <p className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold ${theme.textSecondary} max-w-full`}>
                <MapPin size={13} className={`${theme.accentText} shrink-0`} />
                <span className="break-words [overflow-wrap:anywhere]">{clinicName}</span>
              </p>
            )}
          </div>

          {(hasExpPill || hasCasesPill) && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
              {hasExpPill && (
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums ${theme.accentBadge}`}>
                  <Award size={12} className="shrink-0" />
                  {t('public.yearsExpPlus', { count: yearsOfExperience })}
                </span>
              )}
              {hasCasesPill && (
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums ${theme.accentBadge}`}>
                  <Briefcase size={12} className="shrink-0" />
                  {totalCases === 1
                    ? t('public.documentedCase')
                    : t('public.documentedCases', { count: totalCases })}
                </span>
              )}
            </div>
          )}

          {(hasVisibleCv || hasFlipbookAction) && (
            <div className="w-full pt-1 space-y-2">
              {renderFlipbookButton(
                `w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold ${theme.primaryBtn} shadow-sm transition-all cursor-pointer disabled:opacity-60`
              )}
              {renderCvAnchor(
                `w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold ${theme.secondaryBtn} shadow-sm transition-all cursor-pointer group`,
                `px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${theme.accentBadge}`,
                theme.accentText
              )}
            </div>
          )}
        </div>
      </section>
    );
  }

  // ─────────────────────────────────────────────────────────────────
  // 3. Clinical Signature Hero (Centered Editorial + Royal Clinical Blue)
  // ─────────────────────────────────────────────────────────────────
  if (showcaseStyle === 'clinical-signature') {
    const contactLinks = buildPortfolioContactLinks({
      contactEmail: contactInfo?.contactEmail,
      contactPhone: contactInfo?.contactPhone,
      whatsappPhone: contactInfo?.whatsappPhone,
      clinicName,
      clinicAddress: contactInfo?.clinicAddress,
      dentistName: dentist?.name,
      visibility,
      isArabic,
    });

    const hasQuickActions =
      hasFlipbookAction || hasVisibleCv || contactLinks.hasWa || contactLinks.hasPhone || contactLinks.hasEmail;

    return (
      <header className={`${theme.heroBg} relative overflow-hidden`}>
        <div className="pointer-events-none absolute inset-0 opacity-15">
          <BrandedPortfolioCover
            coverPhoto={coverPhoto}
            coverTheme={coverTheme}
            alt=""
            className="w-full h-full object-cover"
            patternId="signature-hero-cover"
            hideBranding={hideBranding}
          />
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-11 relative z-10 flex flex-col items-center text-center space-y-4">
          <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-bold ${!isArabic ? 'uppercase tracking-[0.2em]' : ''} ${theme.accentBadge}`}>
            {t('editor.styleSignature', 'Editorial Signature')}
          </span>

          <div
            onClick={onPhotoClick}
            className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden ${theme.avatarRing} shadow-xl cursor-pointer transition-transform hover:scale-105 duration-300`}
          >
            <SafeImage
              src={dentist?.profilePhoto?.url}
              alt={displayName}
              className="w-full h-full object-cover"
              fallback={<User size={40} className={theme.accentText} />}
              fallbackClassName={`w-full h-full flex items-center justify-center ${theme.elevatedBg}`}
            />
          </div>

          <div className="space-y-1.5 max-w-2xl">
            <h1 className={`text-2xl sm:text-4xl font-black ${theme.textPrimary} tracking-tight break-words [overflow-wrap:anywhere] leading-tight`}>
              {displayName}
            </h1>
            {displayName && (
              <p className={`font-serif italic text-sm sm:text-base ${theme.accentText} select-none`}>
                {displayName}
              </p>
            )}
            {hasClinicName && (
              <p className={`inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold ${theme.textSecondary}`}>
                <MapPin size={14} className={`${theme.accentText} shrink-0`} />
                <span className="break-words [overflow-wrap:anywhere]">{clinicName}</span>
              </p>
            )}
          </div>

          {(hasExpPill || hasCasesPill) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hasExpPill && (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${theme.accentBadge}`}>
                  <Award size={13} className="shrink-0" />
                  {t('public.yearsExpPlus', { count: yearsOfExperience })}
                </span>
              )}
              {hasCasesPill && (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${theme.accentBadge}`}>
                  <Briefcase size={13} className="shrink-0" />
                  {totalCases === 1
                    ? t('public.documentedCase')
                    : t('public.documentedCases', { count: totalCases })}
                </span>
              )}
            </div>
          )}

          {hasQuickActions && (
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 pt-2 w-full">
              {renderFlipbookButton(
                `inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold ${theme.primaryBtn} shadow-sm transition-all cursor-pointer disabled:opacity-60`
              )}
              {renderCvAnchor(
                `inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold ${theme.secondaryBtn} shadow-sm transition-all cursor-pointer group`,
                `px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${theme.accentBadge}`,
                theme.accentText
              )}

              {contactLinks.hasWa && (
                <a
                  href={contactLinks.waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold ${theme.whatsappBtn} transition-all`}
                >
                  <WhatsAppIcon size={16} className={`${theme.whatsappIconClass} shrink-0`} />
                  <span>{t('public.whatsappContact')}</span>
                </a>
              )}

              {contactLinks.hasPhone && (
                <a
                  href={contactLinks.phoneHref}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold ${theme.secondaryBtn} shadow-sm transition-all`}
                >
                  <Phone size={14} className={`${theme.contactIconColor} shrink-0`} />
                  <span>{t('public.callClinic')}</span>
                </a>
              )}

              {contactLinks.hasEmail && (
                <a
                  href={contactLinks.emailHref}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold ${theme.secondaryBtn} shadow-sm transition-all`}
                >
                  <Mail size={14} className={`${theme.contactIconColor} shrink-0`} />
                  <span>{t('public.sendEmail')}</span>
                </a>
              )}
            </div>
          )}
        </div>
      </header>
    );
  }

  // ─────────────────────────────────────────────────────────────────
  // 4. Clinical Classic Hero (Default)
  // ─────────────────────────────────────────────────────────────────
  return (
    <div className={`${theme.heroBg} pb-4 shadow-sm relative overflow-hidden transition-colors duration-300`}>
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-3 sm:pt-4">
        <BrandedPortfolioCover
          coverPhoto={coverPhoto}
          coverTheme={coverTheme}
          alt={`${displayName} cover`}
          className="w-full h-36 sm:h-44 md:h-48 rounded-2xl"
          patternId="public-portfolio-cover-grid"
          hideBranding={hideBranding}
          interactive
        />
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 -mt-10 sm:-mt-12 px-2 sm:px-4 relative z-10">
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-3 sm:gap-4 text-center sm:text-start min-w-0 w-full md:w-auto">
            <div
              onClick={onPhotoClick}
              className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden ${theme.avatarRing} shadow-lg shrink-0 transition-transform hover:scale-105 duration-300 cursor-pointer`}
            >
              <SafeImage
                src={dentist?.profilePhoto?.url}
                alt={displayName}
                className="w-full h-full object-cover"
                fallback={<User size={34} className="text-primary/40" />}
                fallbackClassName="w-full h-full flex items-center justify-center bg-primary/10"
              />
            </div>

            <div className="pb-0.5 space-y-1.5 min-w-0 w-full sm:w-auto">
              <div className="space-y-0.5">
                <h1 className="text-xl sm:text-2xl font-bold text-base-content tracking-tight break-words [overflow-wrap:anywhere] leading-tight">
                  {displayName}
                </h1>
                {hasClinicName && (
                  <p className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs sm:text-sm font-semibold text-base-content/70 max-w-full">
                    <MapPin size={13} className="text-primary shrink-0" />
                    <span className="break-words [overflow-wrap:anywhere]">{clinicName}</span>
                  </p>
                )}
              </div>

              {(hasExpPill || hasCasesPill) && (
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                  {hasExpPill && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-success/10 text-success border border-success/25 dark:bg-success/20">
                      <Award size={12} className="shrink-0" />
                      {t('public.yearsExpPlus', { count: yearsOfExperience })}
                    </span>
                  )}
                  {hasCasesPill && (
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${theme.accentBadge}`}>
                      <Briefcase size={12} className="shrink-0" />
                      {totalCases === 1
                        ? t('public.documentedCase')
                        : t('public.documentedCases', { count: totalCases })}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {(hasVisibleCv || hasFlipbookAction) && (
            <div className="flex flex-wrap items-center justify-center md:justify-end gap-2 pb-0.5 shrink-0 w-full md:w-auto">
              {renderFlipbookButton(
                `inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold ${theme.primaryBtn} shadow-sm transition-all cursor-pointer disabled:opacity-60`
              )}
              {renderCvAnchor(
                `inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold ${theme.secondaryBtn} shadow-sm backdrop-blur-md transition-all cursor-pointer group`,
                `px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider ${theme.accentBadge}`,
                'text-primary'
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
