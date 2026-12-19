import * as fs from 'node:fs';
import * as path from 'node:path';
import { performance } from 'node:perf_hooks';
import { spawnSync } from 'node:child_process';

import { createTestDbClient } from '../data/testing/createTestDb';
import { createRepositories } from '../data/repositories';
import { draftFromPastedText } from '../import/parse/pasteText';
import { parseIngredientLine } from '../import/parse/ingredients';
import { cleanSocialCaption } from '../import/social/cleanCaption';
import { groundParsedRecipe, type ParsedRecipe } from '../import/parse/structured';
import { mergeGroceryLines, type GrocerySourceLine } from '../features/shop/merge';
import { buildGroceryPreviewFromPlan } from '../features/shop/generateFromPlan';
import { scorePantryCoverage, pantryNamesMatch } from '../features/pantry/coverage';
import { applyPantryAwareSearch } from '../features/pantry/search';
import { applyLibraryFilters, DEFAULT_LIBRARY_FILTERS } from '../features/recipes/libraryFilters';
import { resolveAisle, aisleSortIndex } from '../features/shop/aisle';
import { groupGroceryItems } from '../features/shop/groupItems';
import { formatWeekLabel, startOfWeekMonday, addDays } from '../lib/dates';
import { weekDays, formatWeekRange } from '../components/plan/weekUtils';
import type { RecipeListItem } from '../data/contracts';

type Stats = { medianMs: number; p95Ms: number; n: number };
type SuiteResult = { name: string; realistic: Stats; large: Stats };

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'docs', 'perf');

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx]!;
}

function measure(fn: () => void, iterations: number, warmup = 3): Stats {
  for (let i = 0; i < warmup; i++) fn();
  const samples: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    fn();
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  return {
    medianMs: percentile(samples, 50),
    p95Ms: percentile(samples, 95),
    n: samples.length,
  };
}

function recipeText(lines: number): string {
  const ingredients = Array.from({ length: Math.floor(lines / 2) }, (_, i) => {
    const qty = (i % 5) + 1;
    const units = ['cup', 'tbsp', 'tsp', 'oz', 'lb'];
    const names = [
      'flour',
      'sugar',
      'butter',
      'chicken breast',
      'olive oil',
      'garlic cloves',
      'onion',
      'tomato',
      'salt',
      'black pepper',
      'paprika',
      'rice',
      'milk',
      'eggs',
      'spinach',
    ];
    return `${qty} ${units[i % units.length]} ${names[i % names.length]}`;
  });
  const steps = Array.from({ length: Math.ceil(lines / 2) }, (_, i) => {
    return `${i + 1}. Mix and cook the ingredients carefully until done step ${i + 1}.`;
  });
  return ['Benchmark Chili Bowl', 'Ingredients:', ...ingredients, 'Instructions:', ...steps].join(
    '\n',
  );
}

function socialCaption(size: 'realistic' | 'large'): string {
  const base = `Creamy Garlic Pasta 🍝
1 lb pasta
4 cloves garlic
2 cups heavy cream
1/2 cup parmesan
2 tbsp butter
Salt and pepper to taste
1. Boil the pasta until al dente.
2. Melt butter and saute garlic.
3. Add cream and simmer.
4. Toss pasta with sauce and cheese.
5. Season and serve hot.
Save this recipe for later! Follow for more.`;
  if (size === 'realistic') return base;
  return Array.from({ length: 40 }, (_, i) => `${base}\nExtra note line ${i} with #food`).join(
    '\n',
  );
}

