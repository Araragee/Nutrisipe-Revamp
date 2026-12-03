import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryFilters } from '@tanstack/react-query';
import { http } from './client';
import type { ApiResponse, Paginated, Post, UserBasic } from './types';

export interface RecipeComment {
  id: string;
  userId: string;
  content: string;
  imageUrl?: string | null;
  type?: string;
  createdAt: string;
  user: UserBasic;
  _count?: { replies: number };
}

type Rating = { id: string; rating: number };
type CommentChange =
  | { action: 'create'; content: string; parentId?: string }
  | { action: 'edit'; id: string; content: string }
  | { action: 'delete'; id: string };

export type ReportTarget = { type: 'POST'; postId: string } | { type: 'COMMENT'; commentId: string };
export type ReportReason = 'SPAM' | 'HARASSMENT' | 'INAPPROPRIATE_CONTENT' | 'MISINFORMATION' | 'COPYRIGHT' | 'OTHER';

export function useRecipeLike(postId: string) {
  const qc = useQueryClient();
  const queryKey = ['post', postId];
  const writeLike = (isLiked: boolean | undefined, likeCount: number) => {
    qc.setQueryData<Post>(queryKey, (post) => post && { ...post, isLiked, likeCount });
  };

  return useMutation({
    mutationFn: async (liked: boolean) => {
      const url = `/social/like/${postId}`;
      const response = await (liked
        ? http.post<ApiResponse<{ likeCount: number }>>(url)
        : http.delete<ApiResponse<{ likeCount: number }>>(url));
      return response.data.data.likeCount;
    },
    onMutate: async (liked) => {
      await qc.cancelQueries({ queryKey, exact: true });
      const previous = qc.getQueryData<Post>(queryKey);
      if (previous) writeLike(liked, Math.max(0, previous.likeCount + (liked ? 1 : -1)));
      return previous;
    },
    onError: (_, _liked, previous) => {
      if (previous) writeLike(previous.isLiked, previous.likeCount);
      void qc.invalidateQueries({ queryKey });
    },
    onSuccess: (count, liked) => {
      writeLike(liked, count);
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['feed'] });
      void qc.invalidateQueries({ queryKey: ['userPosts'] });
    },
  });
}

export function useRecipeRating(postId: string, userId?: string) {
  const qc = useQueryClient();
  const queryKey = ['recipeRating', postId, userId];
  const mine = useQuery({
    queryKey,
    enabled: !!userId,
    queryFn: ({ signal }) => http.get<ApiResponse<Rating | null>>(`/ratings/check/${postId}`, { signal }).then((r) => r.data.data),
  });
  const change = useMutation({
    mutationFn: async (input: { rating: number } | { removeId: string }) => {
      if ('rating' in input) {
        const { data } = await http.post<ApiResponse<Rating>>('/ratings', { postId, rating: input.rating });
        return data.data;
      }
      await http.delete(`/ratings/${input.removeId}`);
      return null;
    },
    onSuccess: async (rating) => {
      await qc.cancelQueries({ queryKey, exact: true });
      qc.setQueryData(queryKey, rating);
      void qc.invalidateQueries({ queryKey: ['feed'] });
      void qc.invalidateQueries({ queryKey: ['userPosts'] });
      await qc.invalidateQueries({ queryKey: ['post', postId] });
    },
  });

  return { mine, change };
}

export function useRecipeComments(postId: string, parentId?: string, userId?: string) {
  return useInfiniteQuery({
    queryKey: ['comments', postId, parentId ?? null, userId],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await http.get<Paginated<RecipeComment>>(`/comments/post/${postId}`, {
        params: { page: pageParam, limit: 20, parentId },
        signal,
      });
      return data;
    },
    getNextPageParam: ({ pagination }) => pagination.page < pagination.totalPages ? pagination.page + 1 : undefined,
  });
}

export function useRecipeCommentMutation(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CommentChange) => {
      switch (input.action) {
        case 'create': return http.post('/comments', { postId, content: input.content, parentId: input.parentId });
        case 'edit': return http.put(`/comments/${input.id}`, { content: input.content });
        case 'delete': return http.delete(`/comments/${input.id}`);
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comments', postId] }),
  });
}

export function useRecipeModeration() {
  const qc = useQueryClient();
  const report = useMutation({
    mutationFn: (report: ReportTarget & { reason: ReportReason }) => http.post('/reports', report),
  });
  const block = useMutation({
    mutationFn: (userId: string) => http.post(`/social/block/${userId}`),
    onSuccess: (_response, userId) => {
      for (const key of ['feed', 'comments', 'search', 'userPosts', 'blockedUsers']) {
        void qc.invalidateQueries({ queryKey: [key] });
      }
      const blockedPosts: QueryFilters = {
        queryKey: ['post'],
        predicate: (query) => (query.state.data as Post | undefined)?.userId === userId,
      };
      qc.removeQueries({ ...blockedPosts, type: 'inactive' });
      void qc.invalidateQueries({ ...blockedPosts, refetchType: 'none' });
    },
  });
  return { report, block };
}
