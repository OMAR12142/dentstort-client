import React, { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import api from '../api/axios';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  Users,
  CalendarDays,
  Image,
  BarChart3,
  ChevronRight,
  ChevronLeft,
  X,
  Sparkles,
} from 'lucide-react';

const TOUR_STEPS = [
  { icon: Sparkles, titleKey: 'tour.step0Title', descKey: 'tour.step0Desc', color: '#0ea5e9' },
  { icon: Building2, titleKey: 'tour.step1Title', descKey: 'tour.step1Desc', color: '#8b5cf6' },
  { icon: Users, titleKey: 'tour.step2Title', descKey: 'tour.step2Desc', color: '#10b981' },
  { icon: CalendarDays, titleKey: 'tour.step3Title', descKey: 'tour.step3Desc', color: '#f59e0b' },
  { icon: Image, titleKey: 'tour.step4Title', descKey: 'tour.step4Desc', color: '#ec4899' },
  { icon: BarChart3, titleKey: 'tour.step5Title', descKey: 'tour.step5Desc', color: '#06b6d4' },
];

export default function OnboardingTour() {
  const { t } = useTranslation('common');
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);

  // Only show if user exists and hasn't completed onboarding
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (user && user.hasCompletedOnboarding === false) {
      // Small delay so the dashboard loads first
      const timer = setTimeout(() => setVisible(true), 600);
      return () => clearTimeout(timer);
    }
  }, [user]);

  // If not visible, render nothing
  if (!visible) return null;

  const currentStep = TOUR_STEPS[step];
  const isFirst = step === 0;
  const isLast = step === TOUR_STEPS.length - 1;
  const Icon = currentStep.icon;

  const completeTour = async () => {
    // Prevent double-calls
    if (isClosing) return;
    setIsClosing(true);

    // 1. Immediately update localStorage + Zustand so it persists across refresh
    const freshUser = useAuthStore.getState().user;
    updateUser({ ...freshUser, hasCompletedOnboarding: true });

    // 2. Hide the modal
    setVisible(false);

    // 3. Tell the backend (fire-and-forget, localStorage is already set)
    try {
      await api.put('/api/auth/onboarding-complete');
      toast.success(t('tour.allSet'));
    } catch (err) {
      console.error('Failed to save onboarding status:', err);
      // Don't revert — localStorage is the source of truth for the UI
    }
  };

  const handleNext = () => {
    if (isLast) {
      completeTour();
    } else {
      setStep((s) => s + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirst) setStep((s) => s - 1);
  };

  const handleSkip = () => {
    completeTour();
  };

  const handleClose = () => {
    completeTour();
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div
        className="relative w-full max-w-md bg-base-100 rounded-2xl shadow-2xl border border-neutral-light overflow-hidden animate-in zoom-in-95 duration-300"
        style={{ '--step-color': currentStep.color }}
      >
        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute top-4 end-4 z-10 p-1.5 rounded-lg text-base-content/40 hover:text-base-content hover:bg-base-200 transition-colors"
          aria-label={t('tour.closeTour')}
        >
          <X size={18} />
        </button>

        {/* Progress bar */}
        <div className="h-1 bg-base-200">
          <div
            className="h-full transition-all duration-500 ease-out rounded-e-full"
            style={{
              width: `${((step + 1) / TOUR_STEPS.length) * 100}%`,
              backgroundColor: currentStep.color,
            }}
          />
        </div>

        {/* Content */}
        <div className="px-8 pt-8 pb-6">
          {/* Icon */}
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5 transition-colors duration-300"
            style={{ backgroundColor: `${currentStep.color}15` }}
          >
            <Icon size={28} style={{ color: currentStep.color }} />
          </div>

          {/* Title */}
          <h2 className="text-xl font-black text-base-content mb-2 tracking-tight">
            {t(currentStep.titleKey)}
          </h2>

          {/* Description */}
          <p className="text-sm text-base-content/70 leading-relaxed mb-6">
            {t(currentStep.descKey)}
          </p>

          {/* Step indicator dots */}
          <div className="flex items-center justify-center gap-1.5 mb-6">
            {TOUR_STEPS.map((_, i) => (
              <button
                key={i}
                onClick={() => setStep(i)}
                className={`h-1.5 rounded-full transition-all duration-300 ${i === step
                  ? 'w-6'
                  : i < step
                    ? 'w-1.5 opacity-60'
                    : 'w-1.5 opacity-30'
                  }`}
                style={{
                  backgroundColor:
                    i <= step ? currentStep.color : 'currentColor',
                }}
                aria-label={t('tour.goToStep', { step: i + 1 })}
              />
            ))}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-3">
            {/* Left side: Skip or Back */}
            <div>
              {isFirst ? (
                <button
                  onClick={handleSkip}
                  className="text-xs font-semibold text-base-content/40 hover:text-base-content/70 transition-colors px-2 py-1.5"
                >
                  {t('actions.skipTour')}
                </button>
              ) : (
                <button
                  onClick={handlePrev}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-base-content/60 hover:text-base-content transition-colors px-2 py-1.5"
                >
                  <ChevronLeft size={14} className="rtl:rotate-180" />
                  {t('actions.back')}
                </button>
              )}
            </div>

            {/* Right side: Next or Finish */}
            <button
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white text-sm font-bold transition-all hover:opacity-90 active:scale-[0.97]"
              style={{ backgroundColor: currentStep.color }}
            >
              {isLast ? (
                t('actions.letsGo')
              ) : (
                <>
                  {t('actions.next')}
                  <ChevronRight size={14} className="rtl:rotate-180" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Step counter */}
        <div className="px-8 pb-4">
          <p className="text-[10px] font-medium text-base-content/30 text-center">
            {t('tour.stepCounter', { step: step + 1, total: TOUR_STEPS.length })}
          </p>
        </div>
      </div>
    </div>
  );
}
