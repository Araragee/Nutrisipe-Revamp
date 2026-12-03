# Nutrisipe audit implementation report

The fixes and feature proposals in [the Nutrisipe audit](AUDIT.md) are implemented. A cook can schedule a recipe directly from its detail page, change the portions in the planner, and get a shopping list with the corresponding quantities and units.

## What changed and improved

| Area | Change | Improvement |
| --- | --- | --- |
| Shopping list | Grocery aggregation reads units stored alongside quantities and supports older recipes with units embedded in the quantity. It sums scaled quantities before rounding and preserves free-text amounts. | Doubling 200 g produces 400 g. Multiple fractional contributions add up correctly, and ingredients with unspecified quantities no longer display a zero total. |
| Shopping list recovery | A failed request shows an error with a retry button. Empty results distinguish a plan with no meals from meals with no listed ingredients. | A temporary outage no longer tells cooks to add meals they already scheduled. |
| Meal planning | **Plan this meal** opens a date, meal slot, and servings form on recipe detail. It starts with the selected serving count and links to the scheduled day after saving. The planner can edit those fields and opens recipes at their planned servings. | Cooks can schedule a recipe in one place. Changing a planned portion updates the quantities used by the recipe and shopping list. |
| Saved recipe picker | The picker searches the full saved recipe library by title on the server and includes page navigation. It gives distinct feedback for empty saves, no matches, and load failures. | A recipe saved before the 40 most recent items remains discoverable. |
| My pantry | Search compares whole ingredient names and unambiguous aliases from the ingredient catalog. Results group into **Ready to cook** and **Missing one ingredient**, with the missing ingredient named on the card. | A partial term such as `chick` no longer matches chicken and chickpeas. A chickpea recipe that also needs spinach and lemon stays out of the results when the cook lists only chickpeas. |
| Recipe time | Creation stores total minutes and grams through the public recipe API. The edit form can update or clear the total, and recipe detail falls back to prep plus cook time when no total is set. The mobile editor keeps its save controls above the bottom navigation. | The entered time is visible after publishing, and recipes with prep and cook times continue to show a total. |
| Cook Mode | The final step offers **I made this**. A cook can share a photo and a short note in the recipe’s comments. The attachment uses the existing image storage provider and comment ownership controls. | The finished dish stays with the recipe and is visible after reload. The existing fork flow is available for cooks publishing their own recipe variation. |

## Verification

- All 63 automated tests passed, including 33 frontend tests and 30 backend tests. The frontend production build and backend TypeScript check passed. All six Prisma migrations applied to a disposable PostgreSQL database.
- Regression coverage includes split and embedded grocery units, fractional aggregation, whole-name pantry matching, catalog aliases, and recipes missing one or more ingredients.
- Chromium at 390 px verified browser sign-in, scheduling and editing a meal, finding a save beyond the old cutoff, grocery retry after a simulated 503, pantry grouping, and recipe creation and editing. A 1,440 px viewport verified the desktop planner dialog and keyboard dismissal.
- The Cook Mode browser flow verified photo preview, a failed submission and retry, image rendering after reload, and photo deletion. The API also rejected a file whose contents did not match its declared image format. These checks used a local substitute for Supabase Storage.

## What needs improvement

1. **Production integrations.** Verify live Supabase photo delivery and removal, Google sign-in, end-to-end messaging, and the photo moderation lifecycle in staging. Apply the new nullable comment photo migration before rolling out the updated backend.
2. **Pantry matching at scale.** The matcher reads serialized ingredient lists in batches. Measure latency on a production-sized catalog and add indexed ingredient relations if needed. Ingredient suggestions and a saved pantry would make repeat searches easier. Matches currently measure ingredient-name coverage.
3. **Ingredient data quality.** Add canonical units and measurement conversions for equivalent amounts such as grams and kilograms. Recipes with no base serving count need that value filled in before their quantities can scale.
4. **Frontend maintenance.** The production build still flags stale Browserslist data and a main bundle above Vite’s 500 kB warning threshold.
