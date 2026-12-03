import { httpClient } from '../client'
import type { Recipe } from '@/types/Recipe'
import type { Post } from '@/types/Post'
import type { PaginatedResponse, ApiResponse } from '@/types/ApiResponse'

type PostInput = Omit<Partial<Post>, 'recipe'> & {
  recipe?: Omit<Recipe, 'id' | 'postId' | 'createdAt' | 'updatedAt'>
}

export const postsApi = {
  getFeed: (page = 1, limit = 20) =>
    httpClient.get<PaginatedResponse<Post>>('/posts/feed', {
      params: { page, limit },
    }),

  getFollowingFeed: (page = 1, limit = 20) =>
    httpClient.get<PaginatedResponse<Post>>('/posts/following', {
      params: { page, limit },
    }),

  getById: (id: string) => httpClient.get<ApiResponse<Post>>(`/posts/${id}`),

  getByUser: (userId: string, page = 1, limit = 20) =>
    httpClient.get<PaginatedResponse<Post>>(`/posts/user/${userId}`, {
      params: { page, limit },
    }),

  create: (data: PostInput) => httpClient.post<ApiResponse<Post>>('/posts', data),

  update: (id: string, data: PostInput) =>
    httpClient.put<ApiResponse<Post>>(`/posts/${id}`, data),

  delete: (id: string) =>
    httpClient.delete<ApiResponse<void>>(`/posts/${id}`),

  getRelated: (id: string) =>
    httpClient.get<ApiResponse<Post[]>>(`/posts/${id}/related`),

  search: (query: string, page = 1, limit = 20, filters: { ingredients?: string; difficulty?: string } = {}) =>
    httpClient.get<PaginatedResponse<Post>>('/posts/search', {
      params: { q: query, page, limit, ...filters },
    }),

  getByTag: (tag: string, page = 1, limit = 20) =>
    httpClient.get<PaginatedResponse<Post>>(`/posts/tags/${tag}`, {
      params: { page, limit },
    }),

  getRecommendations: (page = 1, limit = 20) =>
    httpClient.get<PaginatedResponse<Post>>('/posts/recommendations', {
      params: { page, limit },
    }),
}
