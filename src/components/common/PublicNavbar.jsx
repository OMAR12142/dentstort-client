import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, ArrowRight, Sun, Moon, Share2, Check, MessageCircle, FileDown, Loader2, BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import AppLogo from '../AppLogo';
import LanguageSwitcher from '../LanguageSwitcher';

export default function PublicNavbar({
  portfolioTheme = null,
  hideBranding = false,
  onSavePdf = null,
  isExportingPdf = false,
  pdfProgress = null,
  onOpenLookbook = null,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation(['portfolio', 'common']);
  const token = useAuthStore((s) => s.accessToken);
  const isDark = useThemeStore((s) => s.isDark);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const isPortfolioPage = location.pathname.startsWith('/portfolio/');
  const portfolioSlugMatch = location.pathname.match(/^\/portfolio\/([^/]+)/);
  const portfolioSlug = portfolioSlugMatch ? portfolioSlugMatch[1] : null;
  const activeNavTheme = isPortfolioPage && portfolioTheme ? portfolioTheme : null;

  const navLinks = isPortfolioPage ? [] : [
    { name: t('common:nav.howItWorks', 'How it Works'), href: '/#how-it-works' },
    { name: t('common:nav.features', 'Features'), href: '/#features' },
    { name: t('common:nav.pricing', 'Pricing'), to: '/pricing' },
    { name: t('common:nav.support', 'Support'), href: '/#feedback' },
  ];

  const handleSharePortfolio = async () => {
    const shareUrl = portfolioSlug
      ? `${window.location.origin}/portfolio/${portfolioSlug}`
      : window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in insecure contexts
    }
  };

  const handleContactScroll = () => {
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (portfolioSlug) {
      navigate(`/portfolio/${portfolioSlug}#contact`);
    }
  };

  return (
    <nav
      className={`sticky top-0 z-50 transition-colors duration-300 w-full max-w-full overflow-x-clip ${
        activeNavTheme
          ? activeNavTheme.navbarBg
          : 'bg-base-200/85 backdrop-blur-xl border-b border-neutral-light'
      }`}
    >
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 md:px-8 py-2 sm:py-3 flex items-center justify-between gap-1 sm:gap-2.5 font-sans min-w-0">
        
        {/* Brand Area (hidden on public portfolio when owner enables hideBranding) */}
        <div className="flex items-center shrink-0">
          {!(isPortfolioPage && hideBranding) && (
            <Link to="/" className="flex items-center group scale-[0.82] sm:scale-100 origin-left rtl:origin-right shrink-0">
              <AppLogo
                size="sm"
                className="w-24 sm:w-28 md:w-32 group-hover:scale-105 transition-transform"
                forceTheme={activeNavTheme?.isDarkSurface ? 'dark' : undefined}
              />
            </Link>
          )}
        </div>

        {/* Center Nav Links (Marketing / Landing routes only) */}
        {!isPortfolioPage && (
          <div className="hidden lg:flex flex-1 justify-center items-center gap-8">
            {navLinks.map((link) =>
              link.to ? (
                <Link
                  key={link.name}
                  to={link.to}
                  className="text-[11px] font-black uppercase tracking-[0.2em] text-base-content/60 hover:text-primary transition-all relative group/link"
                >
                  {link.name}
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all group-hover/link:w-full" />
                </Link>
              ) : (
                <a
                  key={link.name}
                  href={link.href}
                  className="text-[11px] font-black uppercase tracking-[0.2em] text-base-content/60 hover:text-primary transition-all relative group/link"
                >
                  {link.name}
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all group-hover/link:w-full" />
                </a>
              )
            )}
          </div>
        )}

        {/* Right Section / Action Hub */}
        <div className="flex items-center justify-end gap-1 sm:gap-2.5 shrink-0">
          {/* Theme Toggle (Desktop & Mobile) */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t('common:toggleTheme', 'Toggle Theme')}
            title={
              isDark
                ? t('common:theme.switchToLight', 'Switch to Light Mode')
                : t('common:theme.switchToDark', 'Switch to Dark Mode')
            }
            className={`w-7 h-7 sm:w-9 sm:h-9 p-0 flex items-center justify-center rounded-lg sm:rounded-xl transition-all cursor-pointer shrink-0 ${
              activeNavTheme
                ? activeNavTheme.navbarIconBtn
                : 'bg-base-100 border border-neutral-light text-base-content/70 hover:text-primary hover:border-primary/40'
            }`}
          >
            {isDark ? (
              <Sun className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${activeNavTheme ? activeNavTheme.accentText : 'text-yellow-500'}`} />
            ) : (
              <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>

          {isPortfolioPage ? (
            <>
              <LanguageSwitcher
                className={`h-7 sm:h-9 px-2 sm:px-3 text-[11px] sm:text-xs font-semibold flex items-center shrink-0 ${
                  activeNavTheme
                    ? activeNavTheme.navbarIconBtn
                    : 'bg-base-100 border border-neutral-light text-base-content/80 hover:text-primary hover:border-primary/40'
                }`}
              />

              {/* Interactive Lookbook Button (Elite / Founding Portfolios) */}
              {typeof onOpenLookbook === 'function' && (
                <button
                  type="button"
                  onClick={onOpenLookbook}
                  title={t('flipbook.navBtn', 'Interactive Lookbook')}
                  aria-label={t('flipbook.navBtn', 'Interactive Lookbook')}
                  className={`w-7 h-7 sm:w-9 sm:h-9 md:w-auto md:h-9 p-0 md:px-3 inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    activeNavTheme
                      ? activeNavTheme.navbarIconBtn
                      : 'bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary shrink-0" />
                  <span className="hidden md:inline whitespace-nowrap">
                    {t('flipbook.navBtn', 'Interactive Lookbook')}
                  </span>
                </button>
              )}

              {/* Compact Save PDF Lookbook Button */}
              {typeof onSavePdf === 'function' && (
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={onSavePdf}
                  title={isExportingPdf ? t('public.savingPdf', 'Exporting...') : t('public.savePdf', 'Save PDF')}
                  aria-label={isExportingPdf ? t('public.savingPdf', 'Exporting...') : t('public.savePdf', 'Save PDF')}
                  className={`w-7 h-7 sm:w-9 sm:h-9 md:w-auto md:h-9 p-0 md:px-3 inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shrink-0 ${
                    activeNavTheme
                      ? activeNavTheme.navbarIconBtn
                      : 'bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {isExportingPdf ? (
                    <Loader2 className={`w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin ${activeNavTheme ? activeNavTheme.accentText : 'text-primary'}`} />
                  ) : (
                    <FileDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  )}
                  <span className="hidden md:inline whitespace-nowrap">
                    {isExportingPdf
                      ? `${t('public.savingPdf', 'Exporting...')}${
                          pdfProgress ? ` (${pdfProgress.current}/${pdfProgress.total})` : ''
                        }`
                      : t('public.savePdf', 'Save PDF')}
                  </span>
                </button>
              )}

              {/* Share Portfolio (Copy Link) */}
              <button
                type="button"
                onClick={handleSharePortfolio}
                className={`w-7 h-7 sm:w-9 sm:h-9 md:w-auto md:h-9 p-0 md:px-3 inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  activeNavTheme
                    ? activeNavTheme.navbarIconBtn
                    : 'bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 hover:text-primary'
                }`}
                aria-label={t('public.sharePortfolio')}
              >
                {copied ? (
                  <Check className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${activeNavTheme ? activeNavTheme.accentText : 'text-success'}`} />
                ) : (
                  <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                )}
                <span className="hidden md:inline">
                  {copied ? t('public.copied') : t('public.sharePortfolio')}
                </span>
              </button>

              {/* Smooth-Scroll Contact CTA */}
              <button
                type="button"
                onClick={handleContactScroll}
                className={`h-7 sm:h-9 px-2 sm:px-4 text-[11px] sm:text-sm font-semibold inline-flex items-center gap-1 sm:gap-1.5 rounded-lg sm:rounded-xl active:scale-95 transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  activeNavTheme
                    ? activeNavTheme.primaryBtn
                    : 'bg-primary text-primary-content hover:bg-primary/90 shadow-md shadow-primary/20'
                }`}
              >
                <MessageCircle className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
                <span>{t('public.contact')}</span>
              </button>
            </>
          ) : (
            <>
              <LanguageSwitcher className="hidden sm:flex text-base-content/70 hover:text-base-content" />

              <div className="hidden sm:flex items-center gap-1 bg-base-100 p-1.5 rounded-2xl border border-neutral-light shadow-inner">
                {token ? (
                  <Link
                    to="/dashboard"
                    className="px-6 py-2.5 text-[10px] sm:text-xs font-black uppercase tracking-widest bg-primary text-primary-content border-0 hover:bg-primary/90 hover:scale-[1.02] active:scale-95 rounded-xl transition-all flex items-center gap-2"
                  >
                    {t('common:nav.dashboard', 'Dashboard')} <ArrowRight size={14} className="rtl:rotate-180" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="px-5 py-2.5 text-[10px] sm:text-xs font-black uppercase tracking-widest text-base-content/70 hover:text-primary transition-all"
                    >
                      {t('common:actions.login', 'Log In')}
                    </Link>
                    <Link
                      to="/register"
                      className="px-7 py-2.5 text-[10px] sm:text-xs font-black uppercase tracking-widest bg-primary text-primary-content border-0 hover:bg-primary/90 hover:scale-[1.02] active:scale-95 rounded-xl transition-all"
                    >
                      {t('common:actions.joinFree', 'Join Free')}
                    </Link>
                  </>
                )}
              </div>

              {/* Mobile CTA Pill */}
              {!token && (
                <Link
                  to="/register"
                  className="sm:hidden px-4 py-2 text-[10px] font-black uppercase tracking-widest bg-primary text-primary-content rounded-xl"
                >
                  {t('common:actions.startFree', 'Start Free')}
                </Link>
              )}

              {/* Mobile Menu Toggle */}
              <div className="flex items-center gap-2 lg:hidden">
                <LanguageSwitcher className="text-base-content" />
                {navLinks.length > 0 && (
                  <button
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                    className="p-2.5 text-base-content bg-base-100 rounded-xl border border-neutral-light outline-none"
                    aria-label={t('common:actions.toggleMenu', 'Toggle navigation menu')}
                  >
                    {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile Menu Overlay (Landing routes only) */}
      <AnimatePresence>
        {!isPortfolioPage && isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-base-200 border-t border-neutral-light p-6 space-y-4 overflow-hidden shadow-2xl"
          >
            <div className="grid grid-cols-1 gap-2">
              {navLinks.map((link) =>
                link.to ? (
                  <Link
                    key={link.name}
                    to={link.to}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="px-4 py-3 text-xs font-black uppercase tracking-[.15em] text-base-content hover:bg-primary/5 rounded-xl transition-all flex items-center justify-between group"
                  >
                    {link.name}
                    <ArrowRight size={14} className="opacity-0 -translate-x-2 rtl:translate-x-2 rtl:rotate-180 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-primary" />
                  </Link>
                ) : (
                  <a
                    key={link.name}
                    href={link.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="px-4 py-3 text-xs font-black uppercase tracking-[.15em] text-base-content hover:bg-primary/5 rounded-xl transition-all flex items-center justify-between group"
                  >
                    {link.name}
                    <ArrowRight size={14} className="opacity-0 -translate-x-2 rtl:translate-x-2 rtl:rotate-180 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-primary" />
                  </a>
                )
              )}
            </div>
            
            {!token && (
              <div className="flex flex-col gap-3 pt-4 border-t border-neutral-light">
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full py-4 text-xs font-black uppercase tracking-widest text-base-content text-center border border-neutral-light rounded-2xl hover:bg-base-100 transition-all"
                >
                  {t('common:actions.login', 'Log In')}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full py-4 text-xs font-black uppercase tracking-widest bg-primary text-primary-content text-center rounded-2xl active:scale-95 transition-all"
                >
                  {t('common:actions.getStartedFree', 'Get Started for Free')}
                </Link>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
