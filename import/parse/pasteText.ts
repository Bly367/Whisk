import type { CookStep, IngredientInput } from '@/data/contracts';
import { createId, nowIso } from '@/data/util';

import { parseIngredientLine } from '@/import/parse/ingredients';
import {
  normalizeOcrText,
  mergeIngredientFragments,
  dedupeSteps,
} from '@/import/parse/normalize';
import type { ImportDraft, ImportWarning } from '@/import/types';

export function draftFromPastedText(options: {
  text: string;
  titleHint?: string | null;
  sourceUrl?: string | null;
  adapterId: string;
  sourceName?: string | null;
}): ImportDraft | null {
  const normalizedText = normalizeOcrText(options.text);

  const lines = normalizedText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) return null;

  const isHeaderLine = (line: string): boolean => {
    return /^(ingredients?|ngredients?|instructions?|directions?|method|steps?)\b/i.test(line);
  };

  const looksLikeIngredient = (line: string): boolean => {
    return /^[\*\-•\d]+\s/.test(line) || /^\d+[\/.]\d+/.test(line);
  };

  let title: string;
  if (options.titleHint?.trim()) {
    title = options.titleHint.trim();
  } else {
    const firstSuitableLine = lines.find(
      (line) => !isHeaderLine(line) && !looksLikeIngredient(line),
    );
    if (firstSuitableLine) {
      title = firstSuitableLine;
    } else {
      title = options.sourceName ? `Recipe from ${options.sourceName}` : 'Recipe from paste';
    }
  }

  const body = options.titleHint?.trim() ? lines : lines.slice(1);

  const splitAt = body.findIndex((line) => /^(directions|instructions|method|steps)\b/i.test(line));

  let ingredientSection: string[];
  let stepSection: string[];

  if (splitAt >= 0) {
    ingredientSection = body.slice(0, splitAt);
    stepSection = body.slice(splitAt + 1);
  } else {
    const heuristicSplit = body.findIndex((line, idx) => {
      if (idx === 0) return false;
      const isStepLike =
        /^\d+\.\s/.test(line) ||
        /^(mix|add|cook|bake|heat|stir|combine|pour|bring|place|season|serve|fold|whisk|chop|slice|dice|preheat|blend|simmer|boil)/i.test(
          line,
        );
      const isIngredientLike =
        /^[\d\/]+\s/.test(line) ||
        /^[🔸🔹▪️•\-\*]\s/.test(line) ||
        /(cup|tbsp|tsp|oz|lb|gram|kg|ml|liter|pinch|dash|clove|slice)/i.test(line);
      return isStepLike && !isIngredientLike;
    });

    if (heuristicSplit >= 0) {
      ingredientSection = body.slice(0, heuristicSplit);
      stepSection = body.slice(heuristicSplit);
    } else {
      const allLookLikeIngredients = body.every(
        (line) =>
          /^[\d\/]+\s/.test(line) ||
          /^[🔸🔹▪️•\-\*]\s/.test(line) ||
          /(cup|tbsp|tsp|oz|lb|gram|kg|ml|liter|pinch|dash|clove|slice)/i.test(line),
      );

      if (allLookLikeIngredients) {
        ingredientSection = body;
        stepSection = [];
      } else {
        const avgLength = body.reduce((sum, line) => sum + line.length, 0) / body.length;
        ingredientSection = body.filter((line) => line.length <= avgLength * 1.2);
        stepSection = body.filter((line) => line.length > avgLength * 1.2);

        if (ingredientSection.length === 0 || stepSection.length === 0) {
          const midpoint = Math.floor(body.length / 2);
          ingredientSection = body.slice(0, midpoint);
          stepSection = body.slice(midpoint);
        }
      }
    }
  }

  const mergedIngredients = mergeIngredientFragments(
    ingredientSection.filter((line) => !/^(ingredients)\b/i.test(line)),
  );

  const ingredients: IngredientInput[] = mergedIngredients
    .map((line, index) => parseIngredientLine(line, index))
    .filter((ing) => ing.name.trim().length > 0);

  const cleanSteps = dedupeSteps(
    stepSection.filter((line) => !/^(directions|instructions|method|steps)\b/i.test(line)),
  );

  const instructions: CookStep[] = cleanSteps.map((step, index) => ({
    id: createId(),
    text: step,
    position: index,
  }));

  if (!ingredients.length && !instructions.length) return null;

  const warnings: ImportWarning[] = [
    {
      code: 'low_confidence',
      message: 'This draft came from pasted text. Double-check quantities and steps before saving.',
    },
  ];
  if (!ingredients.length) {
    warnings.push({
      code: 'missing_ingredients',
      message: 'No ingredients detected — add them before saving.',
      field: 'ingredients',
    });
  }
  if (!instructions.length) {
    warnings.push({
      code: 'missing_instructions',
      message: 'No steps detected — add them before saving.',
      field: 'instructions',
    });
  }

  let titleConfidence: 'low' | 'medium' | 'high' = 'medium';
  if (options.titleHint?.trim()) {
    titleConfidence = 'high';
  } else if (title.startsWith('Recipe from ')) {
    titleConfidence = 'low';
  }

  return {
    id: createId(),
    sourceKind: 'paste_text',
    sourceUrl: options.sourceUrl ?? null,
    sourceName: options.sourceName ?? null,
    imageUri: null,
    title,
    notes: null,
    servings: null,
    prepMinutes: null,
    cookMinutes: null,
    ingredients,
    instructions,
    confidence: {
      title: titleConfidence,
      ingredients: ingredients.length ? 'medium' : 'unknown',
      instructions: instructions.length ? 'medium' : 'unknown',
    },
    warnings,
    sourceEvidence: normalizedText.slice(0, 4000),
    adapterId: options.adapterId,
    createdAt: nowIso(),
  };
}
