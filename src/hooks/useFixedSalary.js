import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import i18n from '../i18n';
import {
  getFixedSalaries,
  createFixedSalary,
  updateFixedSalary,
  deleteFixedSalary,
} from '../api/fixedSalary';

// ── GET ──────────────────────────────────────────
export function useFixedSalaries({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['fixedSalaries'],
    queryFn: getFixedSalaries,
    enabled,
  });
}

// ── CREATE ───────────────────────────────────────
export function useCreateFixedSalary() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createFixedSalary,
    onSuccess: () => {
      toast.success(i18n.t('clinics:fixedSalaryToast.created'));
      queryClient.invalidateQueries({ queryKey: ['fixedSalaries'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || i18n.t('clinics:fixedSalaryToast.createError'));
    },
  });
}

// ── UPDATE ───────────────────────────────────────
export function useUpdateFixedSalary() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateFixedSalary,
    onSuccess: () => {
      toast.success(i18n.t('clinics:fixedSalaryToast.updated'));
      queryClient.invalidateQueries({ queryKey: ['fixedSalaries'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || i18n.t('clinics:fixedSalaryToast.updateError'));
    },
  });
}

// ── DELETE ───────────────────────────────────────
export function useDeleteFixedSalary() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteFixedSalary,
    onSuccess: () => {
      toast.success(i18n.t('clinics:fixedSalaryToast.deleted'));
      queryClient.invalidateQueries({ queryKey: ['fixedSalaries'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || i18n.t('clinics:fixedSalaryToast.deleteError'));
    },
  });
}
