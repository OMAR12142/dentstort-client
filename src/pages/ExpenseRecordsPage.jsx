import { useState, useMemo } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  Filter,
  Pencil,
  Trash2,
  Loader2,
  Building2,
  CalendarDays,
  ChevronDown,
  ArrowLeft,
  Search,
  FileSpreadsheet,
  RotateCcw,
} from 'lucide-react';
import { useExpenses, useDeleteExpense } from '../hooks/useExpenses';
import { useClinics } from '../hooks/useClinics';
import { usePlan } from '../hooks/usePlan';
import { PlanLockPill, TeaserBlurOverlay } from '../components/subscription/PlanTeaserGate';
import ExpenseFormModal from '../components/expenses/ExpenseFormModal';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_CONFIG } from '../utils/expenseCategories';
import { generateExpensesCsvReport } from '../utils/exportReport';
import { toLocalDateString } from '../utils/dateUtils';
import SEO from '../components/common/SEO';

const TIMEFRAME_KEYS = ['monthly', 'yearly', 'all'];

const STARTER_RECORDS_TEASER = [
  {
    _id: 'tr-1',
    category: 'Material',
    description: 'Composite Resin & Bonding Refill',
    amount: 4200,
    date: new Date().toISOString(),
    clinic_id: { name: 'Maadi Dental Center' },
  },
  {
    _id: 'tr-2',
    category: 'Lab',
    description: 'Full Contour Zirconia Lab Case',
    amount: 3400,
    date: new Date().toISOString(),
    clinic_id: { name: 'Zamalek Smile Studio' },
  },
  {
    _id: 'tr-3',
    category: 'Salaries',
    description: 'Dental Assistant Monthly Shift Stipend',
    amount: 5500,
    date: new Date().toISOString(),
    clinic_id: { name: 'Maadi Dental Center' },
  },
];

