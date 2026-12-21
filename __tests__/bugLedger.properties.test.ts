/**
 * Characterization / regression harness — bug-ledger property tests.
 *
 * Locks behaviors that prior fix commits restored. These tests are expected to
 * pass against current `main`; they are not a red→green feature TDD cycle.
 * See docs/bug-ledger.md for SHA → property mapping.
 */
import * as fc from 'fast-check';
import type { ShareIntent } from 'expo-share-intent';

import { createRecipeAutosave } from '@/data/autosave';
import { createRepositories } from '@/data/repositories';
import { useSyncStatusStore } from '@/data/sync/statusStore';
import { createSyncClient } from '@/data/sync/syncClient';
import { useAuthSessionStore } from '@/data/sync/authSession';
import { createMemorySecureTokenStorage } from '@/data/sync/secureTokenStorage';
import {
  resolveGroceryItemConflict,
  shouldApplyRemoteGroceryWrite,
  type GroceryConflictCandidate,
} from '@/data/sync/groceryConflict';
import { createGroceryRealtimeHub } from '@/data/sync/groceryRealtime';
import { createTestDbClient } from '@/data/testing/createTestDb';
import {
  collectTimersNeedingAudibleCue,
  shouldSignalAudio,
  type CookTimer,
} from '@/features/cook/cookTimers';
import {
  isPantryUiSoftDeleteAllowed,
  refusePantryUiSoftDelete,
} from '@/features/pantry/destructivePolicy';
import {
  defaultLaterTargetDate,
  filterLaterWeekDates,
  isLaterPlanDate,
  scheduleLeftovers,
} from '@/features/plan-templates/leftoversWorkflow';
import {
  preferUnit,
  scaleFactor,
  isUnitSystemAvailable,
  type UnitSystem,
} from '@/features/recipes/scale';
import { mergeGroceryLines, normalizeUnit, type GrocerySourceLine } from '@/features/shop/merge';
import { createHouseholdCollaboration } from '@/features/household/collaboration';
import { useSessionStore } from '@/features/trust/sessionStore';
import { sanitizeCompatImageUri, sanitizeCompatSourceUrl } from '@/import/compat/safeUrl';
import { isPublicHttpsUrl } from '@/import/net/publicUrl';
import { parseIngredientLine } from '@/import/parse/ingredients';
import { normalizeOcrText } from '@/import/parse/normalize';
import { canonicalizeUrl, extractUrl } from '@/import/parse/url';
import { groundParsedRecipe, type ParsedRecipe } from '@/import/parse/structured';
import { parseShareIntent } from '@/import/shareIntent';
import { consumeSharePayload, setSharePayload } from '@/import/sharePayload';
import { useSharePayloadStore } from '@/import/sharePayloadStore';
import { cleanSocialCaption } from '@/import/social/cleanCaption';
import { assertAllowedCaptureSourceUrl, isAllowedCaptureScheme } from '@/lib/extension/schemes';
import { addDays, daysBetween, startOfWeekMonday } from '@/lib/dates';
import { weekDays } from '@/components/plan/weekUtils';

const RUNS = { numRuns: 40 } as const;
const RUNS_DB = { numRuns: 16 } as const;

const isoDateArb = fc
  .record({
    y: fc.integer({ min: 1990, max: 2035 }),
    m: fc.integer({ min: 1, max: 12 }),
    d: fc.integer({ min: 1, max: 28 }),
  })
  .map(({ y, m, d }) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);

function shareIntent(partial: Partial<ShareIntent>): ShareIntent {
  return {
    text: null,
    webUrl: null,
    files: null,
    meta: undefined,
    type: null,
    ...partial,
  };
}

function candidate(
  over: Partial<GroceryConflictCandidate> & Pick<GroceryConflictCandidate, 'id'>,
): GroceryConflictCandidate {
  return {
    name: 'milk',
    quantity: '1',
    isCompleted: false,
    position: 0,
    updatedAtIso: '2026-01-01T00:00:00.000Z',
    revision: 1,
    deleted: false,
    ...over,
  };
}

function dummyTimer(id: string, completionSignaled: boolean): CookTimer {
  return {
    id,
    label: id,
    durationMs: 1000,
    startedAt: 0,
    remainingMs: 0,
    status: 'completed',
    completionSignaled,
  };
}

