# Implicit invariants

Each invariant is **proven** (types, property/characterization test, or a short written proof) or given a **concrete counterexample**. Tests live in new files only.

## Data model and SQLite

### I1. Schema version is 2 after migrate

**Proven** by `__tests__/invariants.properties.test.ts` (`SCHEMA_VERSION === 2` and `PRAGMA user_version`).

### I2. Recipe `status` is only `draft` | `published`

**Proven** by TypeScript `RecipeStatus` and by SQLite `CHECK (status IN ('draft', 'published'))`. The characterization test inserts `archived` and expects the write to throw.

### I3. Domain `sync_status` is only `synced_local` | `pending` | `needs_attention`

**Proven** by `LocalSyncStatus` and table `CHECK`s in `data/schema.ts`. `bannerStatusFromLocal` maps `synced_local` and `pending` to `saved_locally` (never cloud `synced`). Property: `__tests__/invariants.properties.test.ts`.

### I4. Ingredient rows belong to a recipe and cascade on recipe delete

**Proven** by `REFERENCES recipes(id) ON DELETE CASCADE` plus the characterization test that deletes the recipe and finds zero leftover ingredient rows. Positions on create are `0..n-1`.

### I5. Soft-deleted grocery lists and items are invisible to reads

**Proven** by repository SQL (`deleted_at IS NULL`) and the `getByIds` property (deleted list id omitted).

### I6. One live meal plan per `week_start`

**Proven** by unique index `idx_meal_plans_week ON meal_plans(week_start) WHERE deleted_at IS NULL`. Written proof: a second insert of the same live week start fails the unique index; `getOrCreateForWeek` reuses the live row.

### I7. Tenant `household_id` round-trips on create when provided

**Proven** by the bug-ledger property on recipes, grocery lists, and meal plans (`76a82e8`).

## Ordering

### I8. Grocery `getByIds` returns lists newest-updated first

**Proven** by SQL `ORDER BY updated_at DESC, id ASC` and the getByIds property.

**Counterexample** to “result order equals caller id order”: create list A then list B (B is newer or same timestamp with larger id). `getByIds([A.id, B.id])` is ordered by `updated_at DESC, id ASC`, so B typically appears before A even though A was requested first.

### I9. Grocery items hydrate incomplete-first, then aisle, position, name

**Proven** by the shared `ORDER BY is_completed ASC, aisle COLLATE NOCASE ASC, position ASC, name COLLATE NOCASE ASC` in `hydrate` and `getByIds`.

### I10. Recipe list default sort is newest `updated_at`

**Proven** by `data/repositories/recipes.ts` sort branch `r.updated_at DESC` for the default `'newest'` sort.

### I11. Leftovers target date is strictly after the source meal date

**Proven** by `isLaterPlanDate` (`targetPlanDate > sourcePlanDate`) and `scheduleLeftovers` throwing otherwise. Properties in `__tests__/bugLedger.properties.test.ts`.

### I12. Calendar weeks are seven consecutive date-only days (DST-safe)

**Proven** by `addDays` / `daysBetween` using local date parts and civil-day numbers, not millisecond offsets. Week property + 2026-03-02 week fixture.

## Units and quantities

### I13. Unit preference never remaps a label without conversion

**Proven** by `preferUnit` returning `unit?.trim() || null` for every `UnitSystem`, and `isUnitSystemAvailable` true only for `'original'`. Property covers all three systems.

### I14. Scale factor is `target/base` only when both servings are positive finite numbers

**Proven** by `scaleFactor` and the property that non-positive inputs yield `1`.

### I15. Grocery merge key is normalized name + normalized unit

**Proven** by `buildMergeKey` / `normalizeUnit`. Property: two numeric lines with the same normalized key collapse to one draft with summed quantity.

### I16. Quantity parse rejects mixed fractions with a zero denominator

**Proven** by `parseQuantity` returning `null` when the mixed or simple fraction denominator is `0` (source: `features/recipes/scale.ts`). Written proof from the function body.

## Import pipeline states

### I17. Import session phases are `idle | importing | preview | failed | saving | saved`

**Proven** by the `ImportPhase` union in `import/sessionStore.ts`.

### I18. `patchDraft` is a no-op when there is no draft

**Proven** by `if (!current) return` and the characterization test that `patchDraft` on a cleared store leaves `draft === null`.

### I19. `setFailed` drops the draft

**Proven** by `setFailed` setting `draft: null` and the characterization test.

### I20. `savedDraftIds` survive `clear` so a draft cannot be committed twice in-session

**Proven** by `clear` leaving `savedDraftIds` and the characterization test.

### I21. Auto-save of an import draft requires a title, ≥2 named ingredients, and ≥1 step

**Proven** by `scoreDraft` / `AUTO_SAVE_*` constants. Property: fewer than 2 named ingredients ⇒ `saveable === false`.

### I22. Preview is required before SQLite commit (architecture)

