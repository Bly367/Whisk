import type { RecipeListItem } from '@/data/contracts';
import {
  buildPantryMatcher,
  formatPantryCoverageLabel,
  scorePantryCoverageWithMatcher,
  type PantryCoverage,
} from '@/features/pantry/coverage';

export type PantrySearchMode = 'off' | 'boost' | 'filter';

export type PantryAwareRecipe = RecipeListItem & {
  pantryCoverage: PantryCoverage;
  pantryLabel: string | null;
};

export type PantryNameSource = string | { name: string; depletedAt?: string | null };

const EMPTY_COVERAGE: PantryCoverage = {
  matchedCount: 0,
  totalIngredients: 0,
  ratio: 0,
  matchedNames: [],
  missingNames: [],
};

function activePantryNames(sources: PantryNameSource[]): string[] {
  const names: string[] = [];
  for (const source of sources) {
    if (typeof source === 'string') {
      const trimmed = source.trim();
      if (trimmed) names.push(trimmed);
      continue;
    }
    if (source.depletedAt) continue;
    const trimmed = source.name.trim();
    if (trimmed) names.push(trimmed);
  }
  return names;
}

export function describePantrySearchMode(
  mode: PantrySearchMode,
  pantryItemCount: number,
): string | null {
  if (mode === 'off') return null;

  if (pantryItemCount <= 0) {
    if (mode === 'boost') {
      return 'Your pantry is empty — add items to rank recipes by pantry coverage.';
    }
    return 'Your pantry is empty — add items to filter recipes you can cook with what you have.';
  }

  if (mode === 'boost') {
    return 'Ranked by pantry coverage — recipes you can cook with what you have appear first.';
  }
  return 'Only showing recipes that use items in your pantry.';
}

export function applyPantryAwareSearch(
  recipes: RecipeListItem[],
  pantrySources: PantryNameSource[],
  mode: PantrySearchMode,
): PantryAwareRecipe[] {
  if (mode === 'off') {
    return recipes.map((recipe) => ({
      ...recipe,
      pantryCoverage: EMPTY_COVERAGE,
      pantryLabel: null,
    }));
  }

  const pantryNames = activePantryNames(pantrySources);

  if (pantryNames.length === 0) {
    if (mode === 'filter') return [];
    return recipes.map((recipe) => ({
      ...recipe,
      pantryCoverage: {
        matchedCount: 0,
        totalIngredients: recipe.ingredientNames.filter((n) => n.trim()).length,
        ratio: 0,
        matchedNames: [],
        missingNames: recipe.ingredientNames.map((n) => n.trim()).filter(Boolean),
      },
      pantryLabel: null,
    }));
  }

  const matcher = buildPantryMatcher(pantryNames);
  const annotated: PantryAwareRecipe[] = recipes.map((recipe) => {
    const pantryCoverage = scorePantryCoverageWithMatcher(recipe.ingredientNames, matcher);
    return {
      ...recipe,
      pantryCoverage,
      pantryLabel: formatPantryCoverageLabel(pantryCoverage),
    };
  });

  if (mode === 'filter') {
    return annotated
      .filter((recipe) => recipe.pantryCoverage.matchedCount > 0)
      .sort(compareByCoverage);
  }

  return annotated.sort(compareByCoverage);
}

function compareByCoverage(a: PantryAwareRecipe, b: PantryAwareRecipe): number {
  if (b.pantryCoverage.ratio !== a.pantryCoverage.ratio) {
    return b.pantryCoverage.ratio - a.pantryCoverage.ratio;
  }
  if (b.pantryCoverage.matchedCount !== a.pantryCoverage.matchedCount) {
    return b.pantryCoverage.matchedCount - a.pantryCoverage.matchedCount;
  }
  return 0;
}
