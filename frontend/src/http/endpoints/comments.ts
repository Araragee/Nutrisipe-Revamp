import { httpClient } from '../client'
import type { Comment } from '@/types/Comment'
import type { PaginatedResponse, ApiResponse } from '@/types/ApiResponse'

export const commentsApi = {
  getByPost: (postId: string, page = 1, limit = 20, parentId?: string) =>
    httpClient.get<PaginatedResponse<Comment>>(`/comments/post/${postId}`, {
      params: { page, limit, parentId },
    }),

  create: (data: { postId: string; content: string; parentId?: string }) =>
    httpClient.post<ApiResponse<Comment>>('/comments', data),

  createCookedPhoto: (postId: string, content: string, photo: File) => {
    const form = new FormData()
    form.append('postId', postId)
    form.append('content', content)
    form.append('photo', photo)
    return httpClient.post<ApiResponse<Comment>>('/comments/cooked', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
      skipErrorToast: true,
    })
  },

  update: (id: string, content: string) =>
    httpClient.put<ApiResponse<Comment>>(`/comments/${id}`, { content }),

  delete: (id: string) =>
    httpClient.delete<ApiResponse<void>>(`/comments/${id}`),
}
