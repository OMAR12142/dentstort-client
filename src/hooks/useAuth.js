import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { loginApi, registerApi, logoutApi, updateProfileApi, updatePasswordApi, uploadPhotoApi, removePhotoApi, googleLoginApi } from '../api/auth';
import { clearUserQueryCache } from '../api/queryClient';
import { useAuthStore } from '../store/authStore';
import { useUpgradeModalStore } from '../store/upgradeModalStore';

function consumePendingUpgrade() {
  try {
    const raw = sessionStorage.getItem('dentstory_pending_upgrade');
    if (!raw) return null;
    sessionStorage.removeItem('dentstory_pending_upgrade');
    const parsed = JSON.parse(raw);
    if (parsed && (parsed.plan === 'pro' || parsed.plan === 'elite')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function handlePostAuthNavigation(user, navigate, { checkClaimedPortfolio = false } = {}) {
  if (user.role === 'admin') {
    navigate('/admin');
    return;
  }

  const pendingUpgrade = consumePendingUpgrade();
  if (pendingUpgrade) {
    navigate('/dashboard');
    setTimeout(() => {
      useUpgradeModalStore.getState().openUpgradeModal({
        defaultPlan: pendingUpgrade.plan,
        defaultCycle: pendingUpgrade.cycle || 'annual',
      });
    }, 150);
    return;
  }

  if (checkClaimedPortfolio) {
    try {
      const claimed = sessionStorage.getItem('dentstory_claimed_portfolio');
      if (claimed) {
        navigate('/portfolio/manage');
        return;
      }
    } catch {
      // ignore
    }
  }

  navigate('/dashboard');
}

export const useLogin = () => {
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: loginApi,
    onSuccess: (data) => {
      const { accessToken, ...user } = data;
      setAuth(user, accessToken);
      clearUserQueryCache(queryClient);
      handlePostAuthNavigation(user, navigate, { checkClaimedPortfolio: false });
    },
  });
};

export const useGoogleLogin = () => {
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: googleLoginApi,
    onSuccess: (data) => {
      const { accessToken, ...user } = data;
      setAuth(user, accessToken);
      clearUserQueryCache(queryClient);
      handlePostAuthNavigation(user, navigate, { checkClaimedPortfolio: true });
    },
  });
};

export const useRegister = () => {
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: registerApi,
    onSuccess: (data) => {
      const { accessToken, ...user } = data;
      setAuth(user, accessToken);
      clearUserQueryCache(queryClient);
      handlePostAuthNavigation(user, navigate, { checkClaimedPortfolio: true });
    },
  });
};

export const useLogout = () => {
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logoutApi,
    onSettled: () => {
      logout();
      clearUserQueryCache(queryClient);
      navigate('/login');
    },
  });
};

export const useUpdateProfile = () => {
  const updateUser = useAuthStore((s) => s.updateUser);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateProfileApi,
    onSuccess: (updatedUser) => {
      updateUser(updatedUser);
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });
};

export const useUpdatePassword = () => {
  return useMutation({
    mutationFn: updatePasswordApi,
  });
};

export const useUploadPhoto = () => {
  const updateUser = useAuthStore((s) => s.updateUser);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: uploadPhotoApi,
    onSuccess: (updatedUser) => {
      updateUser(updatedUser);
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });
};

export const useRemovePhoto = () => {
  const updateUser = useAuthStore((s) => s.updateUser);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: removePhotoApi,
    onSuccess: () => {
      const currentUser = useAuthStore.getState().user;
      updateUser({ ...currentUser, profilePhoto: { url: '', publicId: '' } });
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });
};

