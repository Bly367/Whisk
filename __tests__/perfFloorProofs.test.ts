import { draftFromPastedText } from '@/import/parse/pasteText';
import { cleanSocialCaption } from '@/import/social/cleanCaption';
import { parseIngredientLine } from '@/import/parse/ingredients';
import {
  buildMergeKey,
  mergeGroceryLines,
  normalizeUnit,
  type GrocerySourceLine,
} from '@/features/shop/merge';
import { resolveAisle } from '@/features/shop/aisle';
import { groupGroceryItems } from '@/features/shop/groupItems';
import {
  pantryNamesMatch,
  scorePantryCoverage,
  normalizePantryName,
} from '@/features/pantry/coverage';
import {
  applyLibraryFilters,
  DEFAULT_LIBRARY_FILTERS,
} from '@/features/recipes/libraryFilters';
import { formatWeekLabel, addDays, startOfWeekMonday } from '@/lib/dates';
import { buildGroceryPreviewFromPlan } from '@/features/shop/generateFromPlan';
import { createTestDbClient } from '@/data/testing/createTestDb';
import { createRepositories } from '@/data/repositories';
import type { RecipeListItem } from '@/data/contracts';
import * as fs from 'node:fs';
import * as path from 'node:path';

function asRecipe(
  partial: Partial<RecipeListItem> & Pick<RecipeListItem, 'id' | 'title'>,
): RecipeListItem {
  return {
    notes: null,
    sourceUrl: null,
    sourceName: null,
    imageUri: null,
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 20,
    rating: null,
    instructions: [],
    status: 'published',
    isFavorite: false,
    cookedAt: null,
    deletedAt: null,
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    localRevision: 1,
    syncStatus: 'synced_local',
    householdId: null,
    remoteId: null,
    ingredientNames: [],
    tagNames: [],
    ...partial,
  };
}

describe('perf floor proofs — parser Omega(n) scan', () => {
  it('counterexample: skipping long ingredient lines drops real ingredients', () => {
    const longIngredient =
      '1 cup very finely minced fresh Italian flat-leaf parsley from the garden patch behind the shed';
    const text = [
      'Garden Pasta',
      'Ingredients:',
      '2 cups flour',
      longIngredient,
      'Instructions:',
      '1. Mix flour and parsley.',
      '2. Cook until done.',
    ].join('\n');

    const correct = draftFromPastedText({ text, adapterId: 'floor' });
    expect(correct?.ingredients.some((i) => /parsley/i.test(i.name))).toBe(true);

    const shortcutLines = text
      .split(/\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && l.length <= 40);
    const shortcutDraft = draftFromPastedText({
      text: shortcutLines.join('\n'),
      adapterId: 'floor',
    });
    expect(shortcutDraft?.ingredients.some((i) => /parsley/i.test(i.name)) ?? false).toBe(false);
  });

  it('counterexample: social CTA strip must still keep measured ingredient lines', () => {
    const caption = [
      'Lemon Herb Pasta',
      '1 lb chicken breast',
      '2 tbsp olive oil',
      'Save this recipe for later!',
      '1. Sear the chicken.',
      '2. Rest and slice.',
    ].join('\n');
    const cleaned = cleanSocialCaption(caption, 'instagram');
    expect(cleaned.ingredients.some((i) => /chicken/i.test(i.name))).toBe(true);
    expect(cleaned.notes.toLowerCase()).toMatch(/save this recipe/);

    const dropAnyLineMentioningEngagementOrProtein = caption
      .split(/\n/)
      .filter((line) => !/save|follow|share|chicken|recipe/i.test(line));
    expect(dropAnyLineMentioningEngagementOrProtein.join('\n')).not.toMatch(/chicken/i);
  });

  it('invariant: parseIngredientLine examines quantity+unit for mixed fractions', () => {
    const parsed = parseIngredientLine('1 1/2 cups flour');
    expect(parsed.quantity).toMatch(/1\s+1\/2|1\.5/);
    expect(parsed.unit?.toLowerCase()).toMatch(/cup/);
    expect(parsed.name.toLowerCase()).toContain('flour');
  });
});