export default function ExpenseRecordsPage() {
  const { t, i18n } = useTranslation(['expenses', 'common', 'analytics', 'subscription']);
  const isRtl = i18n.language?.startsWith('ar');
  const dateLocale = isRtl ? 'ar-EG' : 'en-GB';
  const monthHeaderLocale = isRtl ? 'ar-EG' : 'en-US';
  const numberLocale = isRtl ? 'ar-EG' : 'en-US';
  const navigate = useNavigate();
  const { can, openUpgradeModal } = usePlan();
  const canFinancial = can('allowFinancialAnalytics');
  const canExport = can('allowFinancialExports');

  const [timeframe, setTimeframe] = useState('all');
  const [filterClinic, setFilterClinic] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 100;

  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const { data: clinicsData } = useClinics();
  const clinics = Array.isArray(clinicsData) ? clinicsData : clinicsData?.clinics || [];

  const listFilters = useMemo(() => {
    const f = { page, limit };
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
  }, [page, filterClinic, filterCategory, timeframe]);

  const { data: expenseData, isLoading } = useExpenses(listFilters, { enabled: canFinancial });
  const { mutate: deleteExpenseFn, isPending: isDeleting } = useDeleteExpense();

  const pagination = canFinancial ? expenseData?.pagination || {} : {};
  const [collapsedMonths, setCollapsedMonths] = useState({});

  const toggleMonth = (key) =>
    setCollapsedMonths((prev) => ({ ...prev, [key]: !prev[key] }));

  const hasActiveFilters = Boolean(searchQuery.trim() || filterClinic || filterCategory || timeframe !== 'all');

  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterClinic('');
    setFilterCategory('');
    setTimeframe('all');
    setPage(1);
  };

  const filteredExpenses = useMemo(() => {
    const baseList = canFinancial ? expenseData?.expenses || [] : STARTER_RECORDS_TEASER;
    if (!searchQuery.trim()) return baseList;
    const q = searchQuery.toLowerCase();
    return baseList.filter(
      (exp) =>
        (exp.description || '').toLowerCase().includes(q) ||
        (exp.category || '').toLowerCase().includes(q) ||
        (exp.clinic_id?.name || '').toLowerCase().includes(q) ||
        String(exp.amount).includes(q),
    );
  }, [canFinancial, expenseData?.expenses, searchQuery]);

  const groupedExpenses = useMemo(() => {
    const groups = {};
    filteredExpenses.forEach((exp) => {
      const d = new Date(exp.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!groups[key]) {
        groups[key] = {
          key,
          label: d.toLocaleDateString(monthHeaderLocale, { month: 'long', year: 'numeric' }),
          month: d.getMonth(),
          year: d.getFullYear(),
          items: [],
          total: 0,
        };
      }
      groups[key].items.push(exp);
      groups[key].total += exp.amount || 0;
    });
    return Object.values(groups).sort((a, b) => b.key.localeCompare(a.key));
  }, [filteredExpenses, monthHeaderLocale]);

  const grandTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0),
    [filteredExpenses],
  );

  const handleDelete = (id) => {
    deleteExpenseFn(id, { onSuccess: () => setDeleteConfirm(null) });
  };

  const handleExportCsv = () => {
    if (!canFinancial) {
      openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowFinancialAnalytics' });
      return;
    }
    if (!canExport) {
      openUpgradeModal({ defaultPlan: 'elite', triggerFeature: 'allowFinancialExports' });
      return;
    }
    const categoryLabels = {};
    EXPENSE_CATEGORIES.forEach((c) => {
      categoryLabels[c] = t(`categories.${c}`);
    });
    generateExpensesCsvReport({
      expenses: filteredExpenses,
      periodLabel: t(`timeframe.${timeframe}`),
      totalAmount: grandTotal,
      isArabic: isRtl,
      currencyLabel: t('common:currency'),
      categoryLabels,
      labels: {
        csvSuccess: t('analytics:export.csvSuccess', isRtl ? 'تم تحميل ملف Excel / CSV بنجاح!' : 'CSV Report downloaded successfully!'),
        csvError: t('analytics:export.csvError', isRtl ? 'تعذر إنشاء ملف CSV.' : 'Failed to generate CSV report.'),
      },
    });
  };

  return (
    <div className="max-w-full overflow-x-hidden space-y-6">
      <SEO title={`${t('recordsTitle')} | DentStory`} />

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-neutral-light/50">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/expenses')}
              className="w-9 h-9 rounded-xl bg-base-200 border border-neutral-light flex items-center justify-center hover:bg-base-300 transition-colors cursor-pointer shrink-0"
              title={t('actions.backToExpenses')}
              aria-label={t('actions.backToExpenses')}
            >
              <ArrowLeft size={16} className="text-base-content/70 rtl:rotate-180" />
            </button>
            <div className="w-2 h-8 bg-error rounded-full shrink-0" />
            <h1 className={`text-2xl sm:text-3xl font-black text-base-content tracking-tight ${isRtl ? '' : 'uppercase italic'}`}>
              {t('recordsTitle')}
            </h1>
          </div>
          <p className="text-base-content/65 text-sm font-medium ms-14">
            {t('recordsSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {filteredExpenses.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-base-200 border border-neutral-light text-base-content text-xs sm:text-sm font-bold hover:border-primary/40 hover:text-primary transition-all cursor-pointer"
            >
              <FileSpreadsheet size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{t('analytics:actions.csvSpreadsheet')}</span>
              {!canExport && <PlanLockPill requiredPlan="elite" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (!canFinancial) {
                openUpgradeModal({ defaultPlan: 'pro', triggerFeature: 'allowFinancialAnalytics' });
                return;
              }
              setAddModal(true);
            }}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-error text-white text-xs sm:text-sm font-bold hover:bg-error/90 transition-all shadow-lg shadow-error/20 cursor-pointer"
          >
            <Plus size={16} />
            <span>{t('actions.addExpense')}</span>
            {!canFinancial && (
              <PlanLockPill requiredPlan="pro" className="bg-white/20 text-white border-white/30" />
            )}
          </button>
        </div>
      </div>

      {/* Filters + Search Bar */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 bg-base-200/70 p-2.5 rounded-2xl border border-neutral-light">
          <div className={`px-2.5 py-1 flex items-center gap-2 text-[10px] font-black text-base-content/60 sm:border-e border-neutral-light shrink-0 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
            <Filter size={12} />
            <span>{t('filters')}</span>
          </div>
          <div className="flex flex-wrap gap-2 items-center flex-1">
            <select
              value={timeframe}
              onChange={(e) => {
                setTimeframe(e.target.value);
                setPage(1);
              }}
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
              onChange={(e) => {
                setFilterClinic(e.target.value);
                setPage(1);
              }}
              className="select select-sm font-bold text-xs focus:ring-0 cursor-pointer bg-base-100 border border-neutral-light max-w-full sm:max-w-[180px]"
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
              onChange={(e) => {
                setFilterCategory(e.target.value);
                setPage(1);
              }}
              className="select select-sm font-bold text-xs focus:ring-0 cursor-pointer bg-base-100 border border-neutral-light"
            >
              <option value="">{t('filter.allCategories')}</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`categories.${cat}`)}
                </option>
              ))}
            </select>

            {/* Search */}
            <div className="relative flex-1 min-w-[180px]">
              <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-base-content/50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('search.placeholder')}
                className="w-full ps-9 pe-3 py-1.5 rounded-xl bg-base-100 border border-neutral-light text-xs font-medium text-base-content placeholder:text-base-content/45 focus:outline-none focus:ring-2 focus:ring-error/20 focus:border-error/40 transition-all"
              />
            </div>
          </div>
        </div>

        {/* Stats Strip */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 px-2 tabular-nums">
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-black text-base-content/55 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
              {t('common:labels.total')}
            </span>
            <span className="text-sm font-black text-error">
              {grandTotal.toLocaleString(numberLocale)}{' '}
              <span className="text-[10px] font-bold opacity-75">{t('common:currency')}</span>
            </span>
          </div>
          <div className="w-px h-4 bg-base-content/15" />
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-black text-base-content/55 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
              {t('stats.records')}
            </span>
            <span className="text-sm font-bold text-base-content/80">
              {filteredExpenses.length.toLocaleString(numberLocale)}
            </span>
          </div>
          <div className="w-px h-4 bg-base-content/15" />
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-black text-base-content/55 ${isRtl ? '' : 'uppercase tracking-widest'}`}>
              {t('stats.months')}
            </span>
            <span className="text-sm font-bold text-base-content/80">
              {groupedExpenses.length.toLocaleString(numberLocale)}
            </span>
          </div>
          {pagination.totalItems > limit && (
            <>
              <div className="w-px h-4 bg-base-content/15" />
              <span className="text-[11px] font-bold text-base-content/60">
                {t('stats.showing', { shown: filteredExpenses.length, total: pagination.totalItems })}
              </span>
            </>
          )}
        </div>
      </div>

      {(() => {
        const recordsBody = (
          <div className="bg-base-200 border border-neutral-light rounded-2xl overflow-hidden shadow-sm">
            {isLoading && canFinancial ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="animate-spin text-primary" size={28} />
              </div>
            ) : filteredExpenses.length === 0 ? (
              <div className="text-center py-16 px-4 bg-base-100/40">
                <div className="w-16 h-16 rounded-full bg-base-100 shadow-md border border-neutral-light flex items-center justify-center mx-auto mb-4">
                  <Search size={28} className="text-base-content/45" />
                </div>
                <h3 className="text-lg sm:text-xl font-black text-base-content tracking-tight mb-2">
                  {hasActiveFilters ? t('search.noMatch') : t('search.noRecords')}
                </h3>
                <p className="text-xs sm:text-sm font-medium text-base-content/65 max-w-sm mx-auto mb-6 leading-relaxed">
                  {searchQuery
                    ? t('search.noMatchDesc', { query: searchQuery })
                    : t('search.noRecordsDesc')}
                </p>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-content text-xs sm:text-sm font-bold hover:bg-primary/90 transition-all shadow-md cursor-pointer"
                  >
                    <RotateCcw size={15} />
                    <span>{t('actions.resetFilters', 'Reset Filters')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddModal(true)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-error text-white text-sm font-bold hover:bg-error/90 transition-all shadow-lg shadow-error/25 cursor-pointer"
                  >
                    <Plus size={18} />
                    <span>{t('search.addFirst')}</span>
                  </button>
                )}
              </div>
            ) : (
              <div>
                {groupedExpenses.map((group) => {
                  const isCollapsed = collapsedMonths[group.key];
                  return (
                    <div key={group.key}>
                      <button
                        type="button"
                        onClick={() => toggleMonth(group.key)}
                        className="w-full flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 sm:py-4 bg-primary/10 hover:bg-primary/15 transition-all cursor-pointer border-b border-primary/20 sticky top-0 z-[2] backdrop-blur-md"
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                            <CalendarDays size={16} className="text-primary" />
                          </div>
                          <span className="text-sm sm:text-base font-black text-primary tracking-tight truncate">
                            {group.label}
                          </span>
                          <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20 tabular-nums shrink-0">
                            {group.items.length} {group.items.length === 1 ? t('record') : t('records')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-sm sm:text-base font-black text-primary tabular-nums">
                            {group.total.toLocaleString(numberLocale)}{' '}
                            <span className="text-[11px] font-bold opacity-75">{t('common:currency')}</span>
                          </span>
                          <ChevronDown
                            size={18}
                            className={`text-primary/70 transition-transform duration-200 ${
                              isCollapsed ? '-rotate-90 rtl:rotate-90' : 'rotate-0'
                            }`}
                          />
                        </div>
                      </button>

                      <AnimatePresence initial={false}>
                        {!isCollapsed && (
                          <motion.div
                            key={`items-${group.key}`}
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: 'easeInOut' }}
                            className="overflow-hidden"
                          >
                            <div className="divide-y divide-neutral-light">
                              {group.items.map((exp) => {
                                const config = EXPENSE_CATEGORY_CONFIG[exp.category] || EXPENSE_CATEGORY_CONFIG.Other;
                                const CatIcon = config.icon;
                                return (
                                  <motion.div
                                    key={exp._id}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 py-4 hover:bg-base-100/60 transition-colors group"
                                  >
                                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                                      <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${config.bg} ${config.border} border flex items-center justify-center shrink-0 mt-0.5 sm:mt-0`}>
                                        <CatIcon size={17} className={config.color} />
                                      </div>

                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isRtl ? '' : 'uppercase'} ${config.badge}`}>
                                            {t(`categories.${exp.category}`, exp.category)}
                                          </span>
                                          {exp.clinic_id?.name && (
                                            <span className="text-[11px] font-medium text-base-content/65 flex items-center gap-1 truncate max-w-[200px]">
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
                                          <Pencil size={14} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setDeleteConfirm(exp._id)}
                                          className="w-8 h-8 rounded-lg bg-error/10 text-error flex items-center justify-center hover:bg-error/20 transition-colors cursor-pointer"
                                          title={t('actions.delete')}
                                          aria-label={t('actions.delete')}
                                        >
                                          <Trash2 size={14} />
                                        </button>
                                      </div>
                                    </div>
                                  </motion.div>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            )}

            {pagination.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-2 p-4 border-t border-neutral-light">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-neutral-light disabled:opacity-30 disabled:cursor-not-allowed hover:bg-base-100 transition-colors cursor-pointer"
                >
                  {t('pagination.prev')}
                </button>
                <div className="flex flex-wrap gap-1">
                  {[...Array(pagination.totalPages)].map((_, i) => (
                    <button
                      type="button"
                      key={i}
                      onClick={() => setPage(i + 1)}
                      className={`w-8 h-8 rounded-xl text-[11px] font-bold tabular-nums transition-all cursor-pointer ${
                        page === i + 1 ? 'bg-error text-white shadow-md' : 'text-base-content/65 hover:bg-base-100'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={page === pagination.totalPages}
                  onClick={() => setPage(page + 1)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-neutral-light disabled:opacity-30 disabled:cursor-not-allowed hover:bg-base-100 transition-colors cursor-pointer"
                >
                  {t('pagination.next')}
                </button>
              </div>
            )}
          </div>
        );

        return canFinancial ? (
          recordsBody
        ) : (
          <TeaserBlurOverlay
            title={t('subscription:gates.expensesTeaserTitle')}
            description={t('subscription:gates.expensesTeaserDesc')}
            featureKey="allowFinancialAnalytics"
            requiredPlan="pro"
          >
            {recordsBody}
          </TeaserBlurOverlay>
        );
      })()}

      <AnimatePresence>
        {addModal && (
          <ExpenseFormModal
            clinics={clinics}
            onClose={() => setAddModal(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editModal && (
          <ExpenseFormModal
            clinics={clinics}
            expense={editModal}
            onClose={() => setEditModal(null)}
          />
        )}
      </AnimatePresence>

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
    </div>
  );
}
