
export type PantryCoverage = {
  matchedCount: number;
  totalIngredients: number;
  ratio: number;
  matchedNames: string[];
  missingNames: string[];
};

export function normalizePantryName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasWholePhrase(needle: string, haystack: string): boolean {
  if (!needle || !haystack) return false;
  if (needle === haystack) return true;
  let from = 0;
  while (from <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, from);
    if (idx === -1) return false;
    const beforeOk = idx === 0 || haystack.charCodeAt(idx - 1) === 32;
    const afterIdx = idx + needle.length;
    const afterOk = afterIdx === haystack.length || haystack.charCodeAt(afterIdx) === 32;
    if (beforeOk && afterOk) return true;
    from = idx + 1;
  }
  return false;
}

export function pantryNamesMatch(pantryName: string, ingredientName: string): boolean {
  const pantry = normalizePantryName(pantryName);
  const ingredient = normalizePantryName(ingredientName);
  if (!pantry || !ingredient) return false;
  return hasWholePhrase(pantry, ingredient) || hasWholePhrase(ingredient, pantry);
}

export type PantryMatcher = {
  normalized: string[];
  exact: Set<string>;
  byToken: Map<string, string[]>;
};

export function buildPantryMatcher(pantryNames: string[]): PantryMatcher {
  const normalized: string[] = [];
  const exact = new Set<string>();
  const byToken = new Map<string, string[]>();
  for (const name of pantryNames) {
    const value = normalizePantryName(name);
    if (!value) continue;
    normalized.push(value);
    exact.add(value);
    for (const token of value.split(' ')) {
      if (!token) continue;
      const list = byToken.get(token);
      if (list) list.push(value);
      else byToken.set(token, [value]);
    }
  }
  return { normalized, exact, byToken };
}

function candidatesForIngredient(matcher: PantryMatcher, ingredientNormalized: string): string[] {
  const tokens = ingredientNormalized.split(' ').filter(Boolean);
  if (tokens.length === 0) return [];
  if (tokens.length === 1) return matcher.byToken.get(tokens[0]!) ?? [];

  let best: string[] | null = null;
  for (const token of tokens) {
    const list = matcher.byToken.get(token);
    if (!list || list.length === 0) continue;
    if (!best || list.length < best.length) best = list;
  }
  return best ?? matcher.normalized;
}

function pantryMatchesNormalized(matcher: PantryMatcher, ingredientNormalized: string): boolean {
  if (!ingredientNormalized) return false;
  if (matcher.exact.has(ingredientNormalized)) return true;

  const candidates = candidatesForIngredient(matcher, ingredientNormalized);
  for (const pantry of candidates) {
    if (hasWholePhrase(pantry, ingredientNormalized) || hasWholePhrase(ingredientNormalized, pantry)) {
      return true;
    }
  }
  return false;
}

export function scorePantryCoverageWithMatcher(
  ingredientNames: string[],
  matcher: PantryMatcher,
): PantryCoverage {
  const ingredients = ingredientNames.map((n) => n.trim()).filter(Boolean);
  if (ingredients.length === 0) {
    return {
      matchedCount: 0,
      totalIngredients: 0,
      ratio: 0,
      matchedNames: [],
      missingNames: [],
    };
  }

  if (matcher.normalized.length === 0) {
    return {
      matchedCount: 0,
      totalIngredients: ingredients.length,
      ratio: 0,
      matchedNames: [],
      missingNames: ingredients.slice(),
    };
  }

  const matchedNames: string[] = [];
  const missingNames: string[] = [];

  for (const ingredient of ingredients) {
    const normalized = normalizePantryName(ingredient);
    if (pantryMatchesNormalized(matcher, normalized)) {
      matchedNames.push(ingredient);
    } else {
      missingNames.push(ingredient);
    }
  }

  const matchedCount = matchedNames.length;
  return {
    matchedCount,
    totalIngredients: ingredients.length,
    ratio: matchedCount / ingredients.length,
    matchedNames,
    missingNames,
  };
}

export function scorePantryCoverage(
  ingredientNames: string[],
  pantryNames: string[],
): PantryCoverage {
  return scorePantryCoverageWithMatcher(ingredientNames, buildPantryMatcher(pantryNames));
}

export function formatPantryCoverageLabel(coverage: PantryCoverage): string {
  if (coverage.totalIngredients === 0) {
    return 'No ingredients to compare with your pantry';
  }
  if (coverage.matchedCount === 0) {
    return `0 of ${coverage.totalIngredients} ingredients in your pantry`;
  }
  return `Uses ${coverage.matchedCount} of ${coverage.totalIngredients} ingredients from your pantry`;
}