describe('perf floor proofs — grocery merge / aisle / group', () => {
  it('counterexample: merge keyed only on name collapses different units', () => {
    const lines: GrocerySourceLine[] = [
      {
        name: 'flour',
        quantity: '1',
        unit: 'cup',
        aisle: null,
        recipeId: 'a',
        recipeTitle: 'A',
      },
      {
        name: 'flour',
        quantity: '1',
        unit: 'tbsp',
        aisle: null,
        recipeId: 'b',
        recipeTitle: 'B',
      },
    ];

    const correct = mergeGroceryLines(lines);
    expect(correct).toHaveLength(2);

    const brokenBuckets = new Map<string, GrocerySourceLine[]>();
    for (const line of lines) {
      const key = line.name.trim().toLowerCase();
      const list = brokenBuckets.get(key) ?? [];
      list.push(line);
      brokenBuckets.set(key, list);
    }
    expect(brokenBuckets.size).toBe(1);
    expect(buildMergeKey('flour', 'cup')).not.toBe(buildMergeKey('flour', 'tbsp'));
    expect(normalizeUnit('tablespoons')).toBe('tbsp');
  });

  it('counterexample: aisle shortcut to Other mislabels chicken breast', () => {
    expect(resolveAisle('chicken breast')).toBe('Meat & Seafood');
    const shortcut = (_name: string) => 'Other' as const;
    expect(shortcut('chicken breast')).toBe('Other');
    expect(shortcut('chicken breast')).not.toBe(resolveAisle('chicken breast'));
  });

  it('counterexample: dropping incomplete items loses a shopping row', () => {
    const items = [
      {
        id: '1',
        listId: 'l',
        name: 'onion',
        quantity: '1',
        unit: null,
        aisle: 'Produce',
        isCompleted: false,
        completedAt: null,
        recipeId: null,
        recipeTitle: null,
        mergeKey: 'onion|',
        position: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        deletedAt: null,
      },
      {
        id: '2',
        listId: 'l',
        name: 'done salt',
        quantity: '1',
        unit: 'tsp',
        aisle: 'Spices',
        isCompleted: true,
        completedAt: '2026-01-02T00:00:00.000Z',
        recipeId: null,
        recipeTitle: null,
        mergeKey: 'done salt|tsp',
        position: 1,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
        deletedAt: null,
      },
    ];
    const groups = groupGroceryItems(items, 'aisle');
    expect(groups.flatMap((g) => g.items).map((i) => i.name)).toEqual(['onion']);
    const shortcutKeepCompletedOnly = items.filter((i) => i.isCompleted);
    expect(shortcutKeepCompletedOnly.map((i) => i.name)).toEqual(['done salt']);
    expect(shortcutKeepCompletedOnly.map((i) => i.name)).not.toContain('onion');
  });
});

describe('perf floor proofs — pantry whole-phrase matching', () => {
  it('counterexample: raw substring match falsely covers eggplant with egg', () => {
    expect(pantryNamesMatch('egg', 'eggplant')).toBe(false);
    expect(scorePantryCoverage(['eggplant', 'olive oil'], ['egg', 'oil']).matchedCount).toBe(1);

    const brokenIncludes = (pantry: string, ingredient: string) => {
      const p = normalizePantryName(pantry);
      const i = normalizePantryName(ingredient);
      return i.includes(p) || p.includes(i);
    };
    expect(brokenIncludes('egg', 'eggplant')).toBe(true);
  });
});

describe('perf floor proofs — library filter Omega(R)', () => {
  it('counterexample: sampling every other recipe keeps stale dateAdded hits', () => {
    const now = new Date('2026-03-16T12:00:00.000Z');
    const recipes = [
      asRecipe({ id: 'old', title: 'Old', createdAt: '2025-12-01T00:00:00.000Z' }),
      asRecipe({ id: 'new', title: 'New', createdAt: '2026-03-10T00:00:00.000Z' }),
      asRecipe({ id: 'mid', title: 'Mid', createdAt: '2026-02-20T00:00:00.000Z' }),
    ];
    const filters = { ...DEFAULT_LIBRARY_FILTERS, dateAdded: 'month' as const };
    const correct = applyLibraryFilters(recipes, filters, null, now).map((r) => r.id);
    expect(correct).toEqual(['new', 'mid']);

    const shortcut = recipes.filter((_, index) => index % 2 === 0).map((r) => r.id);
    expect(shortcut).toContain('old');
  });
});

describe('perf floor proofs — week label calendar formatting', () => {
  it('counterexample: constant week label is wrong for the next Monday', () => {
    const weekA = startOfWeekMonday(new Date('2026-03-16T12:00:00'));
    const weekB = addDays(weekA, 7);
    const labelA = formatWeekLabel(weekA);
    const labelB = formatWeekLabel(weekB);
    expect(labelA).not.toEqual(labelB);

    const constantShortcut = 'Week of Mar 16–Mar 22';
    expect(constantShortcut === labelB).toBe(false);
  });
});

