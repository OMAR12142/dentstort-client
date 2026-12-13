import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import i18n from '../i18n';
import {
  getSessionsByPatientApi,
  getUpcomingAppointmentsApi,
  createSessionApi,
  updateSessionApi,
  deleteSessionApi,
  getSessionsByDateApi,
} from '../api/sessions';

export const useSessions = (patientId, page = 1, limit = 10) =>
  useQuery({
    queryKey: ['sessions', patientId, page, limit],
    queryFn: () => getSessionsByPatientApi(patientId, page, limit),
    enabled: !!patientId,
  });

export const useUpcomingAppointments = () =>
  useQuery({
    queryKey: ['appointments', 'upcoming'],
    queryFn: getUpcomingAppointmentsApi,
  });

export const useCreateSession = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createSessionApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sessions'] });
      qc.invalidateQueries({ queryKey: ['patients'] });
      qc.invalidateQueries({ queryKey: ['patient'] });
      qc.invalidateQueries({ queryKey: ['appointments'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['mediaLibrary'] });
      qc.invalidateQueries({ queryKey: ['subscription'] });
    },
  });
};

export const useUpdateSession = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateSessionApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sessions'] });
      qc.invalidateQueries({ queryKey: ['patients'] });
      qc.invalidateQueries({ queryKey: ['patient'] });
      qc.invalidateQueries({ queryKey: ['appointments'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['mediaLibrary'] });
      qc.invalidateQueries({ queryKey: ['subscription'] });
    },
  });
};

export const useDeleteSession = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteSessionApi,
    onSuccess: () => {
      toast.success(i18n.t('sessions:messages.sessionDeleted'));
      qc.invalidateQueries({ queryKey: ['sessions'] });
      qc.invalidateQueries({ queryKey: ['patients'] });
      qc.invalidateQueries({ queryKey: ['patient'] });
      qc.invalidateQueries({ queryKey: ['appointments'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['mediaLibrary'] });
      qc.invalidateQueries({ queryKey: ['subscription'] });
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || error.message || i18n.t('sessions:messages.deleteFailed')
      );
    },
  });
};

export const useSessionsByDate = (date) =>
  useQuery({
    queryKey: ['sessions', 'by-date', date],
    queryFn: () => getSessionsByDateApi(date),
    enabled: !!date,
  });
