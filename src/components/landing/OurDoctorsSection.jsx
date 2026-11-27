import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Building2, FolderCheck, Sparkles } from 'lucide-react';
import api from '../../api/axios';
import { useLanguageStore } from '../../store/languageStore';
import { formatDoctorDisplayName } from '../../utils/portfolioFormatters';
import SafeImage from '../portfolio/SafeImage';
import BrandedPortfolioCover from '../portfolio/public/BrandedPortfolioCover';

const FEATURED_DOCTORS = [
  {
    slug: 'dr-mohamed-sahaly',
    fallbackNameEn: 'Dr. Mohamed Sahaly',
    fallbackNameAr: 'د. محمد سحالي',
  },
  {
    slug: 'dr-aya-ibrahim-ebaid',
    fallbackNameEn: 'Dr. Aya Ibrahim Ebaid',
    fallbackNameAr: 'د. آية إبراهيم عبيد',
  },
  {
    slug: 'dr-mohamed-farid',
    fallbackNameEn: 'Dr. Mohamed Farid',
    fallbackNameAr: 'د. محمد فريد',
  },
  {
    slug: 'dr-ahmed-waleed',
    fallbackNameEn: 'Dr. Ahmed Waleed',
    fallbackNameAr: 'د. أحمد وليد',
  },
];

function getDoctorInitials(displayName = '') {
  const clean = String(displayName)
    .replace(/^(Dr\.?|د\.?\/?)\s+/i, '')
    .trim();
  if (!clean) return 'DS';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
}

function resolveCoverPhotoUrl(portfolio) {
  if (typeof portfolio?.coverPhoto === 'string') return portfolio.coverPhoto;
  return portfolio?.coverPhoto?.url || '';
}

function resolveProfilePhoto(portfolio) {
  const photo = portfolio?.dentist?.profilePhoto;
  if (typeof photo === 'string') return photo;
  return photo?.url || '';
}