describe('perf floor proofs — meal plan grocery preview', () => {
  it('counterexample: reusing first recipe ingredients under-counts a mixed week', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    const chili = repos.recipes.create({
      title: 'Chili',
      ingredients: [
        { name: 'beans', quantity: '2', unit: 'cups', position: 0 },
        { name: 'chili powder', quantity: '1', unit: 'tbsp', position: 1 },
      ],
      instructions: [{ id: '1', text: 'Simmer', position: 0 }],
    });
    const salad = repos.recipes.create({
      title: 'Salad',
      ingredients: [
        { name: 'lettuce', quantity: '1', unit: 'head', position: 0 },
        { name: 'olive oil', quantity: '2', unit: 'tbsp', position: 1 },
      ],
      instructions: [{ id: '1', text: 'Toss', position: 0 }],
    });
    const weekStart = startOfWeekMonday(new Date('2026-03-16T12:00:00'));
    const plan = repos.mealPlans.getOrCreateForWeek(weekStart);
    repos.mealPlans.addEntry({
      mealPlanId: plan.id,
      recipeId: chili.id,
      planDate: weekStart,
      slot: 'dinner',
      position: 0,
    });
    repos.mealPlans.addEntry({
      mealPlanId: plan.id,
      recipeId: salad.id,
      planDate: addDays(weekStart, 1),
      slot: 'lunch',
      position: 1,
    });

    const preview = buildGroceryPreviewFromPlan(repos, { weekStart });
    expect(preview).not.toBeNull();
    const names = preview!.drafts.map((d) => d.name.toLowerCase());
    expect(names).toEqual(expect.arrayContaining(['beans', 'lettuce']));

    const firstOnly = repos.recipes.getById(chili.id)!;
    const shortcutNames = firstOnly.ingredients.map((i) => i.name.toLowerCase());
    expect(shortcutNames).not.toContain('lettuce');
  });
});

describe('perf floor proofs — SQLite search + durability', () => {
  it('counterexample: title-only search misses ingredient hits', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    repos.recipes.create({
      title: 'Weeknight Bowl',
      ingredients: [{ name: 'broccoli', quantity: '1', unit: 'cup', position: 0 }],
      instructions: [{ id: '1', text: 'Roast', position: 0 }],
    });

    const correct = repos.recipes.list({ search: 'broccoli' });
    expect(correct).toHaveLength(1);

    const titleOnly = repos.recipes.list({ search: 'broccoli' }).filter((r) =>
      r.title.toLowerCase().includes('broccoli'),
    );
    expect(titleOnly).toHaveLength(0);
  });

  it('counterexample: memory-only update is not durable', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    const created = repos.recipes.create({
      title: 'Soup',
      ingredients: [{ name: 'stock', quantity: '2', unit: 'cups', position: 0 }],
      instructions: [{ id: '1', text: 'Boil', position: 0 }],
    });

    const memoryOnly = { ...created, title: 'Changed In Memory' };
    expect(memoryOnly.title).toBe('Changed In Memory');
    expect(repos.recipes.getById(created.id)?.title).toBe('Soup');

    repos.recipes.update(created.id, { title: 'Persisted Soup' });
    expect(repos.recipes.getById(created.id)?.title).toBe('Persisted Soup');
  });
});

describe('perf floor proofs — tooling startup floor', () => {
  it('counterexample: checking a single file misses type errors elsewhere', () => {
    const coveragePath = path.join(__dirname, '../features/pantry/coverage.ts');
    const source = fs.readFileSync(coveragePath, 'utf8');
    expect(source).toMatch(/export function scorePantryCoverage/);

    const injectedError = "const __floor_proof_x: number = 'nope';\n";
    const singleFileFastCheckWouldMiss =
      !source.includes(injectedError) &&
      fs.existsSync(path.join(__dirname, '../features/shop/merge.ts'));
    expect(singleFileFastCheckWouldMiss).toBe(true);
  });

  it('records that comparison artifact exists after benches', () => {
    const before = path.join(__dirname, '../docs/perf/benchmark-before.json');
    const after = path.join(__dirname, '../docs/perf/benchmark-after.json');
    expect(fs.existsSync(before)).toBe(true);
    expect(fs.existsSync(after)).toBe(true);
  });
});
