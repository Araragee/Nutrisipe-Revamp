import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from './client';
import type { AdminUser, ApiResponse, Ingredient, Paginated, Post, RecipeIngredient, Role, User } from './types';

// ---- ingredients (read: everyone; write: admin) ----
export type IngredientInput = Omit<Ingredient, 'id'>;

export function useIngredients(search: string) {
  return useQuery({
    queryKey: ['ingredients', search],
    queryFn: () => http.get<Paginated<Ingredient>>('/ingredients', { params: { search: search || undefined, limit: 40 } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
}

export function useSaveIngredient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: IngredientInput & { id?: string }) =>
      id ? http.put(`/ingredients/${id}`, body) : http.post('/ingredients', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ingredients'] }),
  });
}

export function useDeleteIngredient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => http.delete(`/ingredients/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ingredients'] }),
  });
}

// ---- user management (admin) ----
export function useAdminUsers(search: string) {
  return useQuery({
    queryKey: ['adminUsers', search],
    queryFn: () => http.get<{ data: AdminUser[]; pagination: { total: number } }>('/admin/users', { params: { search: search || undefined, limit: 50 } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
}

export function useUserAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { id: string; role: Role } | { id: string; ban: string } | { id: string; unban: true }) =>
      'role' in a ? http.put(`/admin/users/${a.id}/role`, { role: a.role })
        : 'ban' in a ? http.post(`/admin/users/${a.id}/ban`, { reason: a.ban })
          : http.post(`/admin/users/${a.id}/unban`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['adminUsers'] }),
  });
}

// ---- own account / content ----
export const updateProfile = (body: { displayName: string; bio: string; avatarUrl: string }) =>
  http.put<ApiResponse<User>>('/users/profile', body).then((r) => r.data.data);

export type NewRecipe = {
  title: string;
  description?: string;
  imageUrl: string;
  tags: string[];
  recipe: {
    servings: number;
    totalTime?: number;
    ingredients: RecipeIngredient[];
    instructions: { step: number; text: string }[];
    nutrition?: { calories: number; protein: number; carbs: number; fat: number };
    nutritionMode: 'auto' | 'custom';
  };
};

export function useCreateRecipe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: NewRecipe) => http.post<ApiResponse<Post>>('/posts', { ...body, category: 'recipe' }).then((r) => r.data.data),
    onSuccess: () => { for (const key of ['feed', 'userPosts']) void qc.invalidateQueries({ queryKey: [key] }); },
  });
}