function makeRecipeList(count: number, ingredientsPer = 12): RecipeListItem[] {
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => ({
    id: `r${i}`,
    title: `Recipe ${i} chili pasta chicken`,
    notes: i % 3 === 0 ? `notes about broccoli and garlic ${i}` : null,
    sourceUrl: null,
    sourceName: i % 5 === 0 ? 'blog' : null,
    imageUri: null,
    servings: 4,
    prepMinutes: 10 + (i % 20),
    cookMinutes: 15 + (i % 40),
    rating: (i % 5) + 1,
    instructions: [],
    status: 'published' as const,
    isFavorite: false,
    cookedAt: null,
    deletedAt: null,
    createdAt: new Date(now - i * 86_400_000).toISOString(),
    updatedAt: new Date(now - i * 43_200_000).toISOString(),
    localRevision: 1,
    syncStatus: 'synced_local' as const,
    householdId: null,
    remoteId: null,
    ingredientNames: Array.from({ length: ingredientsPer }, (_, j) => {
      const names = [
        'chicken',
        'onion',
        'garlic',
        'tomato',
        'rice',
        'salt',
        'pepper',
        'oil',
        'butter',
        'flour',
        'milk',
        'eggs',
        'spinach',
        'cheese',
        'lemon',
        'paprika',
        'cumin',
        'beans',
        'broth',
        'pasta',
      ];
      return `${names[(i + j) % names.length]} item`;
    }),
    tagNames: i % 4 === 0 ? ['weeknight'] : [],
  }));
}

function makePantry(count: number): string[] {
  const names = [
    'chicken',
    'onion',
    'garlic',
    'tomato',
    'rice',
    'salt',
    'pepper',
    'olive oil',
    'butter',
    'flour',
    'milk',
    'eggs',
    'spinach',
    'cheddar cheese',
    'lemon',
    'paprika',
    'cumin',
    'black beans',
    'chicken broth',
    'pasta',
    'soy sauce',
    'honey',
    'ginger',
    'carrot',
    'celery',
  ];
  return Array.from({ length: count }, (_, i) => `${names[i % names.length]} ${Math.floor(i / names.length)}`);
}

function makeGroceryLines(count: number): GrocerySourceLine[] {
  return Array.from({ length: count }, (_, i) => ({
    name: ['onion', 'garlic', 'chicken', 'rice', 'butter', 'flour', 'milk', 'salt'][i % 8]!,
    quantity: String((i % 4) + 1),
    unit: ['cup', 'tbsp', 'tsp', 'oz', null][i % 5] as string | null,
    aisle: null,
    recipeId: `recipe-${i % 20}`,
    recipeTitle: `Recipe ${i % 20}`,
  }));
}

function seedDb(recipeCount: number, ingredientsPer: number, planRecipes: number) {
  const db = createTestDbClient();
  const repos = createRepositories(db);
  const recipeIds: string[] = [];
  for (let i = 0; i < recipeCount; i++) {
    const created = repos.recipes.create({
      title: `Seed Recipe ${i}`,
      ingredients: Array.from({ length: ingredientsPer }, (_, j) => ({
        name: `ingredient-${(i + j) % 30}`,
        quantity: String((j % 3) + 1),
        unit: j % 2 === 0 ? 'cup' : 'tbsp',
        position: j,
      })),
      instructions: [{ id: `s${i}`, text: `Step for ${i}`, position: 0 }],
    });
    recipeIds.push(created.id);
  }
  const weekStart = startOfWeekMonday(new Date('2026-03-16T12:00:00'));
  const plan = repos.mealPlans.getOrCreateForWeek(weekStart);
  for (let i = 0; i < planRecipes; i++) {
    repos.mealPlans.addEntry({
      mealPlanId: plan.id,
      recipeId: recipeIds[i % recipeIds.length]!,
      planDate: addDays(weekStart, i % 7),
      slot: (['breakfast', 'lunch', 'dinner'] as const)[i % 3]!,
      position: i,
    });
  }
  return { db, repos, weekStart, recipeIds };
}

function toolTiming(command: string, args: string[], label: string): Stats {
  const samples: number[] = [];
  const runs = label.includes('jest') ? 2 : 3;
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    const result = spawnSync(command, args, {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, CI: '1' },
      maxBuffer: 20 * 1024 * 1024,
    });
    if (result.status !== 0 && !label.includes('bundle')) {
      throw new Error(`${label} failed: ${result.stderr || result.stdout}`);
    }
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  return { medianMs: percentile(samples, 50), p95Ms: percentile(samples, 95), n: samples.length };
}