**Proven** by contracts in `docs/architecture.md` and by `import/commit.ts` taking an `ImportDraft` (preview payload), not raw adapter HTML. Written proof: adapters return a draft; repositories are only reached from commit helpers after preview.

## URL allowlists

### I23. Compat pack source URLs: only `https:` and `whisk-compat:`

**Proven** by `sanitizeCompatSourceUrl` and the allowlist property. Image URLs: only `https:`.

### I24. Extension capture source URLs: only `https:` and `whisk:`

**Proven** by `assertAllowedCaptureSourceUrl` / `isAllowedCaptureScheme`.

### I25. Share-intent hostile schemes fail closed

**Proven** by `parseShareIntent` returning `null` for the hostile scheme list.

### I26. Public fetch URLs are https and not private/local

**Proven** by `isPublicHttpsUrl`.

**Counterexample** to “every import URL helper rejects cleartext `http:`”: `canonicalizeUrl('http://example.com/recipe')` succeeds and returns an `http:` URL (`import/parse/url.ts` allows `http:` or `https:`). Public fetch still uses `isPublicHttpsUrl`, so the helpers disagree.

### I27. `canonicalizeUrl` is idempotent for https links

**Proven** by the characterization property (tracking params and host case are stripped once).

## Grocery LWW / realtime

### I28. Same-id grocery conflicts are last-write-wins, revision tie-break

**Proven** by `resolveGroceryItemConflict` and the LWW property. Soft-delete is a write (`deleted: true`) under the same rule.

### I29. Distinct item ids merge (both apply)

**Proven** at policy level by `GROCERY_CONFLICT_POLICY.distinctItems === 'merge'` and hub apply of upserts for unseen ids.

**Counterexample** to treating `resolveGroceryItemConflict` as the merge: passing two candidates with **different** ids returns a **single** winner (`b` if `b.updatedAtIso >= a.updatedAtIso`). Callers must merge distinct ids themselves; the resolver is not a merge function.

### I30. Realtime apply requires `list.householdId === event.householdId`

**Proven** by `applyEvent` returning `tenant_mismatch` and the bug-ledger example.

### I31. Reorder events LWW against the list `updatedAt` clock

**Proven** by `applyEvent` for `item_reorder`: incoming must be strictly newer than `list.updatedAt` (revision derived from that timestamp). Written proof from `groceryRealtime.ts`.

## Caption cleanup and parser grounding

### I32. Cleaned social captions always expose a non-empty title

**Proven** by `titleFrom` falling back to `Recipe from ${sourceName}` and the caption property.

### I33. CTA / “link in bio” lines are notes, not ingredients

**Proven** by `isCta` routing chunks into `notes` and the CTA property.

### I34. Model ingredients must be grounded in source tokens

**Proven** by `groundParsedRecipe` / `isGrounded`. Property: invented names absent from the source are dropped; a fully ungrounded recipe with no remaining ingredients or steps returns `null`.

### I35. Multiline share captions keep line breaks

**Proven** by `collapseWhitespace` splitting on `\n` and the share property.

## Sync / guest / local-first

### I36. Cloud `synced` is unreachable before a successful local persist

**Proven** by `markRemoteSyncSucceeded` and the banner property. `mayCelebrateSuccess` is false when `localPersisted` is false.

### I37. Guest sync is skipped; hydrate without tokens is guest

**Proven** by `createSyncClient.persistLocalThenSync` returning `{ skipped: 'guest' }` and by `hydrate()` aligning both auth and session stores to `guest`.

### I38. Partial remote reject is `needs_attention`, not `synced`

**Proven** by `persistLocalThenSync` calling `markRemoteSyncFailed` when `rejected.length > 0`.

### I39. Domain writes go through repositories

**Proven** by `assertDomainWritePath` throwing unless `path === 'repository'`. Written proof from `lib/standards/localPersistence.ts`.

## Cook timers and pantry

### I40. Completion audio/haptic is a rising edge

**Proven** by `shouldSignalAudio` and `collectTimersNeedingAudibleCue`.

### I41. Pantry UI cannot soft-delete

**Proven** by `isPantryUiSoftDeleteAllowed() === false` and `refusePantryUiSoftDelete` always throwing.

## Summary

| Status         | Count | Notes                                                                                          |
| -------------- | ----- | ---------------------------------------------------------------------------------------------- |
| Proven         | 38    | Types, properties, or written proofs from source                                               |
| Counterexample | 3     | I8 caller-order; I26 `canonicalizeUrl` allows `http:`; I29 resolver is not a distinct-id merge |

Counterexamples (actionable):

1. **I8** — `getByIds(['a','b'])` does not preserve `['a','b']`; order is `updated_at DESC, id ASC`.
2. **I26** — `canonicalizeUrl` still accepts `http://…` while `isPublicHttpsUrl` requires `https:` and a public host.
3. **I29** — `resolveGroceryItemConflict` with distinct ids returns one candidate; merge must be done by the caller.
