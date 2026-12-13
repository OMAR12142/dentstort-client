import { useState, useMemo } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Receipt,
  Plus,
  Filter,
  Trash2,
  Loader2,
  Building2,
  CalendarDays,
  ArrowRight,
  Pencil,
  Wallet,
} from 'lucide-react';
import { useExpenseSummary, useDeleteExpense, useExpenses } from '../hooks/useExpenses';
import { useClinics } from '../hooks/useClinics';
import { usePlan } from '../hooks/usePlan';
import { PlanLockPill, TeaserBlurOverlay } from '../components/subscription/PlanTeaserGate';
import ExpenseFormModal from '../components/expenses/ExpenseFormModal';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_CONFIG } from '../utils/expenseCategories';
import { toLocalDateString } from '../utils/dateUtils';
import MobileFAB from '../components/MobileFAB';
import Card from '../components/Card';
import SEO from '../components/common/SEO';

const TIMEFRAME_KEYS = ['monthly', 'yearly', 'all'];

const STARTER_EXPENSE_TEASER = {
  summary: {
    totalExpenses: 18400,
    byCategory: [
      { category: 'Material', total: 8200 },
      { category: 'Salaries', total: 5500 },
      { category: 'Lab', total: 3400 },
      { category: 'Other', total: 1300 },
    ],
  },
  recent: [
    {
      _id: 'teaser-1',
      category: 'Material',
      description: 'Composite & Bonding Restorative Kit',
      amount: 4200,
      date: new Date().toISOString(),
      clinic_id: { name: 'Maadi Dental Center' },
    },
    {
      _id: 'teaser-2',
      category: 'Lab',
      description: 'Zirconia Crown Lab Fee',
      amount: 3400,
      date: new Date().toISOString(),
      clinic_id: { name: 'Zamalek Smile Studio' },
    },
  ],
};

