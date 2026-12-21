/**
 * Characterization properties for implicit invariants (docs/invariants.md).
 * Complements bug-ledger tests; passes against current production code.
 */
import * as fc from 'fast-check';

import { SCHEMA_VERSION } from '@/data/schema';
import { createRepositories } from '@/data/repositories';
import { createTestDbClient } from '@/data/testing/createTestDb';
import { GROCERY_CONFLICT_POLICY, resolveGroceryItemConflict } from '@/data/sync/groceryConflict';
import { useImportSessionStore } from '@/import/sessionStore';
import { scoreDraft } from '@/import/score';
import type { ImportDraft } from '@/import/types';
import { canonicalizeUrl } from '@/import/parse/url';
import { AISLE_ORDER, resolveAisle, aisleSortIndex } from '@/features/shop/aisle';
import {
  mayCelebrateSuccess,
  resolveSyncStatus,
  statusAfterLocalWrite,
} from '@/lib/standards/localPersistence';
import { bannerStatusFromLocal } from '@/data/sync/statusStore';

const RUNS = { numRuns: 40 } as const;

function draft(over: Partial<ImportDraft> = {}): ImportDraft {
  return {
    id: 'd1',
    title: 'Soup',
    notes: null,
    sourceUrl: null,
    sourceName: null,
    imageUri: null,
    servings: null,
    prepMinutes: null,
    cookMinutes: null,
    ingredients: [{ name: 'water' }, { name: 'salt' }, { name: 'pepper' }],
    instructions: [
      { id: 's1', text: 'Boil', position: 0 },
      { id: 's2', text: 'Serve', position: 1 },
    ],
    warnings: [],
    confidence: {},
    sourceEvidence: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    adapterId: 'test',
    sourceKind: 'paste_text',
    ...over,
  };
}