function pushSuite(results: SuiteResult[], suite: SuiteResult): void {
  console.error(
    `[bench] ${suite.name} realistic median=${suite.realistic.medianMs.toFixed(3)}ms p95=${suite.realistic.p95Ms.toFixed(3)}ms | large median=${suite.large.medianMs.toFixed(3)}ms p95=${suite.large.p95Ms.toFixed(3)}ms`,
  );
  results.push(suite);
}

function runSuites(): SuiteResult[] {
  const results: SuiteResult[] = [];

  {
    const realisticText = recipeText(40);
    const largeText = recipeText(800);
    pushSuite(results, {
      name: 'recipe_parse_paste',
      realistic: measure(() => {
        draftFromPastedText({ text: realisticText, adapterId: 'bench' });
      }, 40),
      large: measure(() => {
        draftFromPastedText({ text: largeText, adapterId: 'bench' });
      }, 10),
    });
  }

  {
    const realistic = socialCaption('realistic');
    const large = socialCaption('large');
    pushSuite(results, {
      name: 'recipe_parse_social_caption',
      realistic: measure(() => {
        cleanSocialCaption(realistic, 'instagram');
      }, 40),
      large: measure(() => {
        cleanSocialCaption(large, 'instagram');
      }, 10),
    });
  }

  {
    const lines = Array.from({ length: 200 }, (_, i) => `${(i % 5) + 1} cup ingredient ${i}`);
    const largeLines = Array.from({ length: 2000 }, (_, i) => `${(i % 5) + 1} tbsp item ${i}`);
    pushSuite(results, {
      name: 'ingredient_line_parse',
      realistic: measure(() => {
        for (const line of lines) parseIngredientLine(line);
      }, 30),
      large: measure(() => {
        for (const line of largeLines) parseIngredientLine(line);
      }, 10),
    });
  }

  {
    const source = recipeText(80);
    const realisticRecipe: ParsedRecipe = {
      title: 'Chili',
      parser: 'heuristic',
      ingredients: Array.from({ length: 20 }, (_, i) => ({
        name: ['flour', 'sugar', 'butter', 'chicken', 'onion', 'garlic', 'tomato', 'rice', 'salt', 'pepper'][
          i % 10
        ]!,
        quantity: '1',
        unit: 'cup',
      })),
      steps: ['Mix', 'Cook', 'Serve'],
    };
    const largeRecipe: ParsedRecipe = {
      ...realisticRecipe,
      ingredients: Array.from({ length: 400 }, (_, i) => ({
        name: `ingredient token ${i % 50} flour sugar butter`,
        quantity: '1',
        unit: 'cup',
      })),
    };
    const largeSource = recipeText(1200);
    pushSuite(results, {
      name: 'recipe_grounding',
      realistic: measure(() => {
        groundParsedRecipe(realisticRecipe, source);
      }, 40),
      large: measure(() => {
        groundParsedRecipe(largeRecipe, largeSource);
      }, 10),
    });
  }

  {
    const realistic = makeGroceryLines(80);
    const large = makeGroceryLines(3000);
    pushSuite(results, {
      name: 'grocery_merge',
      realistic: measure(() => {
        mergeGroceryLines(realistic);
      }, 40),
      large: measure(() => {
        mergeGroceryLines(large);
      }, 10),
    });
  }

  {
    const aisleNames = Array.from({ length: 500 }, (_, i) =>
      ['chicken breast', 'whole milk', 'spinach', 'paprika', 'frozen peas', 'coffee', 'unknown widget'][
        i % 7
      ]!,
    );
    const largeNames = Array.from({ length: 8000 }, (_, i) => aisleNames[i % aisleNames.length]!);
    pushSuite(results, {
      name: 'aisle_resolve',
      realistic: measure(() => {
        for (const name of aisleNames) {
          resolveAisle(name);
          aisleSortIndex(resolveAisle(name));
        }
      }, 30),
      large: measure(() => {
        for (const name of largeNames) {
          resolveAisle(name);
          aisleSortIndex(resolveAisle(name));
        }
      }, 8),
    });
  }

  {
    const pantryR = makePantry(40);
    const pantryL = makePantry(200);
    const ingR = makePantry(25).map((n) => n.replace(/ \d+$/, ''));
    const ingL = makePantry(120).map((n) => n.replace(/ \d+$/, ''));
    pushSuite(results, {
      name: 'pantry_coverage_score',
      realistic: measure(() => {
        scorePantryCoverage(ingR, pantryR);
      }, 40),
      large: measure(() => {
        scorePantryCoverage(ingL, pantryL);
      }, 10),
    });
  }

  {
    const recipesR = makeRecipeList(80);
    const recipesL = makeRecipeList(500, 16);
    const pantryR = makePantry(40);
    const pantryL = makePantry(120);
    pushSuite(results, {
      name: 'pantry_aware_search_boost',
      realistic: measure(() => {
        applyPantryAwareSearch(recipesR, pantryR, 'boost');
      }, 20),
      large: measure(() => {
        applyPantryAwareSearch(recipesL, pantryL, 'boost');
      }, 8),
    });
    pushSuite(results, {
      name: 'pantry_aware_search_off',
      realistic: measure(() => {
        applyPantryAwareSearch(recipesR, pantryR, 'off');
      }, 20),
      large: measure(() => {
        applyPantryAwareSearch(recipesL, pantryL, 'off');
      }, 8),
    });
  }

  {
    const recipesR = makeRecipeList(200);
    const recipesL = makeRecipeList(2000);
    const filters = {
      ...DEFAULT_LIBRARY_FILTERS,
      cookTime: 'le30' as const,
      dateAdded: 'month' as const,
      search: '',
    };
    const now = new Date('2026-03-16T12:00:00');
    pushSuite(results, {
      name: 'library_filter',
      realistic: measure(() => {
        applyLibraryFilters(recipesR, filters, null, now);
      }, 40),
      large: measure(() => {
        applyLibraryFilters(recipesL, filters, null, now);
      }, 10),
    });
  }

  {
    const week = '2026-03-16';
    pushSuite(results, {
      name: 'meal_plan_week_format',
      realistic: measure(() => {
        formatWeekLabel(week);
        formatWeekRange(week);
        weekDays(week, new Date('2026-03-18T12:00:00'));
      }, 100),
      large: measure(() => {
        for (let i = 0; i < 200; i++) {
          const w = addDays(week, i);
          formatWeekLabel(w);
          formatWeekRange(w);
          weekDays(w, new Date('2026-03-18T12:00:00'));
        }
      }, 12),
    });
  }

  {
    const small = seedDb(12, 10, 12);
    const large = seedDb(40, 16, 40);
    pushSuite(results, {
      name: 'meal_plan_hydrate_and_grocery_preview',
      realistic: measure(() => {
        small.repos.mealPlans.getOrCreateForWeek(small.weekStart);
        buildGroceryPreviewFromPlan(small.repos, { weekStart: small.weekStart });
      }, 20),
      large: measure(() => {
        large.repos.mealPlans.getOrCreateForWeek(large.weekStart);
        buildGroceryPreviewFromPlan(large.repos, { weekStart: large.weekStart });
      }, 8),
    });
  }

  {
    const small = seedDb(30, 8, 0);
    const large = seedDb(200, 12, 0);
    pushSuite(results, {
      name: 'sqlite_recipe_list_search',
      realistic: measure(() => {
        small.repos.recipes.list({ search: 'ingredient-3', sort: 'newest' });
      }, 30),
      large: measure(() => {
        large.repos.recipes.list({ search: 'ingredient-3', sort: 'title_asc' });
      }, 8),
    });
  }

  {
    const small = seedDb(20, 10, 0);
    const large = seedDb(80, 16, 0);
    pushSuite(results, {
      name: 'sqlite_recipe_rw_batch',
      realistic: measure(() => {
        small.db.withTransaction(() => {
          for (let i = 0; i < 10; i++) {
            const id = small.recipeIds[i % small.recipeIds.length]!;
            const recipe = small.repos.recipes.getById(id);
            if (!recipe) continue;
            small.repos.recipes.update(id, {
              title: `${recipe.title}x`,
              ingredients: recipe.ingredients.map((ing, idx) => ({
                name: ing.name,
                quantity: ing.quantity,
                unit: ing.unit,
                position: idx,
              })),
            });
          }
        });
      }, 12),
      large: measure(() => {
        large.db.withTransaction(() => {
          for (let i = 0; i < 25; i++) {
            const id = large.recipeIds[i % large.recipeIds.length]!;
            const recipe = large.repos.recipes.getById(id);
            if (!recipe) continue;
            large.repos.recipes.update(id, {
              title: `${recipe.title}y`,
              ingredients: recipe.ingredients.map((ing, idx) => ({
                name: ing.name,
                quantity: ing.quantity,
                unit: ing.unit,
                position: idx,
              })),
            });
          }
        });
      }, 6),
    });
  }

  {
    const small = seedDb(5, 8, 5);
    const preview = buildGroceryPreviewFromPlan(small.repos, { weekStart: small.weekStart })!;
    const list = small.repos.grocery.create({
      name: preview.listName,
      mealPlanId: preview.mealPlanId,
      items: preview.drafts.map((d, index) => ({
        name: d.name,
        quantity: d.quantity,
        unit: d.unit,
        aisle: d.aisle,
        recipeId: d.recipeId,
        recipeTitle: d.recipeTitle,
        mergeKey: d.mergeKey,
        position: index,
      })),
    });
    const largeItems = Array.from({ length: 2000 }, (_, i) => ({
      ...list.items[i % list.items.length]!,
      id: `g${i}`,
      position: i,
      isCompleted: i % 7 === 0,
      completedAt: i % 7 === 0 ? new Date().toISOString() : null,
    }));
    pushSuite(results, {
      name: 'grocery_group_filter',
      realistic: measure(() => {
        groupGroceryItems(list.items, 'aisle');
        groupGroceryItems(list.items, 'recipe');
      }, 40),
      large: measure(() => {
        groupGroceryItems(largeItems, 'aisle');
        groupGroceryItems(largeItems, 'recipe');
      }, 10),
    });
  }

  {
    const a = makePantry(200);
    const b = makePantry(200);
    pushSuite(results, {
      name: 'pantry_name_match_pairs',
      realistic: measure(() => {
        for (let i = 0; i < 200; i++) pantryNamesMatch(a[i % a.length]!, b[(i * 3) % b.length]!);
      }, 30),
      large: measure(() => {
        for (let i = 0; i < 8000; i++) pantryNamesMatch(a[i % a.length]!, b[(i * 7) % b.length]!);
      }, 8),
    });
  }

  return results;
}

function runToolBenchmarks(): SuiteResult[] {
  const results: SuiteResult[] = [];
  const typecheck = toolTiming('npx', ['tsc', '--noEmit'], 'typecheck');
  results.push({ name: 'tool_typecheck', realistic: typecheck, large: typecheck });

  const lint = toolTiming('npx', ['eslint', '.', '--max-warnings=0'], 'lint');
  results.push({ name: 'tool_lint', realistic: lint, large: lint });

  const jestSample = toolTiming(
    'npx',
    ['jest', '__tests__/score.test.ts', '--runInBand', '--forceExit'],
    'jest-sample',
  );
  results.push({ name: 'tool_jest_sample', realistic: jestSample, large: jestSample });

  return results;
}

function main() {
  const label = process.argv[2] || 'after';
  const includeTools = process.env.PERF_INCLUDE_TOOLS === '1';
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const suites = runSuites();
  if (includeTools) {
    suites.push(...runToolBenchmarks());
  }

  const payload = {
    label,
    capturedAt: new Date().toISOString(),
    node: process.version,
    suites,
  };
  const outPath = path.join(OUT_DIR, `benchmark-${label}.json`);
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log(JSON.stringify(payload, null, 2));
  console.log(`Wrote ${outPath}`);
}

main();
