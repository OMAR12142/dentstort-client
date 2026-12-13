import { useState } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Receipt,
  X,
  Building2,
  CalendarDays,
  DollarSign,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useCreateExpense, useUpdateExpense } from '../../hooks/useExpenses';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_CONFIG } from '../../utils/expenseCategories';
import { toLocalDateString } from '../../utils/dateUtils';

function ExpenseFormInner({ clinics, expense, onClose }) {
  const { t } = useTranslation(['expenses', 'common']);
  const isEdit = Boolean(expense);
  const { mutate: createFn, isPending: isCreating } = useCreateExpense();
  const { mutate: updateFn, isPending: isUpdating } = useUpdateExpense();
  const isPending = isCreating || isUpdating;

  const [category, setCategory] = useState(() => expense?.category || '');
  const [amount, setAmount] = useState(() =>
    expense?.amount !== undefined && expense?.amount !== null ? String(expense.amount) : '',
  );
  const [description, setDescription] = useState(() => expense?.description || '');
  const [clinicId, setClinicId] = useState(
    () => expense?.clinic_id?._id || expense?.clinic_id || '',
  );
  const [date, setDate] = useState(() =>
    expense?.date ? toLocalDateString(expense.date) : toLocalDateString(new Date()),
  );
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!clinicId) return setError(t('validation.selectClinic'));
    if (!category) return setError(t('validation.selectCategory'));
    const numericAmount = Number(amount);
    if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      return setError(t('validation.validAmount'));
    }

    const payload = {
      clinic_id: clinicId,
      category,
      amount: numericAmount,
      description: description.trim(),
      date,
    };

    if (isEdit) {
      updateFn({ id: expense._id, data: payload }, { onSuccess: () => onClose() });
    } else {
      createFn(payload, { onSuccess: () => onClose() });
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-pointer"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 20 }}
        className="relative bg-base-100 rounded-t-3xl sm:rounded-2xl shadow-xl max-w-md w-full z-10 border border-neutral-light overflow-hidden max-h-[92dvh] flex flex-col"
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-neutral-light shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-error/10 flex items-center justify-center">
              <Receipt size={18} className="text-error" />
            </div>
            <h2 className="text-lg font-bold text-base-content">
              {isEdit ? t('editExpense') : t('addExpense')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-base-200 transition-colors text-base-content/60 hover:text-base-content cursor-pointer"
            aria-label={t('common:actions.cancel')}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          <div className="space-y-1.5">
            <label className="text-sm font-bold text-base-content flex items-center gap-2">
              <Building2 size={14} className="text-primary" /> {t('form.clinic')}
            </label>
            <select
              value={clinicId}
              onChange={(e) => setClinicId(e.target.value)}
              className="w-full bg-base-200 border border-neutral-light rounded-xl py-3 px-4 text-sm text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            >
              <option value="">{t('form.selectClinic')}</option>
              {clinics.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-base-content">{t('form.category')}</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {EXPENSE_CATEGORIES.map((cat) => {
                const config = EXPENSE_CATEGORY_CONFIG[cat];
                const CatIcon = config.icon;
                const isSelected = category === cat;
                return (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-xs font-bold cursor-pointer ${
                      isSelected
                        ? `${config.bg} ${config.border} ${config.color} ring-2 ring-offset-1 ring-offset-base-100 ${config.border.replace('border-', 'ring-')}`
                        : 'border-neutral-light text-base-content/65 hover:border-primary/40 hover:text-base-content'
                    }`}
                  >
                    <CatIcon size={20} />
                    <span>{t(`categories.${cat}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-base-content flex items-center gap-2">
                <DollarSign size={14} className="text-error" /> {t('form.amount')}
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  min="0.01"
                  step="0.01"
                  dir="ltr"
                  className="w-full bg-base-200 border border-neutral-light rounded-xl py-3 ps-14 pe-4 text-lg font-black tabular-nums text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
                <span className="absolute start-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-base-content/55">
                  {t('common:currency')}
                </span>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-base-content flex items-center gap-2">
                <CalendarDays size={14} className="text-amber-500" /> {t('form.date')}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                dir="ltr"
                className="w-full bg-base-200 border border-neutral-light rounded-xl py-3 px-4 text-sm font-medium tabular-nums text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all h-[52px]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-base-content">
              {t('form.description')}{' '}
              <span className="text-base-content/50 font-medium">{t('form.optional')}</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder={t('form.descriptionPlaceholder')}
              className="w-full bg-base-200 border border-neutral-light rounded-xl py-3 px-4 text-sm text-base-content focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-error text-xs font-bold bg-error/10 border border-error/20 p-3 rounded-xl">
              <AlertCircle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 rounded-xl font-bold text-sm hover:bg-base-200 transition-colors text-base-content/70 border border-neutral-light cursor-pointer"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 px-4 py-3 rounded-xl bg-error text-white font-bold text-sm hover:bg-error/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-error/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isPending ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle2 size={16} />}
              <span>{isEdit ? t('form.update') : t('form.submit')}</span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

export default function ExpenseFormModal({ clinics = [], expense = null, onClose }) {
  const modalKey = expense?._id || 'new-expense';
  return <ExpenseFormInner key={modalKey} clinics={clinics} expense={expense} onClose={onClose} />;
}
