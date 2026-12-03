// Mirrors frontend/src/types/* and frontend/src/http/endpoints/mealPlans.ts — keep in sync with the web client.

export interface ApiResponse<T> { success: boolean; data: T; message?: string }
export interface Paginated<T> { success: boolean; data: T[]; pagination: { page: number; limit: number; total: number; totalPages: number } }

export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  followerCount: number;
  followingCount: number;
  createdAt: string;
  role?: Role;
}

export type Role = 'USER' | 'MODERATOR' | 'ADMIN';

export interface AdminUser extends Omit<User, 'bio'> {
  role: Role;
  isBanned: boolean;
  banReason: string | null;
  _count: { posts: number; comments: number };
}

/** Values are per 100 g of edible portion (FNRI FCT). */
export interface Ingredient {
  id: string;
  food_item: string;
  alt_name: string | null;
  category: string | null;
  edible_portion: number;
  energy: number;
  protein: number;
  fat: number;
  carb: number;
  source: string | null;
}

export interface UserBasic {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  followerCount?: number;
  isFollowing?: boolean;
  _count?: { posts: number };
}

export interface RecipeIngredient { name: string; quantity: string; unit?: string; ingredientId?: string }
export interface RecipeInstruction { step: number; text: string }
export type NutriGrade = 'A' | 'B' | 'C' | 'D' | 'E';

export interface Recipe {
  id: string;
  servings?: number;
  prepTime?: number;
  cookTime?: number;
  totalTime?: number | null;
  ingredients: RecipeIngredient[];
  instructions: RecipeInstruction[];
  /** `verified` is set by the server only when computed from the approved ingredient table. */
  nutrition?: { calories?: number; protein?: number; carbs?: number; fat?: number; verified?: boolean };
  nutriScore?: NutriGrade;
}

export interface Post {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  imageUrl: string;
  tags: string[];
  likeCount: number;
  saveCount: number;
  user: UserBasic;
  isLiked?: boolean;
  isSaved?: boolean;
  averageRating: number;
  ratingCount: number;
  recipe?: Recipe;
}

export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export interface MealPlan {
  id: string;
  postId: string;
  date: string;
  slot: MealSlot;
  servings: number;
  post: Post | null;
}

export interface GroceryItem {
  name: string;
  unit: string;
  total: string | null;
  raw: string[];
  sources: { postId: string; title: string }[];
  category: string;
  categoryLabel: string;
}

export interface GroceryList {
  items: GroceryItem[];
  planCount: number;
  categoriesOrder: string[];
  categoryLabels: Record<string, string>;
}

export interface AuthResponse { user: User }
