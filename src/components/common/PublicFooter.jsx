import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppLogo from '../AppLogo';
import { Shield, Globe } from 'lucide-react';

export default function PublicFooter({ portfolioTheme = null, hideBranding = false }) {
  const { t } = useTranslation(['common', 'portfolio']);
  const footerBg = portfolioTheme ? portfolioTheme.footerBg : 'bg-base-200 border-t border-neutral-light';
  const headingCls = portfolioTheme ? portfolioTheme.footerHeading : 'text-base-content';
  const linkCls = portfolioTheme ? portfolioTheme.footerLink : 'text-base-content/70 hover:text-primary';
  const accentCls = portfolioTheme ? portfolioTheme.accentText : 'text-primary';
  const mutedCls = portfolioTheme ? portfolioTheme.textMuted : 'text-base-content/70';
  const borderCls = portfolioTheme ? portfolioTheme.hairlineBorder : 'border-neutral-light';

  if (hideBranding) {
    return (
      <footer className={`${footerBg} py-8 transition-colors duration-300`}>
        <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className={`inline-flex items-center gap-2 text-xs font-semibold ${mutedCls}`}>
            <Shield size={14} className={accentCls} />
            <span>{t('portfolio:public.verifiedClinicalPortfolio', 'Verified Clinical Portfolio')}</span>
          </div>
          <p className={`text-xs font-medium ${mutedCls} tabular-nums`}>
            © {new Date().getFullYear()}
          </p>
        </div>
      </footer>
    );
  }

  return (
    <footer className={`${footerBg} pt-20 pb-10 transition-colors duration-300`}>
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8 mb-20">

          {/* Brand Column */}
          <div className="col-span-1 lg:col-span-1 space-y-6">
            <div className="flex items-center gap-3">
              <AppLogo size="md" forceTheme={portfolioTheme?.isDarkSurface ? 'dark' : undefined} />
              <div className={`h-6 w-px ${portfolioTheme ? portfolioTheme.dividerColor : 'bg-base-content/15'}`} />
              <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${accentCls}`}>
                {t('footer.slogan', 'Your Dental Story.')}
              </p>
            </div>
            <p className={`text-sm ${mutedCls} font-medium leading-relaxed max-w-xs`}>
              {t(
                'footer.description',
                'The professional ecosystem for modern dentists. Manage clinical cases, patient records, and grow your digital presence—all in one place.',
              )}
            </p>
          </div>

          {/* Clinical Solution */}
          <div className="space-y-6">
            <h4 className={`text-xs font-black uppercase tracking-widest ${headingCls}`}>
              {t('footer.solution', 'Clinical Solution')}
            </h4>
            <ul className="space-y-4">
              <li><Link to="/#features" className={`text-sm transition-colors font-bold ${linkCls}`}>{t('nav.dashboard', 'Dashboard')}</Link></li>
              <li><Link to="/#features" className={`text-sm transition-colors font-bold ${linkCls}`}>{t('footer.portfolioBuilder', 'Portfolio Builder')}</Link></li>
              <li><Link to="/#features" className={`text-sm transition-colors font-bold ${linkCls}`}>{t('footer.clinicalSessions', 'Clinical Sessions')}</Link></li>
            </ul>
          </div>

          {/* Community */}
          <div className="space-y-6">
            <h4 className={`text-xs font-black uppercase tracking-widest ${headingCls}`}>
              {t('footer.community', 'Community')}
            </h4>
            <ul className="space-y-4">
              <li><Link to="/#pricing" className={`text-sm transition-colors font-bold ${linkCls}`}>{t('footer.pricing', 'Pricing Mission')}</Link></li>
              <li><Link to="/#feedback" className={`text-sm transition-colors font-bold ${linkCls}`}>{t('footer.directSupport', 'Direct Support')}</Link></li>
              <li><a href="mailto:omarselema52@gmail.com" className={`text-sm transition-colors font-bold ${linkCls}`}>{t('footer.partner', 'Partner Program')}</a></li>
            </ul>
          </div>

          {/* Trust & Legal */}
          <div className="space-y-6">
            <h4 className={`text-xs font-black uppercase tracking-widest ${headingCls}`}>
              {t('footer.trust', 'Trust & Security')}
            </h4>
            <ul className="space-y-4">
              <li className={`flex items-center gap-2 text-sm ${mutedCls} font-medium`}>
                <Shield size={14} className={accentCls} /> {t('footer.secure', 'Protected & Secure')}
              </li>
              <li className={`flex items-center gap-2 text-sm ${mutedCls} font-medium`}>
                <Globe size={14} className={accentCls} /> {t('footer.everywhere', 'Access from Anywhere')}
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className={`pt-8 border-t ${borderCls} flex flex-col md:flex-row justify-between items-center gap-6`}>
          <div className="flex flex-col items-center md:items-start gap-1">
            <p className={`text-[10px] sm:text-xs ${mutedCls} font-bold uppercase tracking-widest`}>
              © {new Date().getFullYear()} DentStory. {t('footer.copyright', 'Designed by Dentists for Dentists.')}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
