import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createRepositories } from '@/data/repositories';
import { migrate } from '@/data/database';
import { createTestDbClient } from '@/data/testing/createTestDb';
import { scorePantryCoverage } from '@/features/pantry/coverage';
import { applyPantryAwareSearch } from '@/features/pantry/search';
import { buildGroceryPreviewFromPlan } from '@/features/shop/generateFromPlan';
import type { DbClient } from '@/data/client';
import type { RecipeListItem } from '@/data/contracts';

const root = join(__dirname, '..');

function read(rel: string): string {
  return readFileSync(join(root, rel), 'utf8');
}

describe('speed: recipe batch hydrate and list', () => {
  it('getByIds preserves caller order and skips missing/deleted recipes', () => {
    const db = createTestDbClient();
    const { recipes } = createRepositories(db);
    const a = recipes.create({
      title: 'Alpha',
      ingredients: [{ name: 'egg', quantity: '1' }],
    });
    const b = recipes.create({
      title: 'Beta',
      ingredients: [{ name: 'flour', quantity: '2', unit: 'cup' }],
    });
    const c = recipes.create({ title: 'Gone', ingredients: [{ name: 'salt' }] });
    recipes.softDelete(c.id);

    const loaded = recipes.getByIds([b.id, c.id, a.id, 'missing']);
    expect(loaded.map((r) => r.id)).toEqual([b.id, a.id]);
    expect(loaded[0]?.ingredients.map((i) => i.name)).toEqual(['flour']);
    expect(loaded[1]?.ingredients.map((i) => i.name)).toEqual(['egg']);
  });

  it('list still returns ingredient and tag names after batch hydrate work', () => {
    const db = createTestDbClient();
    const { recipes, tags } = createRepositories(db);
    const tag = tags.upsertByName('Weeknight');
    recipes.create({
      title: 'Lemon Pasta',
      ingredients: [{ name: 'spaghetti' }, { name: 'lemon' }],
      tagIds: [tag.id],
    });
    const listed = recipes.list();
    expect(listed[0]?.ingredientNames).toEqual(expect.arrayContaining(['spaghetti', 'lemon']));
    expect(listed[0]?.tagNames).toContain('Weeknight');
  });

  it('buildGroceryPreviewFromPlan does not getById each recipe', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    const week = '2026-12-14';
    const plan = repos.mealPlans.getOrCreateForWeek(week);
    for (let i = 0; i < 8; i += 1) {
      const recipe = repos.recipes.create({
        title: `R${i}`,
        ingredients: [{ name: `ing-${i}`, quantity: '1' }],
      });
      repos.mealPlans.addEntry({
        mealPlanId: plan.id,
        planDate: week,
        slot: 'dinner',
        recipeId: recipe.id,
      });
    }

    let recipePointGets = 0;
    const wrapped: DbClient = {
      ...db,
      get(sql, params) {
        if (/FROM recipes WHERE id = \?/i.test(sql)) recipePointGets += 1;
        return db.get(sql, params);
      },
    };
    const wrappedRepos = createRepositories(wrapped);
    const preview = buildGroceryPreviewFromPlan(wrappedRepos, { weekStart: week });
    expect(preview?.recipeCount).toBe(8);
    expect(preview?.drafts.length).toBeGreaterThan(0);
    expect(recipePointGets).toBe(0);
  });
});

describe('speed: grocery list index', () => {
  it('creates idx_grocery_lists_active_updated even when user_version is already 2', () => {
    const db = createTestDbClient();
    db.exec('DROP INDEX IF EXISTS idx_grocery_lists_active_updated');
    db.exec('PRAGMA user_version = 2');
    migrate(db);
    const index = db.get<{ name: string }>(
      `SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_grocery_lists_active_updated'`,
    );
    expect(index?.name).toBe('idx_grocery_lists_active_updated');

    const plan = db.all<{ detail: string }>(
      `EXPLAIN QUERY PLAN SELECT * FROM grocery_lists WHERE deleted_at IS NULL ORDER BY updated_at DESC, id ASC`,
    );
    const detail = plan.map((row) => row.detail).join(' ');
    expect(detail).toMatch(/idx_grocery_lists_active_updated/i);
  });
});

describe('speed: pantry matching cache', () => {
  it('still matches whole-word pantry names after caching compiled patterns', () => {
    const coverage = scorePantryCoverage(['fresh eggs', 'unsalted butter'], ['eggs', 'butter']);
    expect(coverage.matchedCount).toBe(2);
    expect(scorePantryCoverage(['eggplant'], ['egg']).matchedCount).toBe(0);
  });

  it('off mode skips coverage scoring and keeps caller order', () => {
    const recipes: RecipeListItem[] = [
      {
        id: 'a',
        title: 'A',
        notes: null,
        sourceUrl: null,
        sourceName: null,
        imageUri: null,
        servings: null,
        prepMinutes: null,
        cookMinutes: null,
        rating: null,
        instructions: [],
        status: 'published',
        isFavorite: false,
        cookedAt: null,
        deletedAt: null,
        createdAt: '',
        updatedAt: '',
        localRevision: 1,
        syncStatus: 'synced_local',
        householdId: null,
        remoteId: null,
        ingredientNames: ['eggs'],
        tagNames: [],
      },
    ];
    const result = applyPantryAwareSearch(recipes, ['eggs'], 'off');
    expect(result.map((r) => r.id)).toEqual(['a']);
    expect(result[0]?.pantryLabel).toBeNull();
    expect(result[0]?.pantryCoverage.matchedCount).toBe(0);
  });
});

describe('speed: defer native whisper until a video import', () => {
  it('does not statically import whisper.rn or the transcribe pipeline from the root graph', () => {
    const whisper = read('import/transcribe/whisper.ts');
    expect(whisper).not.toMatch(/^import \{ initWhisper \} from 'whisper\.rn';/m);
    const autoImport = read('import/autoImport.ts');
    expect(autoImport).not.toMatch(/^import \{ transcribeVideo \} from '@\/import\/transcribe';/m);
    const barrel = read('import/index.ts');
    expect(barrel).not.toMatch(/runAutoImport/);
  });
});
