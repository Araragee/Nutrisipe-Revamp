import { ingredientQuantity, scaleQuantity } from './scaleQuantity';

// Run from mobile with npx tsx src/lib/scaleQuantity.check.ts.
function strictEqual(actual: string, expected: string) {
  if (actual !== expected) throw new Error(`Expected "${expected}", got "${actual}"`);
}

const cases: [string, number, string][] = [
  ['2 cups', 1, '2 cups'],
  ['1/2 tsp', 1, '1/2 tsp'],
  ['2 eggs', 2, '4 eggs'],
  ['3 cups flour', 3, '9 cups flour'],
  ['4 tbsp', 0.5, '2 tbsp'],
  ['1/2 cup', 2, '1 cup'],
  ['1/4 tsp', 4, '1 tsp'],
  ['3/4 cup', 2, '1 1/2 cup'],
  ['1/4 cup', 0.5, '1/8 cup'],
  ['1 1/2 cups', 2, '3 cups'],
  ['2 1/4 cups', 2, '4 1/2 cups'],
  ['to taste', 3, 'to taste'],
  ['', 2, ''],
  ['pinch of salt', 2, 'pinch of salt'],
  ['1.5 cups', 2, '3 cups'],
  ['0.5 tsp', 3, '1 1/2 tsp'],
];

for (const [quantity, factor, expected] of cases) {
  strictEqual(scaleQuantity(quantity, factor), expected);
}

strictEqual(ingredientQuantity('200', 'g', 2), '400 g');
strictEqual(ingredientQuantity('200g', 'g', 2), '400 g');
strictEqual(ingredientQuantity('200', 'g'), '200 g');
strictEqual(ingredientQuantity('1 to 2', 'cups', 2), '1 to 2 cups');
strictEqual(ingredientQuantity('.18', 'cup', 2), '0.36 cup');
strictEqual(ingredientQuantity('1/0', 'cup', 2), '1/0 cup');
strictEqual(ingredientQuantity('', 'pinch', 2), 'pinch');
console.log('Servings scaler checks passed');
