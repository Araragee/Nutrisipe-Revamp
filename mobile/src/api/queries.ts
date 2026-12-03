import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from './client';
import type { ApiResponse, AuthResponse, GroceryList, MealPlan, MealSlot, Paginated, Post, User, UserBasic } from './types';
import { useAuth } from '../stores/auth';
import { useSocial } from '../stores/ui';

// Endpoints mirror frontend/src/http/endpoints/*.

export const authApi = {
  login: (email: string, password: string) => http.post<ApiResponse<AuthResponse>>('/auth/login', { email, password }).then((r) => r.data.data),
  register: (d: { username: string; email: string; password: string; displayName: string }) =>
    http.post<ApiResponse<AuthResponse>>('/auth/register', d).then((r) => r.data.data),
  me: () => http.get<ApiResponse<User>>('/auth/me').then((r) => r.data.data),
  logout: () => http.post('/auth/logout').catch(() => {}),
};

export type FeedScope = 'forYou' | 'following' | 'trending';

const feedFetchers: Record<FeedScope, () => Promise<Post[]>> = {
  // recommendations is the only feed endpoint that embeds recipe nutrition (for the kcal/protein pills)
  forYou: () => http.get<Paginated<Post>>('/posts/recommendations', { params: { page: 1, limit: 40 } }).then((r) => r.data.data),
  following: () => http.get<Paginated<Post>>('/posts/following', { params: { page: 1, limit: 40 } }).then((r) => r.data.data),
  trending: () => http.get<ApiResponse<Post[]>>('/search/trending', { params: { period: 'week', limit: 40 } }).then((r) => r.data.data),
};

export const useFeed = (scope: FeedScope) => useQuery({ queryKey: ['feed', scope], queryFn: feedFetchers[scope] });

export const usePost = (id?: string) =>
  useQuery({ queryKey: ['post', id], enabled: !!id, queryFn: () => http.get<ApiResponse<Post>>(`/posts/${id}`).then((r) => r.data.data) });

export const useTrendingTags = () =>
  useQuery({ queryKey: ['trendingTags'], queryFn: () => http.get<ApiResponse<{ name: string; count: number }[]>>('/search/trending-tags', { params: { limit: 8 } }).then((r) => r.data.data) });

export type SearchType = 'all' | 'recipes' | 'people' | 'pantry';

export const useSearch = (q: string, type: SearchType) =>
  useQuery({
    queryKey: ['search', type, q],
    enabled: q.trim().length >= 2,
    queryFn: async (): Promise<{ posts: Post[]; users: UserBasic[] }> => {
      if (type === 'pantry') {
        const r = await http.get<Paginated<Post>>('/posts/search', { params: { q: '', ingredients: q, limit: 30 } });
        return { posts: r.data.data, users: [] };
      }
      const apiType = type === 'people' ? 'users' : type === 'recipes' ? 'posts' : 'all';
      const r = await http.get<ApiResponse<{ posts?: Post[]; users?: UserBasic[] }>>('/search', { params: { q, type: apiType, limit: 30 } });
      return { posts: r.data.data.posts ?? [], users: r.data.data.users ?? [] };
    },
  });

export type ProfileTab = 'recipes' | 'saved' | 'liked';
export const useUserPosts = (userId: string | undefined, tab: ProfileTab) =>
  useQuery({
    queryKey: ['userPosts', userId, tab],
    enabled: !!userId,
    queryFn: async () => {
      const url = { recipes: `/posts/user/${userId}`, saved: `/users/${userId}/saved`, liked: `/users/${userId}/liked` }[tab];
      const r = await http.get<Paginated<Post>>(url, { params: { page: 1, limit: 40 } });
      return { posts: r.data.data, total: r.data.pagination?.total ?? r.data.data.length };
    },
  });

export const usePlans = (from: string, to: string) =>
  useQuery({ queryKey: ['plans', from, to], queryFn: () => http.get<ApiResponse<MealPlan[]>>('/meal-plans', { params: { from, to } }).then((r) => r.data.data) });

export const useGrocery = (from: string, to: string) =>
  useQuery({ queryKey: ['grocery', from, to], queryFn: () => http.get<ApiResponse<GroceryList>>('/meal-plans/grocery', { params: { from, to } }).then((r) => r.data.data) });

export function usePlanMutations() {
  const qc = useQueryClient();
  const settle = () => { qc.invalidateQueries({ queryKey: ['plans'] }); qc.invalidateQueries({ queryKey: ['grocery'] }); };
  const add = useMutation({
    mutationFn: (d: { postId: string; date: string; slot: MealSlot; servings?: number }) => http.post('/meal-plans', d),
    onSettled: settle,
  });
  const remove = useMutation({
    mutationFn: (ids: string[]) => Promise.all(ids.map((id) => http.delete(`/meal-plans/${id}`))),
    // optimistic: drop the rows from every cached week
    onMutate: (ids) => qc.setQueriesData<MealPlan[]>({ queryKey: ['plans'] }, (old) => old?.filter((p) => !ids.includes(p.id))),
    onSettled: settle,
  });
  return { add, remove };
}

/** Saved flag with optimistic override. */
export function useSaved(post?: Post) {
  const override = useSocial((s) => (post ? s.saved[post.id] : undefined));
  const setSaved = useSocial((s) => s.setSaved);
  const qc = useQueryClient();
  const saved = override ?? !!post?.isSaved;
  const toggle = async () => {
    if (!post) return;
    const next = !saved;
    setSaved(post.id, next);
    try {
      await (next ? http.post(`/social/save/${post.id}`) : http.delete(`/social/save/${post.id}`));
      qc.invalidateQueries({ queryKey: ['userPosts'] });
    } catch {
      setSaved(post.id, !next);
    }
  };
  return [saved, toggle] as const;
}

export function useFollowing(user: UserBasic) {
  const override = useSocial((s) => s.following[user.id]);
  const setFollowing = useSocial((s) => s.setFollowing);
  const following = override ?? !!user.isFollowing;
  const toggle = async () => {
    const next = !following;
    setFollowing(user.id, next);
    try {
      await (next ? http.post(`/social/follow/${user.id}`) : http.delete(`/social/follow/${user.id}`));
    } catch {
      setFollowing(user.id, !next);
    }
  };
  return [following, toggle] as const;
}

export const useMe = () => useAuth((s) => s.user);
