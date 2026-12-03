import { computeNutrition } from './recipeNutrition'

test('scales per-100g values by grams, edible portion and servings', () => {
  const rice = { edible_portion: 100, energy: 130, protein: 2.7, fat: 0.3, carb: 28 }
  const banana = { edible_portion: 50, energy: 90, protein: 1, fat: 0, carb: 20 } // half is peel
  expect(computeNutrition([{ grams: 200, ing: rice }, { grams: 200, ing: banana }], 2))
    .toEqual({ calories: 175, protein: 3.2, carbs: 38, fat: 0.3 })
})
