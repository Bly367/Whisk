/**
 * Larger-N hot paths for speed PRs. Not part of the default Jest suite.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { createRepositories } from '@/data/repositories';
import { createTestDbClient } from '@/data/testing/createTestDb';
import { applyPantryAwareSearch } from '@/features/pantry/search';
import { buildGroceryPreviewFromPlan } from '@/features/shop/generateFromPlan';

type Sample = {
  name: string;
  unit: 'ms';
  iterations: number;
  min: number;
  median: number;
  p95: number;
  mean: number;
};

function summarize(name: string, samples: number[]): Sample {
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, n) => acc + n, 0);
  return {
    name,
    unit: 'ms',
    iterations: sorted.length,
    min: sorted[0] ?? 0,
    median: sorted[Math.floor(sorted.length / 2)] ?? 0,
    p95: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0,
    mean: sorted.length ? sum / sorted.length : 0,
  };
}

function timeSync(iterations: number, fn: () => void): number[] {
  const samples: number[] = [];
  fn();
  for (let i = 0; i < iterations; i += 1) {
    const start = process.hrtime.bigint();
    fn();
    samples.push(Number(process.hrtime.bigint() - start) / 1e6);
  }
  return samples;
}

const samples: Sample[] = [];

describe('scaled hot paths', () => {
  it('recipes.list, pantry boost, grocery generate, grocery.list', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    const recipeIds: string[] = [];
    for (let i = 0; i < 400; i += 1) {
      const recipe = repos.recipes.create({
        title: `Scaled recipe ${i}`,
        ingredients: Array.from({ length: 8 }, (_, j) => ({
          name: j % 2 === 0 ? `eggs ${j}` : `flour ${j}`,
        })),
      });
      recipeIds.push(recipe.id);
    }
    samples.push(
      summarize(
        'scaled.sqlite.recipes.list.400',
        timeSync(20, () => repos.recipes.list()),
      ),
    );

    const listed = repos.recipes.list();
    const pantry = Array.from({ length: 40 }, (_, i) => `eggs ${i % 8}`);
    samples.push(
      summarize(
        'scaled.pantry.boost.400x40',
        timeSync(12, () => {
          applyPantryAwareSearch(listed, pantry, 'boost');
        }),
      ),
    );
    samples.push(
      summarize(
        'scaled.pantry.off.400x40',
        timeSync(12, () => {
          applyPantryAwareSearch(listed, pantry, 'off');
        }),
      ),
    );

    const week = '2026-12-14';
    const plan = repos.mealPlans.getOrCreateForWeek(week);
    for (const id of recipeIds.slice(0, 40)) {
      repos.mealPlans.addEntry({
        mealPlanId: plan.id,
        recipeId: id,
        planDate: week,
        slot: 'dinner',
      });
    }
    samples.push(
      summarize(
        'scaled.grocery.preview.40recipes',
        timeSync(12, () => {
          buildGroceryPreviewFromPlan(repos, { weekStart: week });
        }),
      ),
    );

    for (let i = 0; i < 200; i += 1) {
      repos.grocery.create({ name: `List ${i}`, items: [{ name: `item-${i}` }] });
    }
    samples.push(
      summarize(
        'scaled.sqlite.grocery.list.200',
        timeSync(30, () => repos.grocery.list()),
      ),
    );
  });

  afterAll(() => {
    const out = process.env.TIMING_SCALED_OUT;
    if (!out) return;
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify({ scaled: samples }, null, 2)}\n`);
  });
});
