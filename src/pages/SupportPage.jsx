import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { MessageCircle, Mail, Headset, PlayCircle } from 'lucide-react';
import SEO from '../components/common/SEO';
import { useAuthStore } from '../store/authStore';

export default function SupportPage() {
  const { t, i18n } = useTranslation('common');
  const isRtl = i18n.language?.startsWith('ar');
  const { user, updateUser } = useAuthStore();

  const handleRestartTutorial = () => {
    updateUser({ ...user, hasCompletedOnboarding: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <SEO title={`${t('nav.support')} | DentStory`} />
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-3xl mx-auto space-y-6"
      >
        <div className="bg-base-100 rounded-3xl p-8 border border-neutral-light shadow-sm text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-6">
            <Headset size={32} className="text-primary" />
          </div>

          <h1 className="text-2xl font-black text-base-content mb-3">{t('support.heading')}</h1>
          <p className="text-base-content/70 font-medium mb-10 max-w-md mx-auto">
            {t('supportDesc')}
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            <a
              href="https://wa.me/201098854397?text=Hello%20DentStory%20Support,"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors group text-start"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/30 group-hover:scale-105 transition-transform">
                <MessageCircle size={24} />
              </div>
              <div>
                <h3 className="font-bold text-base-content group-hover:text-emerald-500 transition-colors">{t('support.whatsappTitle')}</h3>
                <p className="text-xs text-base-content/60 font-medium mt-1">{t('support.whatsappDesc')}</p>
              </div>
            </a>

            <a
              href="mailto:omarselema52@gmail.com?subject=DentStory Support Request"
              className="flex items-center gap-4 p-5 rounded-2xl bg-base-200 border border-neutral-light hover:bg-base-300 transition-colors group text-start"
            >
              <div className="w-12 h-12 rounded-xl bg-base-300 text-base-content flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Mail size={24} />
              </div>
              <div>
                <h3 className="font-bold text-base-content">{t('support.emailTitle')}</h3>
                <p className="text-xs text-base-content/60 font-medium mt-1">omarselema52@gmail.com</p>
              </div>
            </a>
          </div>

          <div className="mt-8 pt-8 border-t border-neutral-light/50">
            <h3 className={`font-bold mb-4 text-sm text-base-content/50 ${isRtl ? '' : 'uppercase tracking-wider'}`}>{t('support.refresherTitle')}</h3>
            <button
              onClick={handleRestartTutorial}
              className="btn btn-outline hover:bg-primary hover:text-white hover:border-primary transition-colors flex items-center gap-2 mx-auto rounded-xl border-neutral-light"
            >
              <PlayCircle size={18} />
              {t('support.restartTutorial')}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}
