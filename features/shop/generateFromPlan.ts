import type { GroceryListWithItems, Ingredient, MealPlanWithEntries, Repositories } from '@/data';
import { formatQuantityForUnit, parseQuantity } from '@/features/recipes/scale';
import { resolveAisle } from '@/features/shop/aisle';
import {
  mergeGroceryLines,
  normalizeUnit,
  type GrocerySourceLine,
  type MergedGroceryDraft,
} from '@/features/shop/merge';
import { formatWeekLabel, startOfWeekMonday } from '@/lib/dates';

export type GroceryGeneratePreview = {
  mealPlanId: string;
  weekStart: string;
  listName: string;
  recipeCount: number;
  drafts: MergedGroceryDraft[];
  mergedCount: number;
  rawLineCount: number;
};

function ingredientToSource(
  ingredient: Ingredient,
  recipeId: string,
  recipeTitle: string,
  occurrences: number,
): GrocerySourceLine {
  const originalQuantity = ingredient.quantity?.trim() || null;
  const numericQuantity = parseQuantity(originalQuantity);
  const quantity =
    occurrences === 1
      ? originalQuantity
      : numericQuantity == null
        ? originalQuantity
          ? `${occurrences}x ${originalQuantity}`
          : null
        : formatQuantityForUnit(numericQuantity * occurrences, normalizeUnit(ingredient.unit));

  return {
    name: ingredient.name,
    quantity,
    unit: ingredient.unit ?? null,
    aisle: resolveAisle(ingredient.name, ingredient.aisle),
    recipeId,
    recipeTitle,
  };
}

/**
 * Collect plan ingredients and build a merge preview (does not write SQLite).
 */
export function buildGroceryPreviewFromPlan(
  repos: Pick<Repositories, 'recipes' | 'mealPlans'>,
  options?: { weekStart?: string; now?: Date },
): GroceryGeneratePreview | null {
  const weekStart = options?.weekStart ?? startOfWeekMonday(options?.now ?? new Date());
  const plan: MealPlanWithEntries = repos.mealPlans.getOrCreateForWeek(weekStart);
  const occurrenceCounts = new Map<string, number>();
  for (const entry of plan.entries) {
    if (entry.recipeId) {
      occurrenceCounts.set(entry.recipeId, (occurrenceCounts.get(entry.recipeId) ?? 0) + 1);
    }
  }
  const recipeIds = [...occurrenceCounts.keys()];

  if (recipeIds.length === 0) {
    return null;
  }

  const recipesById = new Map(
    repos.recipes.getByIds(recipeIds).map((recipe) => [recipe.id, recipe]),
  );
  const lines: GrocerySourceLine[] = [];
  for (const recipeId of recipeIds) {
    const recipe = recipesById.get(recipeId);
    if (!recipe) continue;
    const occurrences = occurrenceCounts.get(recipeId) ?? 1;
    for (const ingredient of recipe.ingredients) {
      lines.push(ingredientToSource(ingredient, recipe.id, recipe.title, occurrences));
    }
  }

  if (lines.length === 0) {
    return null;
  }

  const drafts = mergeGroceryLines(lines);
  const mergedCount = drafts.filter((d) => d.wasMerged).length;

  return {
    mealPlanId: plan.id,
    weekStart,
    listName: formatWeekLabel(weekStart),
    recipeCount: recipeIds.length,
    drafts,
    mergedCount,
    rawLineCount: lines.length,
  };
}

/**
 * Persist preview as a grocery list via `@/data` grocery repository.
 */
export function commitGroceryPreview(
  grocery: Repositories['grocery'],
  preview: GroceryGeneratePreview,
): GroceryListWithItems {
  return grocery.create({
    name: preview.listName,
    mealPlanId: preview.mealPlanId,
    items: preview.drafts.map((draft, index) => ({
      name: draft.name,
      quantity: draft.quantity,
      unit: draft.unit,
      aisle: draft.aisle,
      recipeId: draft.recipeId,
      recipeTitle: draft.recipeTitle,
      mergeKey: draft.mergeKey,
      position: index,
    })),
  });
}

export function generateGroceryListFromPlan(
  repos: Pick<Repositories, 'recipes' | 'mealPlans' | 'grocery'>,
  options?: { weekStart?: string; now?: Date },
): GroceryListWithItems | null {
  const preview = buildGroceryPreviewFromPlan(repos, options);
  if (!preview) return null;
  return commitGroceryPreview(repos.grocery, preview);
}
