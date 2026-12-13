import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Users,
  DollarSign,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Megaphone,
  Languages,
} from 'lucide-react';
import { useState } from 'react';
import { useLogout } from '../hooks/useAuth';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import AppLogo from '../components/AppLogo';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', icon: LayoutDashboard, labelKey: 'nav.overview', end: true },
  { to: '/admin/revenue', icon: DollarSign, labelKey: 'nav.revenue', end: false },
  { to: '/admin/dentists', icon: Users, labelKey: 'nav.dentists', end: false },
  { to: '/admin/broadcasts', icon: Megaphone, labelKey: 'nav.broadcasts', end: false },
];

function SidebarLink({ to, icon, label, end, onClick }) {
  const IconComp = icon;
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 text-sm md:text-base font-medium ${isActive
          ? 'bg-primary/10 text-primary shadow-none'
          : 'text-base-content/70 hover:text-base-content hover:bg-base-100'
        }`
      }
    >
      <IconComp size={20} className="shrink-0" />
      <span>{label}</span>
    </NavLink>
  );
}

export default function AdminLayout() {
  const { t, i18n } = useTranslation('admin');
  const { mutate: logout } = useLogout();
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  const isDark = useThemeStore((s) => s.isDark);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleLanguage = () => {
    const nextLang = i18n.language === 'ar' ? 'en' : 'ar';
    i18n.changeLanguage(nextLang);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-base-200 text-base-content transition-colors duration-200">
      {/* ─── Mobile Header ─── */}
      <header className="md:hidden flex items-center justify-between p-4 border-b border-neutral-light bg-base-200 sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <AppLogo size="sm" />
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleLanguage}
            className="p-2 rounded-lg text-base-content hover:bg-base-100 transition-colors cursor-pointer flex items-center gap-1 text-xs font-bold"
            aria-label={t('layout.toggleLanguage')}
          >
            <Languages size={17} />
            <span className="uppercase">{i18n.language === 'ar' ? 'EN' : 'AR'}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg text-base-content hover:bg-base-100 transition-colors cursor-pointer"
            aria-label={t('layout.toggleTheme')}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="p-2 rounded-lg text-base-content hover:bg-base-100 transition-colors cursor-pointer"
            aria-label={t('layout.toggleMenu')}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {/* ─── Mobile Slide-down Nav ─── */}
      <AnimatePresence>
        {mobileOpen && (
          <Motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="md:hidden overflow-hidden border-b border-neutral-light bg-base-200 px-4 pb-3"
          >
            <div className="flex flex-col gap-1 pt-1">
              {ADMIN_NAV_ITEMS.map((item) => (
                <SidebarLink
                  key={item.to}
                  to={item.to}
                  icon={item.icon}
                  end={item.end}
                  label={t(item.labelKey)}
                  onClick={() => setMobileOpen(false)}
                />
              ))}
              <button
                type="button"
                onClick={() => logout()}
                className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-error hover:bg-error/10 transition-colors cursor-pointer"
              >
                <LogOut size={20} />
                <span>{t('layout.logout')}</span>
              </button>
            </div>
          </Motion.nav>
        )}
      </AnimatePresence>

      {/* ─── Desktop Sidebar ─── */}
      <aside className="hidden md:flex flex-col w-64 bg-base-200 border-e border-neutral-light px-4 py-6 fixed start-0 top-0 h-full z-40">
        {/* Branding */}
        <div className="flex items-center gap-3 px-2 mb-6 lg:mb-8">
          <AppLogo size="md" />
        </div>

        {/* Nav links */}
        <nav className="flex flex-col gap-1 flex-1">
          {ADMIN_NAV_ITEMS.map((item) => (
            <SidebarLink
              key={item.to}
              to={item.to}
              icon={item.icon}
              end={item.end}
              label={t(item.labelKey)}
            />
          ))}
        </nav>

        {/* User / Logout */}
        <div className="border-t border-neutral-light pt-4 mt-4">
          <div className="flex items-center gap-3 px-4 mb-3">
            <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-white text-sm font-bold shrink-0">
              {user?.name?.[0]?.toUpperCase() || 'A'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-base-content truncate">
                {user?.name || t('layout.adminFallback')}
              </p>
              <p className="text-xs text-base-content/60 truncate">
                {user?.email || ''}
              </p>
            </div>
          </div>
          <div className="flex gap-1.5 px-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center justify-center p-2.5 rounded-lg text-base-content hover:bg-base-100 transition-colors cursor-pointer"
              aria-label={t('layout.toggleTheme')}
              title={t('layout.toggleTheme')}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              type="button"
              onClick={toggleLanguage}
              className="flex items-center justify-center px-2.5 py-2 rounded-lg text-base-content hover:bg-base-100 transition-colors cursor-pointer text-xs font-bold"
              aria-label={t('layout.toggleLanguage')}
              title={t('layout.toggleLanguage')}
            >
              {i18n.language === 'ar' ? 'EN' : 'AR'}
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-error hover:bg-error/10 transition-colors cursor-pointer"
            >
              <LogOut size={18} />
              <span>{t('layout.logout')}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ─── Main Content ─── */}
      <main className="flex-1 md:ms-64 relative overflow-x-hidden min-w-0 bg-base-100 min-h-screen">
        <AnimatePresence mode="wait">
          <Motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto"
          >
            <Outlet />
          </Motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
