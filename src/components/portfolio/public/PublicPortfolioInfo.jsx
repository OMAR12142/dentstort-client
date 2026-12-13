import React from 'react';
import { Mail, Phone, MapPin, MessageCircle, ArrowUp, ArrowDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import WhatsAppIcon from '../../WhatsAppIcon';
import { buildPortfolioContactLinks } from '../../../utils/portfolioFormatters';
import { getPortfolioTheme } from '../../../utils/portfolioTheme';
import { useThemeStore } from '../../../store/themeStore';

/**
 * PublicPortfolioInfo — Renders biography, core expertise, and Contact card (`#contact`)
 * with unified theme tokens from `getPortfolioTheme`.
 */
export default function PublicPortfolioInfo({
  bio,
  services,
  contactEmail,
  contactPhone,
  whatsappPhone,
  clinicName,
  clinicAddress,
  dentistName,
  visibility,
  isExpanded,
  onToggleExpand,
  showcaseStyle = 'classic',
  section = 'all',
  theme: passedTheme = null,
}) {
  const { t, i18n } = useTranslation('portfolio');
  const isArabic = i18n.language?.startsWith('ar');
  const isDark = useThemeStore((s) => s.isDark);
  const theme = passedTheme || getPortfolioTheme(showcaseStyle, isDark);

  const hasVisibleBio = Boolean(bio) && visibility?.bio !== false;
  const hasVisibleSpecialties = Boolean(services && services.length > 0) && visibility?.specialties !== false;
  const hasBioSection = hasVisibleBio || hasVisibleSpecialties;

  const {
    hasWa,
    waHref,
    hasPhone,
    phoneHref,
    hasEmail,
    emailHref,
    showClinicInfo,
    showLocationCard,
    hasLocation,
    hasContactCard,
  } = buildPortfolioContactLinks({
    contactEmail,
    contactPhone,
    whatsappPhone,
    clinicName,
    clinicAddress,
    dentistName,
    visibility,
    isArabic,
  });

  const renderBioText = () => {
    if (!hasVisibleBio) return null;
    return (
      <div className="space-y-3 w-full min-w-0">
        <p
          className={`text-sm sm:text-base ${theme.textSecondary} leading-relaxed max-w-2xl whitespace-pre-wrap break-words overflow-hidden [overflow-wrap:anywhere] ${
            !isExpanded ? 'line-clamp-6' : ''
          }`}
        >
          {bio}
        </p>
        {bio.length > 360 && (
          <button
            type="button"
            onClick={onToggleExpand}
            className={`${theme.accentText} font-bold text-xs ${!isArabic ? 'uppercase tracking-wider' : ''} inline-flex items-center gap-1.5 hover:opacity-80 transition-opacity cursor-pointer`}
          >
            {isExpanded ? <ArrowUp size={13} className="shrink-0" /> : <ArrowDown size={13} className="shrink-0" />}
            <span>{isExpanded ? t('public.showLess') : t('public.readFullBio')}</span>
          </button>
        )}
      </div>
    );
  };

  const renderSpecialtiesChips = ({ withTopBorder = false } = {}) => {
    if (!hasVisibleSpecialties) return null;
    return (
      <div
        className={
          withTopBorder ? `pt-4 mt-4 border-t ${theme.hairlineBorder}` : ''
        }
      >
        <h3 className={`text-[10px] font-bold uppercase tracking-wider mb-2.5 ${theme.textMuted}`}>
          {t('public.coreExpertise')}
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {services.map((service, i) => (
            <span
              key={`${service}-${i}`}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors break-words ${theme.chip}`}
            >
              {service}
            </span>
          ))}
        </div>
      </div>
    );
  };

  const renderContactButtons = () => (
    <div className="space-y-2">
      {hasWa && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className={`w-full btn btn-sm rounded-xl font-bold gap-2 min-h-[40px] h-auto py-2 ${theme.whatsappBtn}`}
        >
          <WhatsAppIcon size={17} className={`${theme.whatsappIconClass} shrink-0`} />
          <span className="truncate">{t('public.whatsappContact')}</span>
        </a>
      )}

      {hasPhone && (
        <a
          href={phoneHref}
          className={`w-full btn btn-sm rounded-xl font-bold gap-2 min-h-[40px] h-auto py-2 ${theme.secondaryBtn}`}
        >
          <Phone size={15} className={`${theme.contactIconColor} shrink-0`} />
          <span className="truncate">{t('public.callClinic')}</span>
        </a>
      )}

      {hasEmail && (
        <a
          href={emailHref}
          className={`w-full btn btn-sm rounded-xl font-bold gap-2 min-h-[40px] h-auto py-2 ${theme.secondaryBtn}`}
        >
          <Mail size={15} className={`${theme.contactIconColor} shrink-0`} />
          <span className="truncate">{t('public.sendEmail')}</span>
        </a>
      )}
    </div>
  );

  const renderLocationBlock = (withBorder = true) => {
    if (!hasLocation) return null;
    return (
      <div
        className={`${
          withBorder ? `pt-3 border-t ${theme.hairlineBorder}` : ''
        } flex items-start gap-2.5`}
      >
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${theme.iconBox}`}>
          <MapPin size={14} />
        </div>
        <div className="min-w-0 space-y-0.5">
          <p className={`text-[10px] font-bold uppercase tracking-wider ${theme.textMuted}`}>
            {t('public.clinicLocation')}
          </p>
          {clinicName && showClinicInfo && (
            <p className={`text-xs sm:text-sm font-bold break-words ${theme.textPrimary}`}>
              {clinicName}
            </p>
          )}
          {clinicAddress && showLocationCard && (
            <p className={`text-xs leading-relaxed break-words [overflow-wrap:anywhere] ${theme.textMuted}`}>
              {clinicAddress}
            </p>
          )}
        </div>
      </div>
    );
  };

  // ── 1. Radiograph Split Sidebar (Specialties + Contact) ──
  if (showcaseStyle === 'radiograph-split' && section === 'sidebar') {
    if (!hasVisibleSpecialties && !hasContactCard) return null;

    return (
      <div className="space-y-4">
        {hasVisibleSpecialties && (
          <section className={`${theme.cardBg} rounded-2xl p-4 sm:p-5 shadow-sm`}>
            {renderSpecialtiesChips({ withTopBorder: false })}
          </section>
        )}

        {hasContactCard && (
          <aside
            id="contact"
            className={`${theme.cardBg} rounded-2xl p-4 sm:p-5 shadow-sm space-y-4 scroll-mt-24`}
          >
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBox}`}>
                <MessageCircle size={16} />
              </div>
              <h2 className={`text-sm font-bold ${theme.textPrimary}`}>
                {t('public.contactAndConsultation')}
              </h2>
            </div>
            {renderContactButtons()}
            {renderLocationBlock(true)}
          </aside>
        )}
      </div>
    );
  }

  // ── 2. Radiograph Split Main Column Bio ──
  if (showcaseStyle === 'radiograph-split' && section === 'bio') {
    if (!hasVisibleBio) return null;

    return (
      <section className={`${theme.cardBg} rounded-2xl p-4 sm:p-5 shadow-sm overflow-hidden w-full`}>
        <h2 className={`text-[11px] font-bold ${theme.textMuted} uppercase tracking-wider mb-3 flex items-center gap-2.5`}>
          <span className={`w-6 h-px ${theme.accentLine} shrink-0`} />
          <span>{t('public.professionalExperience')}</span>
        </h2>
        {renderBioText()}
      </section>
    );
  }

  if (!hasBioSection && !hasContactCard) {
    return null;
  }

  // ── 3. Clinical Signature Horizontal Band Below Showcase ──
  if (showcaseStyle === 'clinical-signature') {
    return (
      <section
        id="contact"
        className={`${theme.cardBg} rounded-2xl p-5 sm:p-7 shadow-sm scroll-mt-24`}
      >
        <div
          className={`grid grid-cols-1 ${
            hasBioSection && hasContactCard ? 'lg:grid-cols-12 gap-6 lg:gap-8' : 'gap-6'
          } items-start`}
        >
          {hasBioSection && (
            <div className={hasContactCard ? 'lg:col-span-7 xl:col-span-8 space-y-4 min-w-0' : 'space-y-4 min-w-0'}>
              <h2 className={`text-[11px] font-bold ${theme.accentText} uppercase tracking-[0.15em] flex items-center gap-2.5`}>
                <span className={`w-6 h-px ${theme.accentLine} shrink-0`} />
                <span>{t('public.professionalExperience')}</span>
              </h2>
              {renderBioText()}
              {renderSpecialtiesChips({ withTopBorder: hasVisibleBio })}
            </div>
          )}

          {hasContactCard && (
            <div
              className={`${
                hasBioSection
                  ? `lg:col-span-5 xl:col-span-4 lg:border-s ${theme.hairlineBorder} lg:ps-6`
                  : 'max-w-lg mx-auto w-full'
              } space-y-4`}
            >
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBox}`}>
                  <MessageCircle size={16} />
                </div>
                <h2 className={`text-sm font-bold ${theme.textPrimary}`}>
                  {t('public.contactAndConsultation')}
                </h2>
              </div>
              {renderContactButtons()}
              {renderLocationBlock(true)}
            </div>
          )}
        </div>
      </section>
    );
  }

  // ── 4. Surgical Filmstrip & Clinical Classic ──
  const isBothVisible = hasBioSection && hasContactCard;

  return (
    <div className={isBothVisible ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' : 'w-full'}>
      {hasBioSection && (
        <div className={isBothVisible ? 'lg:col-span-7 xl:col-span-8 w-full min-w-0' : 'w-full max-w-4xl mx-auto min-w-0'}>
          <section className={`${theme.cardBg} rounded-2xl p-4 sm:p-5 shadow-sm overflow-hidden w-full`}>
            <h2 className={`text-[11px] font-bold uppercase tracking-wider mb-3 flex items-center gap-2.5 ${theme.textMuted}`}>
              <span className={`w-6 h-px shrink-0 ${theme.accentLine}`} />
              <span>{t('public.professionalExperience')}</span>
            </h2>
            {renderBioText()}
            {renderSpecialtiesChips({ withTopBorder: hasVisibleBio })}
          </section>
        </div>
      )}

      {hasContactCard && (
        <div
          id="contact"
          className={isBothVisible ? 'lg:col-span-5 xl:col-span-4 scroll-mt-24' : 'w-full max-w-lg mx-auto scroll-mt-24'}
        >
          <aside className={`${theme.cardBg} rounded-2xl p-4 sm:p-5 shadow-sm space-y-4`}>
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBox}`}>
                <MessageCircle size={16} />
              </div>
              <h2 className={`text-sm font-bold ${theme.textPrimary}`}>
                {t('public.contactAndConsultation')}
              </h2>
            </div>
            {renderContactButtons()}
            {renderLocationBlock(true)}
          </aside>
        </div>
      )}
    </div>
  );
}