export default function ExpensesPage() {
  const { t, i18n } = useTranslation(['expenses', 'common', 'subscription']);
  const isRtl = i18n.language?.startsWith('ar');
  const dateLocale = isRtl ? 'ar-EG' : 'en-GB';
  const numberLocale = isRtl ? 'ar-EG' : 'en-US';
  const navigate = useNavigate();
  const { can, openUpgradeModal } = usePlan();
  const canFinancial = can('allowFinancialAnalytics');

  const [timeframe, setTimeframe] = useState('monthly');
  const [filterClinic, setFilterClinic] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const { data: clinicsData } = useClinics();
  const clinics = Array.isArray(clinicsData) ? clinicsData : clinicsData?.clinics || [];

  const { data: summaryData, isLoading: summaryLoading } = useExpenseSummary(
    timeframe,
    filterClinic || undefined,
    { enabled: canFinancial },
  );
  const { mutate: deleteExpenseFn, isPending: isDeleting } = useDeleteExpense();

  const recentFilters = useMemo(() => {
    const f = { page: 1, limit: 5 };
    if (filterClinic) f.clinic_id = filterClinic;
    if (filterCategory) f.category = filterCategory;
    const now = new Date();
    if (timeframe === 'monthly') {
      f.startDate = toLocalDateString(new Date(now.getFullYear(), now.getMonth(), 1));
      f.endDate = toLocalDateString(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    } else if (timeframe === 'yearly') {
      f.startDate = `${now.getFullYear()}-01-01`;
      f.endDate = `${now.getFullYear()}-12-31`;
    }
    return f;
  }, [filterClinic, filterCategory, timeframe]);

  const { data: recentData, isLoading: recentLoading } = useExpenses(recentFilters, {
    enabled: canFinancial,
  });

  const summary = canFinancial ? summaryData : STARTER_EXPENSE_TEASER.summary;
  const recentExpenses = canFinancial ? recentData?.expenses || [] : STARTER_EXPENSE_TEASER.recent;
  const totalRecords = canFinancial
    ? recentData?.pagination?.totalItems || 0
    : STARTER_EXPENSE_TEASER.recent.length;

  const handleOpenAddExpense = () => {
    if (!canFinancial) {
      openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowFinancialAnalytics' });
      return;
    }
    setAddModal(true);
  };

  const handleDelete = (id) => {
    deleteExpenseFn(id, { onSuccess: () => setDeleteConfirm(null) });
  };

  const totalExpenses = Number(summary?.totalExpenses) || 0;

  return (
    <div className="max-w-full overflow-x-hidden space-y-6 sm:space-y-8 pb-24 sm:pb-8">
      <SEO title={`${t('title')} | DentStory`} />

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6 pb-3 border-b border-neutral-light/50">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-2 h-8 bg-error rounded-full shrink-0" />
            <h1 className={`text-2xl sm:text-4xl font-black text-base-content tracking-tight ${isRtl ? '' : 'uppercase italic'}`}>
              {t('title')}
            </h1>
          </div>
          <p className="text-base-content/65 text-sm font-medium ms-5">
            {t('noExpensesDesc')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              if (!canFinancial) {
                openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowFinancialAnalytics' });
                return;
              }
              navigate('/expenses/records');
            }}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl bg-base-200 text-base-content text-xs sm:text-sm font-bold hover:bg-base-300 transition-all border border-neutral-light cursor-pointer"
          >
            <Receipt size={17} />
            <span>{t('actions.viewRecords')}</span>
            {!canFinancial && <PlanLockPill requiredPlan="pro" />}
          </button>
          <button
            type="button"
            onClick={handleOpenAddExpense}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 rounded-2xl bg-error text-white text-xs sm:text-sm font-bold hover:bg-error/90 transition-all shadow-lg shadow-error/20 cursor-pointer"
          >
            <Plus size={17} />
            <span>{t('actions.addExpense')}</span>
            {!canFinancial && (
              <PlanLockPill requiredPlan="pro" className="bg-white/20 text-white border-white/30" />
            )}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 bg-base-200/70 p-2.5 rounded-2xl border border-neutral-light">
        <div className={`px-2.5 py-1 flex items-center gap-2 text-[10px] font-black text-base-content/60 sm:border-e border-neutral-light shrink-0 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
          <Filter size={12} />
          <span>{t('filters')}</span>
        </div>
        <div className="flex flex-wrap gap-2 items-center flex-1">
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            className={`select select-sm font-bold text-xs focus:ring-0 cursor-pointer bg-base-100 border border-neutral-light ${isRtl ? '' : 'uppercase tracking-wider'}`}
          >
            {TIMEFRAME_KEYS.map((tf) => (
              <option key={tf} value={tf}>
                {t(`timeframe.${tf}`)}
              </option>
            ))}
          </select>

          <select
            value={filterClinic}
            onChange={(e) => setFilterClinic(e.target.value)}
            className="select select-sm font-bold text-xs focus:ring-0 cursor-pointer bg-base-100 border border-neutral-light max-w-full sm:max-w-[200px]"
          >
            <option value="">{t('filter.allClinics')}</option>
            {clinics.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="select select-sm font-bold text-xs focus:ring-0 cursor-pointer bg-base-100 border border-neutral-light"
          >
            <option value="">{t('filter.allCategories')}</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {t(`categories.${cat}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {(() => {
        const expensesBody = (
          <div className="space-y-6">
            {/* Hero Total Expenses Banner + 4-Column Category Share Grid */}
            <div className="space-y-4">
              <Card className="p-4 sm:p-6 border-neutral-light bg-base-200/70">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-error/10 border border-error/20 flex items-center justify-center text-error shrink-0">
                      <Wallet size={24} />
                    </div>
                    <div>
                      <p className={`text-xs font-bold text-base-content/65 ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                        {t('summary.totalExpenses')}
                      </p>
                      {summaryLoading && canFinancial ? (
                        <div className="h-8 w-32 bg-base-300 rounded-lg animate-pulse mt-1" />
                      ) : (
                        <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
                          <span className="text-2xl sm:text-4xl font-black text-base-content tracking-tight">
                            {totalExpenses.toLocaleString(numberLocale)}
                          </span>
                          <span className="text-xs font-bold text-base-content/60">{t('common:currency')}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1.5 rounded-xl bg-base-100 border border-neutral-light text-xs font-bold text-base-content/75 tabular-nums">
                      {t(`timeframe.${timeframe}`)}
                    </span>
                    {totalRecords > 0 && (
                      <span className="px-3 py-1.5 rounded-xl bg-error/10 border border-error/20 text-xs font-bold text-error tabular-nums">
                        {t('recentTotal', { count: totalRecords })}
                      </span>
                    )}
                  </div>
                </div>
              </Card>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {EXPENSE_CATEGORIES.map((cat, i) => {
                  const catData = (summary?.byCategory || []).find((c) => c.category === cat);
                  const catTotal = Number(catData?.total) || 0;
                  const pct = totalExpenses > 0 ? Math.round((catTotal / totalExpenses) * 100) : 0;
                  const config = EXPENSE_CATEGORY_CONFIG[cat];
                  const isActiveCat = filterCategory === cat;

                  return (
                    <SummaryCard
                      key={cat}
                      icon={config.icon}
                      label={t(`categories.${cat}`)}
                      value={catTotal}
                      colorClass={config.color}
                      loading={summaryLoading && canFinancial}
                      delay={0.05 * (i + 1)}
                      percentage={pct}
                      currency={t('common:currency')}
                      isRtl={isRtl}
                      numberLocale={numberLocale}
                      active={isActiveCat}
                      onClick={() => setFilterCategory((prev) => (prev === cat ? '' : cat))}
                    />
                  );
                })}
              </div>
            </div>

            {/* Recent Expenses + View All */}
            <div className="bg-base-200 border border-neutral-light rounded-2xl overflow-hidden shadow-sm">
              <div className="px-4 sm:px-6 py-4 border-b border-neutral-light flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-error/10 flex items-center justify-center shrink-0">
                    <Receipt size={16} className="text-error" />
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-base-content">{t('recentExpenses')}</h2>
                </div>
                {totalRecords > 0 && (
                  <span className="text-xs font-bold text-base-content/60 tabular-nums">
                    {t('recentTotal', { count: totalRecords })}
                  </span>
                )}
              </div>

              {recentLoading && canFinancial ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="animate-spin text-primary" size={28} />
                </div>
              ) : recentExpenses.length === 0 ? (
                <div className="text-center py-14 px-4 bg-base-100/40">
                  <div className="w-16 h-16 rounded-full bg-base-100 shadow-md border border-neutral-light flex items-center justify-center mx-auto mb-4">
                    <Receipt size={28} className="text-error" />
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-base-content tracking-tight mb-1.5">
                    {t('emptyState.title')}
                  </h3>
                  <p className="text-xs sm:text-sm font-medium text-base-content/65 max-w-sm mx-auto mb-5 leading-relaxed">
                    {t('emptyState.desc')}
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenAddExpense}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-error text-white text-xs sm:text-sm font-bold hover:bg-error/90 transition-all shadow-lg shadow-error/25 cursor-pointer"
                  >
                    <Plus size={16} />
                    <span>{t('emptyState.logFirst')}</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-neutral-light">
                  {recentExpenses.map((exp, index) => {
                    const config = EXPENSE_CATEGORY_CONFIG[exp.category] || EXPENSE_CATEGORY_CONFIG.Other;
                    const CatIcon = config.icon;
                    return (
                      <motion.div
                        key={exp._id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.04, duration: 0.25 }}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 py-4 hover:bg-base-100/60 transition-colors group relative"
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                          <div className={`w-9 h-9 rounded-lg ${config.bg} ${config.border} border flex items-center justify-center shrink-0 mt-0.5 sm:mt-0`}>
                            <CatIcon size={16} className={config.color} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-0.5">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isRtl ? '' : 'uppercase'} ${config.badge}`}>
                                {t(`categories.${exp.category}`, exp.category)}
                              </span>
                              {exp.clinic_id?.name && (
                                <span className="text-[11px] font-medium text-base-content/65 flex items-center gap-1 truncate max-w-[190px]">
                                  <Building2 size={10} className="shrink-0" />
                                  <span className="truncate">{exp.clinic_id.name}</span>
                                </span>
                              )}
                            </div>
                            <p className="text-sm font-semibold text-base-content break-words sm:truncate">
                              {exp.description || '—'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 ps-12 sm:ps-0 shrink-0">
                          <div className="text-start sm:text-end">
                            <p className="text-sm sm:text-base font-black text-error tabular-nums">
                              {(Number(exp.amount) || 0).toLocaleString(numberLocale)}{' '}
                              <span className="text-[10px] font-bold opacity-75">{t('common:currency')}</span>
                            </p>
                            <p className="text-[11px] text-base-content/60 font-medium flex items-center sm:justify-end gap-1 tabular-nums">
                              <CalendarDays size={10} className="shrink-0" />
                              <span>
                                {new Date(exp.date).toLocaleDateString(dateLocale, {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditModal(exp)}
                              className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center hover:bg-primary/20 transition-colors cursor-pointer"
                              title={t('actions.edit')}
                              aria-label={t('actions.edit')}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirm(exp._id)}
                              className="w-8 h-8 rounded-lg bg-error/10 text-error flex items-center justify-center hover:bg-error/20 transition-colors cursor-pointer"
                              title={t('actions.delete')}
                              aria-label={t('actions.delete')}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* View All Records Button */}
              {totalRecords > 0 && (
                <button
                  type="button"
                  onClick={() => navigate('/expenses/records')}
                  className="w-full flex items-center justify-center gap-2 px-6 py-4 border-t border-neutral-light text-sm font-bold text-error hover:bg-error/5 transition-colors group cursor-pointer"
                >
                  <span className="tabular-nums">{t('actions.viewAllRecordsCount', { count: totalRecords })}</span>
                  <ArrowRight size={16} className="rtl:rotate-180 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
                </button>
              )}
            </div>
          </div>
        );

        return canFinancial ? (
          expensesBody
        ) : (
          <TeaserBlurOverlay
            title={t('subscription:gates.expensesTeaserTitle')}
            description={t('subscription:gates.expensesTeaserDesc')}
            featureKey="allowFinancialAnalytics"
            requiredPlan="pro"
          >
            {expensesBody}
          </TeaserBlurOverlay>
        );
      })()}

      {/* Shared Add Expense Modal */}
      <AnimatePresence>
        {addModal && (
          <ExpenseFormModal
            clinics={clinics}
            onClose={() => setAddModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Shared Edit Expense Modal */}
      <AnimatePresence>
        {editModal && (
          <ExpenseFormModal
            clinics={clinics}
            expense={editModal}
            onClose={() => setEditModal(null)}
          />
        )}
      </AnimatePresence>

      {/* Delete Confirm Modal */}
      <AnimatePresence>
        {deleteConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteConfirm(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-pointer"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-base-100 rounded-2xl shadow-xl max-w-sm w-full z-10 border border-neutral-light p-6 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-error/10 flex items-center justify-center mx-auto mb-4">
                <Trash2 size={24} className="text-error" />
              </div>
              <h3 className="font-bold text-lg text-base-content mb-2">{t('actions.removeExpense')}</h3>
              <p className="text-sm text-base-content/70 mb-6">{t('messages.removeWarning')}</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 px-4 py-2.5 rounded-xl font-semibold hover:bg-base-200 transition-colors text-base-content/70 border border-neutral-light cursor-pointer"
                >
                  {t('common:actions.cancel')}
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => handleDelete(deleteConfirm)}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-error text-white font-semibold hover:bg-error/90 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {t('actions.removeConfirmBtn')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <MobileFAB
        icon={Plus}
        onClick={handleOpenAddExpense}
        label={t('actions.addExpense')}
        colorClass="bg-error text-white shadow-error/20"
      />
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  colorClass,
  loading,
  delay = 0,
  percentage = 0,
  currency = 'EGP',
  isRtl = false,
  numberLocale = 'en-US',
  active = false,
  onClick,
}) {
  const IconComp = icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
    >
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className="w-full text-start cursor-pointer block h-full"
      >
        <Card
          className={`relative overflow-hidden group hover:shadow-lg transition-all duration-300 bg-base-100 h-full ${
            active ? 'border-primary ring-2 ring-primary/25' : 'border-neutral-light hover:border-primary/40'
          }`}
        >
          <div className={`absolute top-0 end-0 w-24 h-24 -me-6 -mt-6 opacity-[0.04] group-hover:opacity-[0.09] transition-opacity duration-300 ${colorClass}`}>
            <IconComp size={96} />
          </div>

          <div className="relative z-10 flex flex-col h-full">
            <div className="flex items-start justify-between mb-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colorClass.replace('text-', 'bg-').replace(/\d+/, '500/15')}`}>
                <IconComp size={20} className={colorClass} />
              </div>
              <div className="flex items-center gap-1 bg-base-200 border border-neutral-light px-2 py-0.5 rounded-lg">
                <span className="text-[11px] font-black text-base-content/75 tabular-nums">{percentage}%</span>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <h3 className={`text-[11px] font-black text-base-content/65 mb-1 truncate ${isRtl ? '' : 'uppercase tracking-wider'}`}>
                {label}
              </h3>
              {loading ? (
                <div className="h-8 w-20 bg-base-200 rounded-lg animate-pulse" />
              ) : (
                <div className="flex items-baseline gap-1 tabular-nums flex-wrap">
                  <p className="text-xl sm:text-2xl font-black text-base-content tracking-tight">
                    {(Number(value) || 0).toLocaleString(numberLocale)}
                  </p>
                  <span className="text-[11px] font-bold text-base-content/60">{currency}</span>
                </div>
              )}
            </div>

            {!loading && (
              <div className="mt-3.5 w-full h-1.5 bg-base-200 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
                  transition={{ duration: 0.8, delay: delay + 0.15, ease: 'easeOut' }}
                  className={`h-full rounded-full ${colorClass.replace('text-', 'bg-')}`}
                />
              </div>
            )}
          </div>
        </Card>
      </button>
    </motion.div>
  );
}
