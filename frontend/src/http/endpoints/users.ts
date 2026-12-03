import type { Post } from '@/types/Post'
import { httpClient } from '../client'
import type { User, UserBasic } from '@/types/User'
import type { Activity } from '@/types/Activity'
import type { ApiResponse, PaginatedResponse } from '@/types/ApiResponse'

export const usersApi = {
  search: (query: string, page = 1, limit = 20) =>
    httpClient.get<PaginatedResponse<User>>('/users/search', {
      params: { q: query, page, limit },
    }),

  getSuggestions: (limit = 15) =>
    httpClient.get<ApiResponse<User[]>>('/users/suggestions', {
      params: { limit },
    }),

  getPopular: (limit = 12) =>
    httpClient.get<ApiResponse<Array<User & { postCount?: number }>>>('/users/popular', {
      params: { limit },
    }),

  getById: (id: string) => httpClient.get<ApiResponse<User>>(`/users/${id}`),

  getFollowers: (id: string, page = 1, limit = 20) =>
    httpClient.get<PaginatedResponse<UserBasic>>(`/users/${id}/followers`, {
      params: { page, limit },
    }),

  getFollowing: (id: string, page = 1, limit = 20) =>
    httpClient.get<PaginatedResponse<UserBasic>>(`/users/${id}/following`, {
      params: { page, limit },
    }),

  getActivity: (id: string, limit = 20) =>
    httpClient.get<ApiResponse<Activity[]>>(`/users/${id}/activity`, {
      params: { limit },
    }),

  updateProfile: (data: { displayName?: string; bio?: string; avatarUrl?: string }) =>
    httpClient.put<ApiResponse<User>>('/users/profile', data),

  getSavedPosts: (id: string, page = 1, limit = 20, recipeQuery?: string) =>
    httpClient.get<PaginatedResponse<Post>>(`/users/${id}/saved`, {
      params: { page, limit, recipeQuery },
    }),

  getLikedPosts: (id: string, page = 1, limit = 20) =>
    httpClient.get<PaginatedResponse<any>>(`/users/${id}/liked`, {
      params: { page, limit },
    }),

  deleteMe: () =>
    httpClient.delete<ApiResponse<{ scheduledAt: string; gracePeriodDays: number }>>('/users/me'),

  cancelDelete: () => httpClient.post<ApiResponse<void>>('/users/me/cancel-deletion'),
}
