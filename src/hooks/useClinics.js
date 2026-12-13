import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import i18n from '../i18n';
import { getClinicsApi, createClinicApi, updateClinicApi, deleteClinicApi } from '../api/clinics';

export const useClinics = () =>
  useQuery({
    queryKey: ['clinics'],
    queryFn: getClinicsApi,
  });

export const useCreateClinic = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createClinicApi,
    onSuccess: () => {
      toast.success(i18n.t('clinics:toast.created'));
      qc.invalidateQueries({ queryKey: ['clinics'] });
    },
  });
};

export const useUpdateClinic = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateClinicApi,
    onSuccess: () => {
      toast.success(i18n.t('clinics:toast.updated'));
      qc.invalidateQueries({ queryKey: ['clinics'] });
    },
  });
};

export const useDeleteClinic = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteClinicApi,
    onSuccess: () => {
      toast.success(i18n.t('clinics:delete.success'));
      qc.invalidateQueries({ queryKey: ['clinics'] });
      qc.invalidateQueries({ queryKey: ['fixedSalaries'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || error.message || i18n.t('clinics:delete.error'));
    },
  });
};