describe('bug-ledger properties (characterization)', () => {
  it('DST-safe calendar weeks stay seven consecutive YYYY-MM-DD days (#42)', () => {
    fc.assert(
      fc.property(isoDateArb, (anyDate) => {
        const weekStart = startOfWeekMonday(
          new Date(
            Number(anyDate.slice(0, 4)),
            Number(anyDate.slice(5, 7)) - 1,
            Number(anyDate.slice(8, 10)),
          ),
        );
        const days = weekDays(weekStart, new Date(2026, 2, 8));
        expect(days).toHaveLength(7);
        expect(days[0]?.date).toBe(weekStart);
        for (let i = 1; i < days.length; i += 1) {
          expect(daysBetween(days[i - 1]!.date, days[i]!.date)).toBe(1);
        }
        expect(daysBetween(weekStart, addDays(weekStart, 6))).toBe(6);
      }),
      RUNS,
    );
    // US Pacific DST spring-forward week containing 2026-03-08
    expect(weekDays('2026-03-02').map((d) => d.date)).toEqual([
      '2026-03-02',
      '2026-03-03',
      '2026-03-04',
      '2026-03-05',
      '2026-03-06',
      '2026-03-07',
      '2026-03-08',
    ]);
  });

  it('leftovers target dates are strictly after the source meal (#P2-W5)', () => {
    fc.assert(
      fc.property(isoDateArb, fc.integer({ min: -14, max: 14 }), (source, delta) => {
        const target = addDays(source, delta);
        expect(isLaterPlanDate(source, target)).toBe(delta > 0);
        const week = weekDays(
          startOfWeekMonday(
            new Date(
              Number(source.slice(0, 4)),
              Number(source.slice(5, 7)) - 1,
              Number(source.slice(8, 10)),
            ),
          ),
        );
        const later = filterLaterWeekDates(source, week);
        expect(later.every((d) => d.date > source)).toBe(true);
        const def = defaultLaterTargetDate(source, week);
        if (def) expect(def > source).toBe(true);
        else expect(later).toHaveLength(0);
      }),
      RUNS,
    );
  });

  it('scheduleLeftovers rejects same-day or earlier targets (#P2-W5)', () => {
    fc.assert(
      fc.property(isoDateArb, fc.integer({ min: -7, max: 0 }), (source, delta) => {
        const db = createTestDbClient();
        const repos = createRepositories(db);
        const plan = repos.mealPlans.getOrCreateForWeek(
          startOfWeekMonday(
            new Date(
              Number(source.slice(0, 4)),
              Number(source.slice(5, 7)) - 1,
              Number(source.slice(8, 10)),
            ),
          ),
        );
        const entry = repos.mealPlans.addEntry({
          mealPlanId: plan.id,
          planDate: source,
          slot: 'dinner',
        });
        expect(() =>
          scheduleLeftovers(repos, {
            sourceMealPlanEntryId: entry.id,
            targetPlanDate: addDays(source, delta),
            targetSlot: 'lunch',
          }),
        ).toThrow(/later plan date/i);
      }),
      RUNS_DB,
    );
  });

  it('OS share intent keeps multiline captions (#37)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,16}$/), { minLength: 2, maxLength: 6 }),
        (lines) => {
          const caption = lines.join('\n');
          const url = 'https://www.instagram.com/reel/AbC123/';
          const parsed = parseShareIntent(
            shareIntent({
              webUrl: url,
              text: `${caption}\n${url}`,
              type: 'weburl',
            }),
          );
          expect(parsed?.url).toBe(url);
          expect(parsed?.caption).toBe(caption);
          expect(parsed?.caption?.includes('\n')).toBe(true);
        },
      ),
      RUNS,
    );
  });

  it('hostile share URLs fail closed (#28 / SECURITY)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('javascript:', 'file:', 'data:', 'vbscript:', 'about:', 'blob:'),
        fc.string({ minLength: 1, maxLength: 20 }),
        (scheme, rest) => {
          const hostile = `${scheme}${rest.replace(/\s/g, '')}`;
          expect(parseShareIntent(shareIntent({ webUrl: hostile, text: hostile }))).toBeNull();
        },
      ),
      RUNS,
    );
  });

  it('share payload consume/take is one-shot (#46 cleanup)', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 40 }), (caption) => {
        setSharePayload({ caption, text: caption });
        const first = consumeSharePayload();
        expect(first?.caption).toBe(caption);
        expect(consumeSharePayload()).toBeNull();

        useSharePayloadStore.getState().setPayload({ caption, text: caption });
        expect(useSharePayloadStore.getState().takePayload()?.caption).toBe(caption);
        expect(useSharePayloadStore.getState().takePayload()).toBeNull();
      }),
      RUNS,
    );
  });

  it('caption cleanup keeps a title and never emits empty ingredient names (#30/#31)', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9 ]{2,24}$/),
        fc.array(fc.constantFrom('1 cup flour', '2 tbsp oil', '1 tsp salt', '3 eggs'), {
          minLength: 1,
          maxLength: 4,
        }),
        (title, ings) => {
          const caption = [
            `${title}.`,
            'Ingredients:',
            ...ings,
            'Instructions:',
            '1. Mix everything.',
          ].join('\n');
          const cleaned = cleanSocialCaption(caption, 'Instagram');
          expect(cleaned.title.trim().length).toBeGreaterThan(0);
          expect(cleaned.ingredients.every((i) => i.name.trim().length > 0)).toBe(true);
          cleaned.steps.forEach((step, i) => expect(step.position).toBe(i));
        },
      ),
      RUNS,
    );
  });

  it('social CTA lines land in notes rather than ingredients (#31)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(
          'Link in bio',
          'Save this recipe for later',
          'Follow me for more',
          'Share this with a friend',
        ),
        (cta) => {
          const cleaned = cleanSocialCaption(
            `Garlic noodles\nIngredients:\n1 cup flour\n${cta}\nInstructions:\n1. Stir.`,
            'TikTok',
          );
          expect(cleaned.notes.toLowerCase()).toContain(cta.toLowerCase().slice(0, 8));
          expect(cleaned.ingredients.map((i) => i.name.toLowerCase()).join(' ')).not.toContain(
            'link in bio',
          );
        },
      ),
      RUNS,
    );
  });

  it('parser grounding drops ingredients whose tokens are absent from source (#47)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('chicken', 'rice', 'lemon', 'garlic', 'salmon'),
        fc.constantFrom('unicornsteak', 'dragonfruitjam', 'mooncheese'),
        (real, invented) => {
          const recipe: ParsedRecipe = {
            title: 'Test',
            ingredients: [
              { name: real, quantity: '1', unit: null, note: null },
              { name: invented, quantity: '1', unit: null, note: null },
            ],
            steps: ['Cook it'],
            parser: 'openai',
          };
          const grounded = groundParsedRecipe(recipe, `Use ${real} and water.`);
          expect(grounded).not.toBeNull();
          const names = grounded!.ingredients.map((i) => i.name.toLowerCase());
          expect(names).toContain(real);
          expect(names).not.toContain(invented);
        },
      ),
      RUNS,
    );
  });

  it('compat and extension URL allowlists reject hostile schemes (#P2-W6/#P2-W7)', () => {
    const hostile = fc.constantFrom(
      'javascript:alert(1)',
      'file:///etc/passwd',
      'data:text/html,hi',
      'http://example.com/recipe',
      'ftp://example.com/x',
    );
    fc.assert(
      fc.property(hostile, (url) => {
        expect(sanitizeCompatSourceUrl(url)).toBeNull();
        expect(sanitizeCompatImageUri(url)).toBeNull();
        expect(() => assertAllowedCaptureSourceUrl(url)).toThrow();
      }),
      RUNS,
    );
    fc.assert(
      fc.property(fc.webUrl({ validSchemes: ['https'] }), (url) => {
        expect(sanitizeCompatSourceUrl(url)).toBeTruthy();
        expect(sanitizeCompatImageUri(url)).toBeTruthy();
        expect(assertAllowedCaptureSourceUrl(url)).toBeTruthy();
      }),
      RUNS,
    );
    expect(sanitizeCompatSourceUrl('whisk-compat://pack/demo')).toMatch(/^whisk-compat:/);
    expect(isAllowedCaptureScheme('whisk')).toBe(true);
    expect(isAllowedCaptureScheme('http:')).toBe(false);
  });

  it('public import URLs must be https and non-private', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(
          'https://localhost/x',
          'https://127.0.0.1/x',
          'https://10.0.0.5/x',
          'https://192.168.1.9/x',
          'http://example.com/recipe',
          'https://printer.local/x',
        ),
        (url) => {
          expect(isPublicHttpsUrl(url)).toBe(false);
        },
      ),
      RUNS,
    );
    expect(isPublicHttpsUrl('https://example.com/recipe')).toBe(true);
  });

  it('extractUrl strips trailing punctuation and canonicalize drops tracking params', () => {
    fc.assert(
      fc.property(fc.constantFrom('.', ',', ')', '!', '?'), (punct) => {
        const url = 'https://Example.com/path';
        expect(extractUrl(`see ${url}${punct} next`)).toBe(url);
        const canon = canonicalizeUrl(`${url}?utm_source=ig&igsh=abc#frag`);
        expect(canon).not.toMatch(/utm_source|igsh|#/);
        expect(canon.startsWith('https://example.com/')).toBe(true);
      }),
      RUNS,
    );
  });

  it('grocery LWW: later timestamp wins; equal time uses higher revision (#P2-W3)', () => {
    const isoArb = fc
      .integer({ min: 1_700_000_000_000, max: 1_800_000_000_000 })
      .map((ms) => new Date(ms).toISOString());
    fc.assert(
      fc.property(isoArb, isoArb, fc.nat({ max: 20 }), fc.nat({ max: 20 }), (t1, t2, r1, r2) => {
        const a = candidate({ id: 'item-1', updatedAtIso: t1, revision: r1 });
        const b = candidate({ id: 'item-1', updatedAtIso: t2, revision: r2 });
        const winner = resolveGroceryItemConflict(a, b);
        if (t1 !== t2) {
          expect(winner.updatedAtIso).toBe(t1 > t2 ? t1 : t2);
        } else {
          expect(winner.revision).toBe(Math.max(r1, r2));
        }
        const local = candidate({ id: 'item-1', updatedAtIso: t1, revision: r1 });
        const incoming = candidate({ id: 'item-1', updatedAtIso: t2, revision: r2 });
        if (t2 > t1 || (t2 === t1 && r2 > r1)) {
          expect(shouldApplyRemoteGroceryWrite(local, incoming)).toBe(true);
        }
        if (t2 < t1 || (t2 === t1 && r2 < r1)) {
          expect(shouldApplyRemoteGroceryWrite(local, incoming)).toBe(false);
        }
      }),
      RUNS,
    );
  });

  it('grocery getByIds omits unknown/deleted lists and sorts by updated_at DESC', () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 5 }), (count) => {
        const db = createTestDbClient();
        const repos = createRepositories(db);
        const created = Array.from({ length: count }, (_, i) =>
          repos.grocery.create({ name: `List ${i}` }),
        );
        const gone = created[0]!;
        repos.grocery.softDeleteList(gone.id);
        const missing = 'missing-list-id';
        const requested = [...created.map((l) => l.id).reverse(), missing];
        const got = repos.grocery.getByIds(requested);
        expect(got.map((l) => l.id)).not.toContain(gone.id);
        expect(got.map((l) => l.id)).not.toContain(missing);
        expect(repos.grocery.getByIds([])).toEqual([]);
        for (let i = 1; i < got.length; i += 1) {
          const prev = got[i - 1]!;
          const cur = got[i]!;
          const ordered =
            prev.updatedAt > cur.updatedAt ||
            (prev.updatedAt === cur.updatedAt && prev.id <= cur.id);
          expect(ordered).toBe(true);
        }
      }),
      RUNS_DB,
    );
  });

  it('realtime grocery apply rejects tenant mismatch and stale writes (#P2-W3)', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    const collab = createHouseholdCollaboration(repos);
    const list = repos.grocery.create({ name: 'Shared', householdId: 'hh-a' });
    const hub = createGroceryRealtimeHub({
      transport: {
        subscribe: async () => () => {},
        publish: async () => {},
      },
      collaboration: collab,
      grocery: repos.grocery,
    });
    const mismatch = hub.applyEvent({
      kind: 'item_upsert',
      householdId: 'hh-b',
      listId: list.id,
      actorUserId: 'u1',
      updatedAtIso: '2026-06-01T00:00:00.000Z',
      revision: 2,
      item: {
        id: 'remote-item',
        name: 'eggs',
        quantity: '6',
        unit: null,
        aisle: null,
        isCompleted: false,
        completedAt: null,
        recipeId: null,
        recipeTitle: null,
        mergeKey: null,
        position: 0,
        deleted: false,
      },
    });
    expect(mismatch).toEqual({ applied: false, reason: 'tenant_mismatch' });

    const item = repos.grocery.addItem(list.id, { name: 'milk', quantity: '1' });
    const stale = hub.applyEvent({
      kind: 'item_upsert',
      householdId: 'hh-a',
      listId: list.id,
      actorUserId: 'u1',
      updatedAtIso: '2000-01-01T00:00:00.000Z',
      revision: 0,
      item: {
        id: item.id,
        name: 'stolen',
        quantity: '99',
        unit: null,
        aisle: null,
        isCompleted: false,
        completedAt: null,
        recipeId: null,
        recipeTitle: null,
        mergeKey: null,
        position: 0,
        deleted: false,
      },
    });
    expect(stale.applied).toBe(false);
    expect(repos.grocery.getItemById(item.id)?.name).toBe('milk');
  });

  it('core domain rows persist householdId when provided (#P2-W2)', () => {
    fc.assert(
      fc.property(fc.uuid(), (householdId) => {
        const db = createTestDbClient();
        const repos = createRepositories(db);
        const recipe = repos.recipes.create({ title: 'Soup', householdId });
        expect(recipe.householdId).toBe(householdId);
        expect(repos.recipes.getById(recipe.id)?.householdId).toBe(householdId);
        const list = repos.grocery.create({ name: 'Shop', householdId });
        expect(list.householdId).toBe(householdId);
        const plan = repos.mealPlans.getOrCreateForWeek('2026-03-02', { householdId });
        expect(plan.householdId).toBe(householdId);
      }),
      RUNS_DB,
    );
  });

  it('guest hydrate without tokens stays guest (#P2-W1)', async () => {
    await useSessionStore.getState().setMode('signed_in');
    useAuthSessionStore.getState().configureForTests({
      storage: createMemorySecureTokenStorage(),
    });
    await useAuthSessionStore.getState().hydrate();
    expect(useAuthSessionStore.getState().mode).toBe('guest');
    expect(useAuthSessionStore.getState().identity).toBeNull();
    expect(useSessionStore.getState().mode).toBe('guest');
  });

  it('sync never claims success on guest skip or partial remote reject (#P2-W1)', async () => {
    useSyncStatusStore.getState().resetToLocalOk();
    const guestClient = createSyncClient({
      transport: {
        push: async () => ({ accepted: ['a'], rejected: [] }),
        pull: async () => ({ items: [], serverTimeIso: new Date().toISOString() }),
      },
      getTokens: async () => null,
    });
    const guest = await guestClient.persistLocalThenSync({
      localWrite: () => 'ok',
      pushRequest: {
        householdId: null,
        items: [{ localId: 'a', kind: 'recipe', revision: 1, body: {} }],
      },
    });
    expect(guest.remote).toEqual({ skipped: 'guest' });
    expect(useSyncStatusStore.getState().status).not.toBe('synced');

    useSyncStatusStore.getState().resetToLocalOk();
    const partialClient = createSyncClient({
      transport: {
        push: async (request) => ({
          accepted: request.items.slice(0, 1).map((i) => i.localId),
          rejected: request.items.slice(1).map((i) => ({ localId: i.localId, reason: 'nope' })),
        }),
        pull: async () => ({ items: [], serverTimeIso: new Date().toISOString() }),
      },
      getTokens: async () => ({
        accessToken: 't',
        refreshToken: 'r',
        expiresAtIso: null,
      }),
    });
    await partialClient.persistLocalThenSync({
      localWrite: () => 'ok',
      pushRequest: {
        householdId: null,
        items: [
          { localId: 'a', kind: 'recipe', revision: 1, body: {} },
          { localId: 'b', kind: 'recipe', revision: 1, body: {} },
        ],
      },
    });
    expect(useSyncStatusStore.getState().status).toBe('needs_attention');
  });

  it('unit preference never remaps labels without conversion (#W3)', () => {
    fc.assert(
      fc.property(
        fc.option(fc.string({ maxLength: 12 }), { nil: null }),
        fc.constantFrom<UnitSystem>('original', 'metric', 'imperial'),
        (unit, system) => {
          expect(preferUnit(unit, system)).toBe(unit?.trim() || null);
        },
      ),
      RUNS,
    );
    expect(isUnitSystemAvailable('metric')).toBe(false);
    expect(isUnitSystemAvailable('imperial')).toBe(false);
    expect(isUnitSystemAvailable('original')).toBe(true);
  });

  it('scaleFactor is 1 for non-positive servings and target/base otherwise', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -10, max: 20, noNaN: true }),
        fc.double({ min: -10, max: 20, noNaN: true }),
        (base, target) => {
          const factor = scaleFactor(base, target);
          if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(target) || target <= 0) {
            expect(factor).toBe(1);
          } else {
            expect(factor).toBeCloseTo(target / base, 10);
          }
        },
      ),
      RUNS,
    );
  });

  it('anonymous autosave reuses one draft id per session (#W2)', async () => {
    const db = createTestDbClient();
    const autosave = createRecipeAutosave(db, { debounceMs: 0 });
    const first = await autosave.saveDraft({ patch: { title: 'One' } });
    const second = await autosave.saveDraft({ patch: { title: 'Two' } });
    expect(second.recipe.id).toBe(first.recipe.id);
    expect(autosave.getSessionDraftId()).toBe(first.recipe.id);
    const repos = createRepositories(db);
    expect(repos.recipes.list({ status: 'draft' }).length).toBe(1);
  });

  it('grocery merge of identical name+unit sums numeric quantities (#42 unify)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 8 }),
        fc.integer({ min: 1, max: 8 }),
        fc.constantFrom('cup', 'cups', 'tbsp', 'tsp'),
        (a, b, unit) => {
          const lines: GrocerySourceLine[] = [
            {
              name: 'Flour',
              quantity: String(a),
              unit,
              aisle: null,
              recipeId: 'r1',
              recipeTitle: 'A',
            },
            {
              name: 'flour',
              quantity: String(b),
              unit: normalizeUnit(unit),
              aisle: null,
              recipeId: 'r2',
              recipeTitle: 'B',
            },
          ];
          const merged = mergeGroceryLines(lines);
          expect(merged).toHaveLength(1);
          expect(merged[0]?.wasMerged).toBe(true);
          expect(Number(merged[0]?.quantity)).toBe(a + b);
        },
      ),
      RUNS,
    );
  });

  it('OCR normalize preserves percentage cocoa and maps % before tsp (#36)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100 }), (n) => {
        const pct = `${n}% cocoa`;
        expect(normalizeOcrText(pct)).toContain(`${n}%`);
      }),
      RUNS,
    );
    expect(normalizeOcrText('% teaspoon salt')).toMatch(/½\s*teaspoon/);
  });

  it('ingredient parser always returns a defined name string', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (line) => {
        const parsed = parseIngredientLine(line, 0);
        expect(typeof parsed.name).toBe('string');
        expect(parsed.position).toBe(0);
      }),
      RUNS,
    );
  });

  it('pantry UI soft-delete stays refused until confirm+undo exists (#P2-W4)', () => {
    fc.assert(
      fc.property(fc.option(fc.string({ maxLength: 20 }), { nil: undefined }), (name) => {
        expect(isPantryUiSoftDeleteAllowed()).toBe(false);
        expect(() => refusePantryUiSoftDelete(name)).toThrow(/used up/i);
      }),
      RUNS,
    );
  });

  it('timer audible cue fires only on the completion rising edge (#P2-W8)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (prev, next) => {
        expect(shouldSignalAudio(prev, next)).toBe(next === true && prev !== true);
        expect(shouldSignalAudio(undefined, next)).toBe(next === true);
      }),
      RUNS,
    );
    fc.assert(
      fc.property(fc.uniqueArray(fc.uuid(), { minLength: 1, maxLength: 4 }), (ids) => {
        const previous = ids.map((id) => dummyTimer(id, false));
        const next = ids.map((id, i) => dummyTimer(id, i === 0));
        const needing = collectTimersNeedingAudibleCue(previous, next);
        expect(needing.map((t) => t.id)).toEqual([ids[0]]);
        expect(collectTimersNeedingAudibleCue(next, next)).toEqual([]);
      }),
      RUNS,
    );
  });

  it('sync banner cannot claim synced before a local persist (#W2)', () => {
    fc.assert(
      fc.property(fc.boolean(), () => {
        useSyncStatusStore.setState({
          status: 'saved_locally',
          detail: null,
          lastLocalPersistAt: null,
        });
        useSyncStatusStore.getState().markRemoteSyncSucceeded();
        expect(useSyncStatusStore.getState().status).toBe('needs_attention');
        useSyncStatusStore.getState().markRemoteSyncStarted();
        expect(useSyncStatusStore.getState().status).toBe('needs_attention');
      }),
      { numRuns: 8 },
    );
  });
});
