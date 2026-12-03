import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { forgetRevokedSession, setSessionToken } from '../stores/auth';
import { http } from './client';
import type { ApiResponse, UserBasic } from './types';

type ScheduledDeletion = { scheduledAt: string; gracePeriodDays: number };

async function revokeSession<T>(request: Promise<{ data: T }>) {
  const response = await request;
  await forgetRevokedSession();
  return response.data;
}

export const accountApi = {
  logout: async () => {
    await http.post('/auth/logout');
    await setSessionToken(null);
  },
  logoutAll: () => revokeSession(http.post('/auth/logout-all')),
  deleteMe: () => revokeSession(http.delete<ApiResponse<ScheduledDeletion>>('/users/me')).then((r) => r.data),
};

const blockedUsersKey = ['blockedUsers'];

export function useBlockedUsers(enabled: boolean) {
  return useQuery({
    queryKey: blockedUsersKey,
    enabled,
    queryFn: () => http.get<ApiResponse<UserBasic[]>>('/social/blocked').then((r) => r.data.data),
  });
}

export function useUnblockUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => http.delete(`/social/block/${encodeURIComponent(userId)}`),
    onSuccess: (_result, userId) => {
      qc.setQueryData<UserBasic[]>(blockedUsersKey, (users) => users?.filter((user) => user.id !== userId));
      for (const key of ['blockedUsers', 'feed', 'search', 'post', 'comments']) {
        void qc.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}
