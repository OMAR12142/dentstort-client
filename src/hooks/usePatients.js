import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import i18n from '../i18n';
import {
  getPatientsApi,
  getPatientByIdApi,
  createPatientApi,
  updatePatientApi,
  deletePatientApi,
  bulkImportPatientsApi,
} from '../api/patients';

export const usePatients = ({ page = 1, limit = 10, clinic_id = '', search = '', status = '', sortBy = '', dateFrom = '', dateTo = '' } = {}) =>
  useQuery({
    queryKey: ['patients', page, limit, clinic_id, search, status, sortBy, dateFrom, dateTo],
    queryFn: () => getPatientsApi({ page, limit, clinic_id, search, status, sortBy, dateFrom, dateTo }),
    placeholderData: (prev) => prev,
  });

export const usePatient = (id) =>
  useQuery({
    queryKey: ['patient', id],
    queryFn: () => getPatientByIdApi(id),
    enabled: !!id,
  });

export const useCreatePatient = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createPatientApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patients'] });
      qc.invalidateQueries({ queryKey: ['subscription'] });
    },
  });
};

export const useUpdatePatient = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updatePatientApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patients'] });
      qc.invalidateQueries({ queryKey: ['patient'] });
    },
  });
};

export const useDeletePatient = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deletePatientApi,
    onSuccess: () => {
      toast.success(i18n.t('patients:messages.patientDeleted'));
      qc.invalidateQueries({ queryKey: ['patients'] });
      qc.invalidateQueries({ queryKey: ['patient'] });
      qc.invalidateQueries({ queryKey: ['appointments'] });
      qc.invalidateQueries({ queryKey: ['subscription'] });
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || error.message || i18n.t('patients:messages.deleteFailed')
      );
      console.error('Delete Patient Error:', error);
    },
  });
};

export const useBulkImportPatients = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: bulkImportPatientsApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patients'] });
      qc.invalidateQueries({ queryKey: ['subscription'] });
    },
  });
};
