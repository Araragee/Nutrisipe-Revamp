import { prisma } from '../lib/prisma'

type Row = { quantity: string; unit?: string; ingredientId?: string }
type Per100g = { edible_portion: number; energy: number; protein: number; fat: number; carb: number }
export type Nutrition = { calories?: number; protein?: number; carbs?: number; fat?: number; fiber?: number; verified?: boolean }

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d

/** Per-serving macros from grams of database ingredients (values in the DB are per 100 g edible portion). */
export function computeNutrition(rows: { grams: number; ing: Per100g }[], servings = 1) {
  const sum = { calories: 0, protein: 0, carbs: 0, fat: 0 }
  for (const { grams, ing } of rows) {
    const m = (grams * (ing.edible_portion / 100)) / 100
    sum.calories += ing.energy * m
    sum.protein += ing.protein * m
    sum.carbs += ing.carb * m
    sum.fat += ing.fat * m
  }
  const s = servings > 0 ? servings : 1
  return { calories: Math.round(sum.calories / s), protein: round(sum.protein / s), carbs: round(sum.carbs / s), fat: round(sum.fat / s) }
}

/**
 * The server decides whether nutrition is "verified": only when computed here from the
 * nutritionist-approved ingredient table, with every ingredient row matched and weighed in grams.
 * Anything the client typed in is stored as unverified.
 */
export async function resolveNutrition(recipe: { ingredients?: Row[]; servings?: number; nutrition?: Nutrition; nutritionMode?: 'auto' | 'custom' }): Promise<Nutrition | undefined> {
  if (recipe.nutritionMode !== 'auto') return recipe.nutrition ? { ...recipe.nutrition, verified: false } : undefined

  const rows = recipe.ingredients ?? []
  const ids = [...new Set(rows.map((r) => r.ingredientId).filter((id): id is string => !!id))]
  const found = new Map((await prisma.ingredient.findMany({ where: { id: { in: ids } } })).map((i) => [i.id, i]))
  const weighed = rows.flatMap((r) => {
    const ing = r.ingredientId ? found.get(r.ingredientId) : undefined
    const grams = parseFloat(r.quantity)
    return ing && (r.unit ?? 'g') === 'g' && grams > 0 ? [{ grams, ing }] : []
  })
  return { ...computeNutrition(weighed, recipe.servings), verified: weighed.length > 0 && weighed.length === rows.length }
}
