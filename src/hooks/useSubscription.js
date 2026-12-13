import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getPlanCatalogApi,
  getMySubscriptionApi,
  requestActivationApi,
  cancelActivationRequestApi,
} from '../api/subscription';
import { useAuthStore } from '../store/authStore';

export const usePlanCatalog = () =>
  useQuery({
    queryKey: ['subscription', 'plans'],
    queryFn: getPlanCatalogApi,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

export const useMySubscription = (enabled = true) => {
  const token = useAuthStore((s) => s.accessToken);
  const updateSubscriptionState = useAuthStore((s) => s.updateSubscriptionState);

  return useQuery({
    queryKey: ['subscription', 'me'],
    queryFn: async () => {
      const data = await getMySubscriptionApi();
      if (data?.subscription || data?.planSummary) {
        updateSubscriptionState({
          subscription: data.subscription,
          planSummary: data.planSummary,
        });
      }
      return data;
    },
    enabled: Boolean(enabled && token),
    staleTime: 60 * 1000,
  });
};

export const useRequestActivation = () => {
  const updateSubscriptionState = useAuthStore((s) => s.updateSubscriptionState);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: requestActivationApi,
    onSuccess: (data) => {
      updateSubscriptionState({
        subscription: data.subscription,
        planSummary: data.planSummary,
      });
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
    },
  });
};

export const useCancelActivationRequest = () => {
  const updateSubscriptionState = useAuthStore((s) => s.updateSubscriptionState);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cancelActivationRequestApi,
    onSuccess: (data) => {
      updateSubscriptionState({
        subscription: data.subscription,
        planSummary: data.planSummary,
      });
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
    },
  });
};
