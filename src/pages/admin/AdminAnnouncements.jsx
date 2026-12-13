import { useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { 
  Bell, Plus, Trash2, ToggleLeft, ToggleRight, 
  Send, AlertCircle, Clock, Info, CheckCircle, 
  AlertTriangle, Megaphone
} from 'lucide-react';
import { 
  useAdminAnnouncements, 
  useCreateAnnouncement, 
  useToggleAnnouncement, 
  useDeleteAnnouncement 
} from '../../hooks/useAdmin';
import Card from '../../components/Card';
import Modal from '../../components/Modal';
import { CardSkeleton } from '../../components/Skeleton';
import toast from 'react-hot-toast';

export default function AdminAnnouncements() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const isRtl = i18n.dir() === 'rtl';
  const locale = i18n.language === 'ar' ? 'ar-EG' : 'en-US';
  const { data: announcements, isLoading } = useAdminAnnouncements();
  const createMutation = useCreateAnnouncement();
  const toggleMutation = useToggleAnnouncement();
  const deleteMutation = useDeleteAnnouncement();

  const [isFormVisible, setIsFormVisible] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    type: 'banner',
    severity: 'info',
    displayFrequency: 'session',
    expiresAt: ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.title || !formData.content) {
      toast.error(t('announcements.fillTitleAndContent'));
      return;
    }

    // Clean data: remove empty strings to avoid validation errors
    const cleanedData = { ...formData };
    if (!cleanedData.expiresAt) delete cleanedData.expiresAt;

    createMutation.mutate(cleanedData, {
      onSuccess: () => {
        toast.success(t('announcements.broadcastedSuccess'));
        setIsFormVisible(false);
        setFormData({ title: '', content: '', type: 'banner', severity: 'info', displayFrequency: 'session', expiresAt: '' });
      }
    });
  };

  const getSeverityIcon = (sev) => {
    switch (sev) {
      case 'success': return <CheckCircle className="text-emerald-500" size={16} />;
      case 'warning': return <AlertTriangle className="text-amber-500" size={16} />;
      case 'error': return <AlertCircle className="text-rose-500" size={16} />;
      default: return <Info className="text-sky-500" size={16} />;
    }
  };

  if (isLoading) return <CardSkeleton count={3} />;

  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-base-content">{t('announcements.centerTitle')}</h1>
          <p className="text-sm text-base-content/70">{t('announcements.centerSubtitle')}</p>
        </div>
        <button
          onClick={() => setIsFormVisible(!isFormVisible)}
          className="btn btn-primary rounded-xl flex items-center gap-2 shrink-0"
        >
          {isFormVisible ? t('common:actions.cancel') : <><Plus size={18} /> {t('announcements.newBroadcast')}</>}
        </button>
      </div>

      <AnimatePresence>
        {isFormVisible && (
          <Motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card className="p-6 border-s-4 border-s-primary">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={`label text-[10px] font-black text-base-content/50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('announcements.bannerTitleLabel')}</label>
                    <input
                      type="text"
                      placeholder={t('announcements.bannerTitlePlaceholder')}
                      className="input input-bordered w-full rounded-xl"
                      value={formData.title}
                      onChange={e => setFormData({...formData, title: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className={`label text-[10px] font-black text-base-content/50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('announcements.statusTypeLabel')}</label>
                    <select 
                      className={`select select-bordered w-full rounded-xl font-bold text-xs ${isRtl ? '' : 'uppercase'}`}
                      value={formData.severity}
                      onChange={e => setFormData({...formData, severity: e.target.value})}
                    >
                      <option value="info">{t('announcements.severityInfo')}</option>
                      <option value="success">{t('announcements.severitySuccess')}</option>
                      <option value="warning">{t('announcements.severityWarning')}</option>
                      <option value="error">{t('announcements.severityError')}</option>
                    </select>
                  </div>
                  <div>
                    <label className={`label text-[10px] font-black text-base-content/50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('announcements.frequencyLabel')}</label>
                    <select 
                      className={`select select-bordered w-full rounded-xl font-bold text-xs ${isRtl ? '' : 'uppercase'}`}
                      value={formData.displayFrequency}
                      onChange={e => setFormData({...formData, displayFrequency: e.target.value})}
                    >
                      <option value="session">{t('announcements.freqSession')}</option>
                      <option value="once">{t('announcements.freqOnce')}</option>
                      <option value="always">{t('announcements.freqAlways')}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className={`label text-[10px] font-black text-base-content/50 ${isRtl ? '' : 'uppercase tracking-widest'}`}>{t('announcements.broadcastMessageLabel')}</label>
                  <textarea
                    placeholder={t('announcements.broadcastMessagePlaceholder')}
                    className="textarea textarea-bordered w-full rounded-xl h-24"
                    value={formData.content}
                    onChange={e => setFormData({...formData, content: e.target.value})}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button type="submit" disabled={createMutation.isPending} className="btn btn-primary px-8 rounded-xl">
                    {createMutation.isPending ? t('announcements.sending') : <><Send size={16} /> {t('announcements.broadcastNow')}</>}
                  </button>
                </div>
              </form>
            </Card>
          </Motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-4">
        <h2 className={`text-[10px] font-black text-base-content/40 flex items-center gap-2 ${isRtl ? '' : 'uppercase tracking-[0.2em]'}`}>
          <Megaphone size={14} /> {t('announcements.activeAndPast')}
        </h2>

        {announcements?.length === 0 ? (
          <div className="text-center py-20 bg-base-200/50 rounded-[2.5rem] border border-dashed border-base-content/10">
            <Bell size={48} className="mx-auto mb-4 opacity-10" />
            <p className="text-base-content/40 font-medium">{t('announcements.noAnnouncementsYet')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {announcements?.map(ann => (
              <Card key={ann._id} className={`p-5 transition-all ${!ann.isActive ? 'opacity-60 grayscale' : ''}`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-2xl ${ann.isActive ? 'bg-primary/10 text-primary' : 'bg-base-content/5'}`}>
                      <Info size={24} />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        {getSeverityIcon(ann.severity)}
                        <h3 className={`font-bold text-base-content text-xs ${isRtl ? '' : 'uppercase tracking-widest'}`}>{ann.title}</h3>
                        <span className={`badge badge-sm rounded-md font-bold bg-base-content/5 text-[9px] opacity-70 ${isRtl ? '' : 'uppercase tracking-tighter'}`}>
                          {ann.displayFrequency === 'once' ? t('announcements.onceForever') : ann.displayFrequency === 'session' ? t('announcements.perSession') : t('announcements.form.always')}
                        </span>
                        {!ann.isActive && <span className={`badge badge-sm rounded-md font-bold opacity-50 ${isRtl ? '' : 'uppercase tracking-tighter'}`}>{t('announcements.inactive')}</span>}
                      </div>
                      <p className="text-sm text-base-content/80 max-w-2xl">{ann.content}</p>
                      <div className={`flex items-center gap-4 mt-3 text-[10px] font-bold text-base-content/40 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
                        <span className="flex items-center gap-1"><Clock size={10} /> {new Date(ann.createdAt).toLocaleDateString(locale)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleMutation.mutate(ann._id)}
                      className="btn btn-ghost btn-sm px-2 text-primary hover:bg-primary/5 rounded-lg"
                      title={ann.isActive ? t('announcements.deactivateTitle') : t('announcements.activateTitle')}
                    >
                      {ann.isActive ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(ann._id)}
                      className="btn btn-ghost btn-sm px-2 text-rose-500 hover:bg-rose-500/5 rounded-lg cursor-pointer"
                      aria-label={t('announcements.delete')}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        title={t('announcements.delete')}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-base-content/80">{t('announcements.deleteConfirmPrompt')}</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTargetId(null)}
              className="btn btn-sm btn-ghost"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => {
                deleteMutation.mutate(deleteTargetId, {
                  onSuccess: () => {
                    toast.success(t('toast.announcementDeleted'));
                    setDeleteTargetId(null);
                  },
                });
              }}
              className="btn btn-sm btn-error text-white"
            >
              {t('common:actions.delete')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