export default function OurDoctorsSection() {
  const { t, i18n } = useTranslation('landing');
  const storeIsArabic = useLanguageStore((s) => s.isArabic);
  const isArabic = storeIsArabic || i18n.language?.startsWith('ar');

  const doctorQueries = useQueries({
    queries: FEATURED_DOCTORS.map((doc) => ({
      queryKey: ['landing-featured-doctor', doc.slug],
      queryFn: async () => {
        const { data } = await api.get(`/api/portfolio/public/${doc.slug}?page=1&limit=1`);
        return data;
      },
      staleTime: 1000 * 60 * 5,
      retry: 1,
    })),
  });

  return (
    <section
      id="portfolio"
      dir={isArabic ? 'rtl' : 'ltr'}
      aria-labelledby="our-doctors-heading"
      className="pt-8 pb-12 sm:pt-10 sm:pb-16 bg-base-200/60 border-b border-neutral-light relative overflow-hidden"
    >
      {/* Subtle Ambient Background Accent */}
      <div className="absolute -top-24 start-1/4 w-[440px] h-[440px] bg-primary/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 end-1/4 w-[360px] h-[360px] bg-sky-500/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 md:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-widest mb-3 border border-primary/20">
            <Sparkles size={13} className="shrink-0" />
            <span>{t('ourDoctors.badge')}</span>
          </div>
          <h2
            id="our-doctors-heading"
            className="text-2xl sm:text-3xl md:text-4xl font-black text-base-content tracking-tight mb-2.5"
          >
            {t(
              'ourDoctors.title',
              isArabic ? 'جزء من عيلة DentStory' : 'Part of the DentStory Family'
            )}
          </h2>
          <p className="text-sm sm:text-base text-base-content/70 font-medium leading-relaxed">
            {t(
              'ourDoctors.subtitle',
              isArabic
                ? 'اكتشف أطباء الأسنان اللي اختاروا DentStory لعرض حالاتهم، وتوثيق رحلتهم المهنية، ومشاركة شغلهم مع العالم.'
                : 'Meet the dentists who chose DentStory to showcase their cases, document their professional journey, and share their work with the world.'
            )}
          </p>
        </div>

        {/* 4-Doctor Responsive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {FEATURED_DOCTORS.map((doc, idx) => {
            const portfolio = doctorQueries[idx]?.data;
            const visibility = portfolio?.visibility || {};

            const rawName = portfolio?.dentist?.name?.trim();
            const displayName = rawName
              ? formatDoctorDisplayName(rawName, isArabic)
              : isArabic
                ? doc.fallbackNameAr
                : doc.fallbackNameEn;

            const showClinic = visibility.clinicInfo !== false;
            const showSpecialties = visibility.specialties !== false;
            const showCasesCount = visibility.casesCount !== false;

            const clinicName = showClinic ? (portfolio?.clinicName || '').trim() : '';
            const specialties = showSpecialties && Array.isArray(portfolio?.services)
              ? portfolio.services.filter(Boolean).slice(0, 3)
              : [];
            const totalCases = Number(portfolio?.pagination?.totalItems) || 0;

            const coverUrl = resolveCoverPhotoUrl(portfolio);
            const coverTheme = portfolio?.coverTheme || 'clinical-blue';
            const avatarUrl = resolveProfilePhoto(portfolio);
            const initials = getDoctorInitials(displayName);

            return (
              <Link
                key={doc.slug}
                to={`/portfolio/${doc.slug}`}
                className="group bg-base-100 rounded-2xl border border-base-300 shadow-sm hover:shadow-xl hover:border-primary/40 hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {/* Top DentStory Branded Cover Strip */}
                <BrandedPortfolioCover
                  coverPhoto={coverUrl}
                  coverTheme={coverTheme}
                  alt={displayName}
                  compact
                  interactive={false}
                  patternId={`our-doctors-grid-${doc.slug}`}
                  className="w-full h-28 sm:h-32 rounded-none shadow-none border-0 border-b border-base-300/60"
                />

                {/* Overlapping Doctor Portrait */}
                <div className="px-4">
                  <div className="-mt-8 relative z-10 w-16 h-16 rounded-full ring-4 ring-base-100 bg-base-200 overflow-hidden shadow-md">
                    <SafeImage
                      src={avatarUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                      fallback={
                        <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary font-black text-lg tracking-tight">
                          {initials}
                        </div>
                      }
                      fallbackClassName="w-full h-full"
                    />
                  </div>
                </div>

                {/* Card Body */}
                <div className="px-4 pt-2.5 pb-4 flex-1 flex flex-col">
                  <h3 className="text-base sm:text-lg font-black text-base-content group-hover:text-primary transition-colors leading-snug truncate">
                    {displayName}
                  </h3>

                  {clinicName ? (
                    <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-base-content/65">
                      <Building2 size={12} className="shrink-0 text-primary/70" />
                      <span className="truncate">{clinicName}</span>
                    </div>
                  ) : (
                    <div className="mt-1 min-h-[1rem]" aria-hidden="true" />
                  )}

                  {/* Specialty Tags & Live Documented Cases Count */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {showCasesCount && totalCases > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[11px] font-extrabold">
                        <FolderCheck size={12} className="shrink-0" />
                        <span>{t('ourDoctors.documentedCases', { count: totalCases })}</span>
                      </span>
                    )}

                    {specialties.map((service) => (
                      <span
                        key={service}
                        className="inline-flex items-center px-2 py-0.5 rounded-full bg-base-200 border border-base-300 text-base-content/80 text-[11px] font-bold max-w-[140px] truncate"
                      >
                        {service}
                      </span>
                    ))}
                  </div>

                  {/* Bottom Full-Width CTA Row */}
                  <div className="mt-auto pt-3.5">
                    <div className="pt-3 border-t border-base-300 flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-black text-primary">
                        {t('ourDoctors.viewPortfolio')}
                      </span>
                      <span className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-primary-content transition-colors shrink-0">
                        <ArrowRight
                          size={14}
                          className="rtl:rotate-180 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 transition-transform"
                        />
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Secondary Claim-Link CTA */}
        <div className="mt-7 text-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 py-2 rounded-2xl bg-base-100 border border-base-300 shadow-sm text-xs sm:text-sm">
            <span className="text-base-content/70 font-medium">
              {t('ourDoctors.claimQuestion')}
            </span>
            <Link
              to="/register"
              className="inline-flex items-center gap-1 font-black text-primary hover:underline underline-offset-4"
            >
              <span>{t('ourDoctors.claimCta')}</span>
              <ArrowRight size={14} className="rtl:rotate-180 shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
