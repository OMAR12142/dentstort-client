import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import i18n from '../i18n';
import {
  getExpenses,
  getExpenseSummary,
  createExpense,
  updateExpense,
  deleteExpense,
} from '../api/expenses';

// ── GET Expenses (paginated + filtered) ──────
export function useExpenses(filters = {}, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['expenses', filters],
    queryFn: () => getExpenses(filters),
    keepPreviousData: true,
    enabled,
  });
}

// ── GET Expense Summary ──────────────────────
export function useExpenseSummary(timeframe = 'monthly', clinicId, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['expenseSummary', timeframe, clinicId],
    queryFn: () =>
      getExpenseSummary({
        timeframe,
        ...(clinicId ? { clinic_id: clinicId } : {}),
      }),
    enabled,
  });
}

function invalidateExpenseDependents(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['expenses'] });
  queryClient.invalidateQueries({ queryKey: ['expenseSummary'] });
  queryClient.invalidateQueries({ queryKey: ['analytics'] });
  queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
  queryClient.invalidateQueries({ queryKey: ['earningsHistory'] });
}

// ── CREATE ───────────────────────────────────
export function useCreateExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createExpense,
    onSuccess: () => {
      toast.success(i18n.t('expenses:toast.created'));
      invalidateExpenseDependents(queryClient);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || i18n.t('expenses:toast.createError'));
    },
  });
}

// ── UPDATE ───────────────────────────────────
export function useUpdateExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateExpense,
    onSuccess: () => {
      toast.success(i18n.t('expenses:toast.updated'));
      invalidateExpenseDependents(queryClient);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || i18n.t('expenses:toast.updateError'));
    },
  });
}

// ── DELETE (soft) ────────────────────────────
export function useDeleteExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteExpense,
    onSuccess: () => {
      toast.success(i18n.t('expenses:toast.deleted'));
      invalidateExpenseDependents(queryClient);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || i18n.t('expenses:toast.deleteError'));
    },
  });
}
