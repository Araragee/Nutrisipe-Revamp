import type { Ingredient } from '../api/types';

// Mirrors backend/src/services/recipeNutrition.ts — the server recomputes; this is the live preview.
export function computeNutrition(rows: { grams: number; ing: Ingredient }[], servings = 1) {
  const sum = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const { grams, ing } of rows) {
    const m = (grams * (ing.edible_portion / 100)) / 100;
    sum.calories += ing.energy * m;
    sum.protein += ing.protein * m;
    sum.carbs += ing.carb * m;
    sum.fat += ing.fat * m;
  }
  const s = servings > 0 ? servings : 1;
  const r = (n: number) => Math.round((n / s) * 10) / 10;
  return { calories: Math.round(sum.calories / s), protein: r(sum.protein), carbs: r(sum.carbs), fat: r(sum.fat) };
}
