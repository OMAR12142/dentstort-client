import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getAdminStatsApi,
  getAdminDentistsApi,
  getRevenueStatsApi,
  getDentistProfileApi,
  updateDentistByAdminApi,
  deleteDentistCascadeApi,
  toggleDentistStatusApi,
  resetDentistPasswordApi,
  getAdminAnnouncementsApi,
  createAnnouncementApi,
  toggleAnnouncementApi,
  deleteAnnouncementApi,
  getActiveAnnouncementApi,
  impersonateDentistApi,
  togglePortfolioStatusApi,
  updateDentistSubscriptionApi,
  seedFoundingDoctorsApi,
} from '../api/admin';

/**
 * Fetch platform-wide statistics (total dentists, sessions, insurance distribution).
 */
export const useAdminStats = () =>
  useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: getAdminStatsApi,
  });

/**
 * Fetch platform revenue stats (global totals, monthly chart, leaderboard).
 */
export const useRevenueStats = () =>
  useQuery({
    queryKey: ['admin', 'revenue'],
    queryFn: getRevenueStatsApi,
  });

/**
 * Fetch all dentists with optional search and pagination.
 */
export const useAdminDentists = (filters = {}) =>
  useQuery({
    queryKey: ['admin', 'dentists', filters],
    queryFn: () => getAdminDentistsApi(filters),
    keepPreviousData: true,
  });

/**
 * Fetch a single dentist's full profile (drill-down).
 */
export const useDentistProfile = (id) =>
  useQuery({
    queryKey: ['admin', 'dentist', id],
    queryFn: () => getDentistProfileApi(id),
    enabled: !!id,
  });

/**
 * Update a dentist's profile fields and portfolio slug.
 */
export const useUpdateDentistByAdmin = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateDentistByAdminApi,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'dentists'] });
      if (variables?.id) {
        queryClient.invalidateQueries({ queryKey: ['admin', 'dentist', variables.id] });
      }
      queryClient.invalidateQueries({ queryKey: ['publicPortfolio'] });
      queryClient.invalidateQueries({ queryKey: ['publicCase'] });
    },
  });
};

/**
 * Permanently delete a dentist and all associated data & Cloudinary media.
 */
export const useDeleteDentistCascade = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteDentistCascadeApi,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'dentists'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'revenue'] });
      queryClient.removeQueries({ queryKey: ['admin', 'dentist', id] });
      queryClient.invalidateQueries({ queryKey: ['publicPortfolio'] });
      queryClient.invalidateQueries({ queryKey: ['publicCase'] });
    },
  });
};

/**
 * Toggle a dentist's status between 'active' and 'suspended'.
 */
export const useToggleDentistStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: toggleDentistStatusApi,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'dentists'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dentist', id] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['publicPortfolio'] });
      queryClient.invalidateQueries({ queryKey: ['publicCase'] });
    },
  });
};

/**
 * Force a password reset for a dentist (generates new temporary password).
 */
export const useResetDentistPassword = () => {
  return useMutation({
    mutationFn: resetDentistPasswordApi,
  });
};

/**
 * Impersonate a dentist (Shadow Access).
 */
export const useImpersonateDentist = () => {
  return useMutation({
    mutationFn: impersonateDentistApi,
  });
};

/**
 * Toggle a dentist's portfolio suspension status.
 */
export const useTogglePortfolioStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: togglePortfolioStatusApi,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'dentist', id] });
      queryClient.invalidateQueries({ queryKey: ['publicPortfolio'] });
      queryClient.invalidateQueries({ queryKey: ['publicCase'] });
    },
  });
};

/**
 * Fetch all announcements for admin view.
 */
export const useAdminAnnouncements = () =>
  useQuery({
    queryKey: ['admin', 'announcements'],
    queryFn: getAdminAnnouncementsApi,
  });

/**
 * Create a new announcement.
 */
export const useCreateAnnouncement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAnnouncementApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    },
  });
};

/**
 * Toggle announcement isActive state.
 */
export const useToggleAnnouncement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: toggleAnnouncementApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
      queryClient.invalidateQueries({ queryKey: ['announcement', 'active'] });
    },
  });
};

/**
 * Delete an announcement.
 */
export const useDeleteAnnouncement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAnnouncementApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    },
  });
};

/**
 * Public/Auth: Get the single active announcement to show to the dentist.
 */
export const useActiveAnnouncement = () =>
  useQuery({
    queryKey: ['announcement', 'active'],
    queryFn: getActiveAnnouncementApi,
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });

/**
 * Update a dentist's subscription (activate, extend, lifetime founding grant, or downgrade to starter).
 */
export const useUpdateDentistSubscription = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateDentistSubscriptionApi,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'dentists'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      if (variables?.id) {
        queryClient.invalidateQueries({ queryKey: ['admin', 'dentist', variables.id] });
      }
      queryClient.invalidateQueries({ queryKey: ['publicPortfolio'] });
      queryClient.invalidateQueries({ queryKey: ['publicCase'] });
    },
  });
};

/**
 * Verify & seed the 4 featured showcase doctors as Lifetime Founding Elite members.
 */
export const useSeedFoundingDoctors = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: seedFoundingDoctorsApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'dentists'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['publicPortfolio'] });
    },
  });
};
