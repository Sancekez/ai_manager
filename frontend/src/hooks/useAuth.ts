import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { getMe } from '../api/auth.api';

export function useAuth() {
  const { user, isAuthenticated, setAuth, clearAuth, accessToken } = useAuthStore();

  const { isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const userData = await getMe();
      if (accessToken) {
        setAuth(userData, accessToken);
      }
      return userData;
    },
    enabled: isAuthenticated && !!accessToken,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  return {
    user,
    isLoading,
    isAuthenticated,
    clearAuth,
  };
}
