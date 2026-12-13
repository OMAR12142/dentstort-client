import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useSuspensionGuard, SuspensionOverlay } from '../hooks/useSuspensionGuard';
import { useMySubscription } from '../hooks/useSubscription';
import TopHeader from '../components/TopHeader';
import Sidebar from '../components/Sidebar';
import AnnouncementBanner from '../components/AnnouncementBanner';
import { useAuthStore } from '../store/authStore';
import CompleteProfileModal from '../components/CompleteProfileModal';
import OnboardingTour from '../components/OnboardingTour';
import BottomNav from '../components/BottomNav';
import ExpiredBanner from '../components/subscription/ExpiredBanner';

export default function MainLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const [hasDismissedPhonePrompt, setHasDismissedPhonePrompt] = useState(false);

  // ── Real-time suspension detection ──────────
  const isSuspended = useSuspensionGuard();
  useMySubscription(true);

  const showPhonePrompt = user && !user.phone && !hasDismissedPhonePrompt;

  return (
    <div className="h-screen w-full flex flex-col bg-base-200 text-base-content overflow-hidden font-sans">
      <OnboardingTour />
      {isSuspended && <SuspensionOverlay />}

      {/* Announcements */}
      <AnnouncementBanner />

      {/* Global Top Navigation Bar */}
      <TopHeader setMobileOpen={setMobileOpen} />

      {/* Main App Canvas underneath Header */}
      <div className="flex-1 flex relative overflow-hidden">
        
        {/* Navigation Sidebar (Desktop stays flex, Mobile relies on Sidebar overlay) */}
        <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

        {/* Page Content Scrollable Area */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 relative pb-20 lg:pb-0">
          <ExpiredBanner />
          <AnimatePresence mode="wait">
            <Motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.99 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto w-full"
            >
              <Outlet />
            </Motion.div>
          </AnimatePresence>
        </main>
      </div>

      <CompleteProfileModal
        open={!!showPhonePrompt}
        onClose={() => setHasDismissedPhonePrompt(true)}
      />

      {/* Mobile Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