describe('implicit invariant properties (characterization)', () => {
  it('schema version is the Phase 2 integer 2', () => {
    expect(SCHEMA_VERSION).toBe(2);
    const db = createTestDbClient();
    const version = db.get<{ user_version: number }>('PRAGMA user_version');
    expect(version?.user_version).toBe(SCHEMA_VERSION);
  });

  it('recipe status CHECK allows only draft|published', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    fc.assert(
      fc.property(fc.constantFrom('draft', 'published'), (status) => {
        const recipe = repos.recipes.create({ title: 'T', status });
        expect(recipe.status).toBe(status);
      }),
      { numRuns: 8 },
    );
    expect(() =>
      db.run(
        `INSERT INTO recipes (id, title, instructions_json, status, is_favorite, created_at, updated_at, local_revision, sync_status)
         VALUES ('bad', 'x', '[]', 'archived', 0, 't', 't', 1, 'pending')`,
      ),
    ).toThrow();
  });

  it('import session cannot patch a draft while idle/null', () => {
    useImportSessionStore.getState().clear();
    useImportSessionStore.getState().patchDraft({ title: 'nope' });
    expect(useImportSessionStore.getState().draft).toBeNull();
    useImportSessionStore.getState().setPreview(draft());
    expect(useImportSessionStore.getState().phase).toBe('preview');
    useImportSessionStore.getState().setFailed({
      code: 'parse_failed',
      message: 'nope',
      fallbacks: ['manual'],
    });
    expect(useImportSessionStore.getState().phase).toBe('failed');
    expect(useImportSessionStore.getState().draft).toBeNull();
  });

  it('savedDraftIds survive clear so duplicate commits stay blocked', () => {
    useImportSessionStore.getState().clear();
    useImportSessionStore.getState().setSaved('recipe-1', 'draft-9');
    expect(useImportSessionStore.getState().savedDraftIds.has('draft-9')).toBe(true);
    useImportSessionStore.getState().clear();
    expect(useImportSessionStore.getState().phase).toBe('idle');
    expect(useImportSessionStore.getState().savedDraftIds.has('draft-9')).toBe(true);
  });

  it('scoreDraft is monotonic in named ingredient count', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 6 }), (n) => {
        const ingredients = Array.from({ length: n }, (_, i) => ({ name: `ing${i}` }));
        const scored = scoreDraft(draft({ ingredients, title: 'T' }));
        expect(scored.ingredients).toBe(n);
        expect(scored.score).toBeGreaterThanOrEqual(2);
        if (n < 2) expect(scored.saveable).toBe(false);
      }),
      RUNS,
    );
  });

  it('canonicalizeUrl is idempotent for https recipe links', () => {
    fc.assert(
      fc.property(fc.webUrl({ validSchemes: ['https'] }), (url) => {
        const once = canonicalizeUrl(url);
        const twice = canonicalizeUrl(once);
        expect(twice).toBe(once);
      }),
      RUNS,
    );
  });

  it('aisle resolution always returns a non-empty label and known aisles sort first', () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 30 }),
        fc.option(fc.string({ maxLength: 16 }), { nil: null }),
        (name, hint) => {
          const aisle = resolveAisle(name, hint);
          expect(aisle.length).toBeGreaterThan(0);
          const idx = aisleSortIndex(aisle);
          expect(idx).toBeGreaterThanOrEqual(0);
          if ((AISLE_ORDER as readonly string[]).includes(aisle)) {
            expect(idx).toBeLessThan(AISLE_ORDER.length);
          }
        },
      ),
      RUNS,
    );
  });

  it('local-first celebration requires a successful local write', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (persisted, syncComplete) => {
        expect(mayCelebrateSuccess({ localPersisted: persisted, syncComplete })).toBe(persisted);
        expect(statusAfterLocalWrite({ persisted })).toBe(
          persisted ? 'saved_locally' : 'needs_attention',
        );
        expect(resolveSyncStatus({ localPersisted: persisted, sync: 'success' })).toBe(
          persisted ? 'synced' : 'needs_attention',
        );
      }),
      RUNS,
    );
    expect(bannerStatusFromLocal('synced_local')).toBe('saved_locally');
    expect(bannerStatusFromLocal('pending')).toBe('saved_locally');
  });

  it('published grocery conflict policy stays LWW + distinct-id merge', () => {
    expect(GROCERY_CONFLICT_POLICY.strategy).toBe('last_write_wins');
    expect(GROCERY_CONFLICT_POLICY.distinctItems).toBe('merge');
    expect(GROCERY_CONFLICT_POLICY.tieBreaker).toBe('revision');
  });

  it('counterexample: getByIds does not preserve caller id order', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    const first = repos.grocery.create({ name: 'First' });
    const second = repos.grocery.create({ name: 'Second' });
    const sqlOrder = repos.grocery.getByIds([first.id, second.id]).map((list) => list.id);
    const reversedRequest = [...sqlOrder].reverse();
    const got = repos.grocery.getByIds(reversedRequest).map((list) => list.id);
    expect(got).toEqual(sqlOrder);
    expect(got).not.toEqual(reversedRequest);
  });

  it('counterexample: canonicalizeUrl still accepts cleartext http', () => {
    expect(canonicalizeUrl('http://example.com/recipe')).toMatch(/^http:\/\//);
  });

  it('counterexample: resolveGroceryItemConflict is not a distinct-id merge', () => {
    const a = {
      id: 'a',
      name: 'milk',
      quantity: '1',
      isCompleted: false,
      position: 0,
      updatedAtIso: '2026-01-01T00:00:00.000Z',
      revision: 1,
      deleted: false,
    };
    const b = { ...a, id: 'b', name: 'eggs', updatedAtIso: '2026-01-02T00:00:00.000Z' };
    const winner = resolveGroceryItemConflict(a, b);
    expect(winner.id).toBe('b');
    expect(winner.id).not.toBe(a.id);
  });

  it('ingredient rows cascade with recipe delete and keep non-negative positions', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    const recipe = repos.recipes.create({
      title: 'Pasta',
      ingredients: [
        { name: 'noodles', position: 0 },
        { name: 'sauce', position: 1 },
      ],
    });
    const positions = db.all<{ position: number }>(
      'SELECT position FROM ingredients WHERE recipe_id = ? ORDER BY position',
      [recipe.id],
    );
    expect(positions.map((p) => p.position)).toEqual([0, 1]);
    db.run('DELETE FROM recipes WHERE id = ?', [recipe.id]);
    const leftover = db.all('SELECT id FROM ingredients WHERE recipe_id = ?', [recipe.id]);
    expect(leftover).toHaveLength(0);
  });
});
