import React from 'react';
import Modal from './Modal';
import { Share, PlusSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function IosInstallModal({ open, onClose }) {
  const { t } = useTranslation('common');

  return (
    <Modal open={open} onClose={onClose} title={t('iosInstall.title')} size="sm">
      <div className="text-center py-2">
        <div className="bg-base-200/50 p-5 rounded-2xl border border-neutral-light/50 mb-6">
          <p className="text-base-content/80 text-sm font-medium mb-5">
            {t('iosInstall.description')}
          </p>
          <div className="flex flex-col gap-4 text-start">
            <div className="flex items-center gap-3 bg-base-100 p-3 rounded-xl border border-neutral-light shadow-sm">
              <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">1</span>
              <p className="text-sm font-medium">
                {t('iosInstall.step1Start')} <Share className="inline w-5 h-5 mx-1 text-primary" /> <strong>{t('iosInstall.share')}</strong> {t('iosInstall.step1End')}
              </p>
            </div>
            
            <div className="flex items-center gap-3 bg-base-100 p-3 rounded-xl border border-neutral-light shadow-sm">
              <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">2</span>
              <p className="text-sm font-medium">
                {t('iosInstall.step2Start')} <PlusSquare className="inline w-5 h-5 mx-1 text-primary" /> <strong>{t('iosInstall.addToHomeScreen')}</strong>{t('iosInstall.step2End')}
              </p>
            </div>
          </div>
        </div>
        
        <button onClick={onClose} className="btn btn-primary w-full rounded-xl">
          {t('actions.gotIt')}
        </button>
      </div>
    </Modal>
  );
}
