import { createPantryMatcher } from './pantryMatch'

const match = createPantryMatcher(['  CHICKPEAS ', 'patatas'], [
  { food_item: 'Potato, raw', alt_name: 'Patatas' },
])

const ingredients = (...names: string[]) => JSON.stringify(names.map(name => ({ name })))

it('matches whole ingredient names and catalog aliases across recipe and pantry', () => {
  expect(match(ingredients('Chickpeas', 'Potato, raw'))).toEqual({ missingIngredient: null })
  expect(match(ingredients('Chicken'))).toBeNull()
  expect(createPantryMatcher(['chick'], [])(ingredients('Chickpeas'))).toBeNull()
})

it('reports one distinct missing ingredient and excludes recipes missing more', () => {
  expect(match(ingredients('Chickpeas', 'Lemon', ' lemon '))).toEqual({ missingIngredient: 'Lemon' })
  expect(match(ingredients('Chickpeas', 'Lemon', 'Spinach'))).toBeNull()
  expect(match(ingredients())).toBeNull()
  expect(match('invalid JSON')).toBeNull()
})
