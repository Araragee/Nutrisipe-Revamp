# Nutrisipe App Audit

Nutrisipe’s core flow works locally: discover a recipe, save it, schedule it, and get a shopping list. The first fixes should make that flow trustworthy. The audit reproduced a dropped ingredient unit and a shopping-list failure that told the user to add meals they had already planned.

## How the app works

Nutrisipe is a social recipe app for home cooks. Discover offers a personalized feed, followed cooks, and trending recipes. Explore searches recipes, people, and ingredients. Recipe pages support saves, ratings, serving adjustments, step-by-step Cook Mode, and variations. Saved recipes feed into the weekly planner, which generates a shopping list scaled to the planned servings.

Vue and Pinia power the frontend. Express and Prisma connect to PostgreSQL, and Socket.IO handles real-time features.

## What was verified

- Mobile-width Chromium against a temporary PostgreSQL database verified sign-in, Discover, recipe detail, Cook Mode, saving and reopening a recipe, adding it through the planner, and generating groceries.
- Registration and recipe creation passed at the API level.
- All 58 automated tests passed, along with the frontend production build, the backend type check, and all five database migrations.
- Live Google sign-in, media uploads, end-to-end messaging, and moderation remain unverified. The audit made no app code changes.

## What needs fixing

| Priority | Finding | Evidence |
| --- | --- | --- |
| High | **Shopping lists can drop units.** A recipe with `200` as the quantity and `g` as the unit became `400` with no unit when doubled. The grocery service reads the quantity string and ignores the separate unit field. | Reproduced. [Grocery aggregation](backend/src/services/mealPlanService.ts#L286) |
| High | **A failed shopping-list request looks like an empty list.** After a simulated outage, the page said “Empty list” and asked the user to add recipes. The plan already had meals. | Reproduced. [Shopping-list loading](frontend/src/views/GroceryView.vue#L53) |
| Medium | **“My pantry” can suggest meals that need ingredients you haven’t listed.** With chickpeas alone, it returned a dish that also needed spinach and lemon. A search for `chick` matched chicken and chickpeas because the lookup searches serialized ingredient text. | Reproduced. [Ingredient search](backend/src/services/postService.ts#L693) |
| Medium | **The planner searches only the first 40 saved recipes.** Older saves can be missing from the picker, and a search with zero matches shows “No saved recipes yet.” | Code review. [Planner recipe picker](frontend/src/views/MealPlanView.vue#L130) |
| Medium | **Recipe creation drops the entered time.** The form sends `totalTime`, while the API accepts `prepTime` and `cookTime`. | Code review. [Create form](frontend/src/components/recipe/RecipeCreateModal.vue#L93) · [API schema](backend/src/controllers/postsController.ts#L17) |

## What fits from similar apps

| App | Public workflow | Nutrisipe adaptation |
| --- | --- | --- |
| **Samsung Food** | Add recipes to a plan and turn the plan into a shopping list. | Add **Plan this meal** to recipe detail so a cook can choose the day, meal slot, and servings in place. Reuse the existing planner and grocery generation. [Samsung Food planner guide](https://support.samsungfood.com/hc/en-us/articles/35369657798548-Getting-Started-with-Meal-Planner) |
| **SuperCook** | Maintain a pantry and see recipes that can be made with what’s on hand. | Upgrade Explore’s pantry search with **Ready to cook** and **Missing one ingredient** results. Show the missing ingredient on the card and match canonical ingredient names. [SuperCook app listing](https://play.google.com/store/apps/details?gl=US&hl=en_US&id=com.supercook.app) |
| **Paprika** | Scaled quantities carry through when a recipe is added to the grocery list. | Make serving adjustments consistent across recipe detail, the planner, and groceries. Include this in the grocery correctness fix. [Paprika user guide](https://paprikaapp.com/help/v3/ios/) |
| **Cookpad** | After cooking, share a photo and a note on the original recipe. | Add **I made this** at the end of Cook Mode. Let cooks leave a photo and short note on the recipe. The existing variation flow can serve cooks who want to publish a modified recipe. [Cookpad Cooksnaps](https://cookpad.com/in/cooksnap_intro) |

## Recommended order

1. Fix grocery quantities, units, and error states.
2. Ship **Plan this meal** as the first competitor-inspired feature. A cook who finds dinner currently has to save the recipe, open the planner, and find it again. Scheduling from recipe detail removes those extra steps.
