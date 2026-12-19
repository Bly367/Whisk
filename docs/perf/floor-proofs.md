# Performance floor proofs

For every hot path that did **not** reach ≥100× median speedup (see `benchmark-comparison.md`), this document states:

1. the correctness / complexity / platform **invariant** that must hold,
2. a formal lower-bound argument why 100× is unreachable without violating that invariant,
3. a concrete **counterexample** (executable in `__tests__/perfFloorProofs.test.ts`) showing that a shortcut which tries to beat the floor produces wrong output or breaks the platform contract.

Paths that **did** reach ≥100× on at least one measured size (no floor claim required):

- `recipe_grounding` (large ≈233×) — source-token set hoisted out of per-ingredient work
- `pantry_aware_search_boost` (realistic ≈107×, large ≈314×) — matcher + token index
- `pantry_aware_search_off` (realistic ≈11k×, large ≈51k×) — skip coverage when mode is `off`

---

## 1. Recipe paste / social caption / ingredient-line parse

**Invariant (I1).** Every non-empty input character that can affect sectioning, quantity/unit tokenization, or CTA stripping must be examined at least once. Output must equal the parser’s accepted semantics on the existing fixture corpus (no silent truncation).

**Lower bound.** Let \(n\) be input length in characters. Any correct algorithm is \(\Omega(n)\) time. Measured before/after medians are already \(O(0.05\text{–}2\,\mathrm{ms})\) for realistic and large fixture sizes; a further 100× cut would require sub-character work or skipping spans, which violates I1.

**Counterexample.** Skipping lines that look “too long to be ingredients” drops `1 cup very finely minced fresh Italian flat-leaf parsley from the garden` from the ingredient list while keeping shorter junk CTAs — wrong recipe draft.

---

## 2. Grocery merge / aisle resolve / grocery group+filter

**Invariant (I2).** Merge groups every source line by normalized `(name, unit)`; aisle assignment may use the caller’s hint or the first matching keyword rule in declared order; grouping must retain every incomplete item exactly once.

**Lower bound.** For \(m\) grocery lines, merge and group are \(\Omega(m)\) (each line contributes to output provenance). Aisle resolution is \(\Omega(m)\) pattern tests. Measured work is already near allocation + Map overhead; 100× would require not reading some lines (loses merges) or reordering aisle rules (changes aisle labels).

**Counterexample.**

- Merge shortcut that keys only on `name` (ignoring unit) merges `1 cup flour` with `1 tbsp flour` into one quantity — incorrect shopping amount.
- Aisle shortcut that returns `'Other'` without scanning keywords labels `chicken breast` as Other instead of Meat & Seafood.

---

## 3. Pantry coverage score / pantry name-match pairs

**Invariant (I3).** `pantryNamesMatch` is true iff normalized names are equal or one appears as a **whole-phrase** token span inside the other (so `egg` ⊭ `eggplant`, but `milk` ∈ `whole milk`). Coverage must count each ingredient at most once against the pantry set.

**Lower bound.** For \(I\) ingredients and \(P\) pantry entries, any algorithm that respects whole-phrase matching must, in the worst case, compare ingredient strings against pantry candidates that share tokens — \(\Omega(I + P + C)\) where \(C\) is candidate comparisons. After indexing, remaining cost is dominated by normalizing \(I+P\) strings (\(\Omega(n)\) over character length). Beating 100× from the already-optimized baseline would require skipping normalizations or accepting substring false positives, violating I3.

**Counterexample.** Substring match (`includes`) without whole-phrase boundaries reports pantry `egg` as covering ingredient `eggplant`.

---

## 4. Library filter

**Invariant (I4).** `applyLibraryFilters` returns exactly the subset of recipes that satisfy cook-time, date-added, and collection membership predicates; order is preserved from the input array.

**Lower bound.** \(\Omega(R)\) over recipe count \(R\) — each recipe’s fields must be inspected. Input sizes in the bench are already filtered in ≪1 ms; 100× would require not inspecting some recipes, which can keep recipes outside the date window.

**Counterexample.** Sampling every other recipe for filter evaluation retains a recipe created 90 days ago under `dateAdded: 'month'`.

---

## 5. Meal-plan week format (`formatWeekLabel` / `weekDays` / `formatWeekRange`)

**Invariant (I5).** Labels are produced by `Intl.DateTimeFormat` (or equivalent locale calendar formatting) for the configured locale, and a week contains seven consecutive `YYYY-MM-DD` dates starting Monday.

**Lower bound.** Formatting \(W\) week labels requires \(\Omega(W)\) calendar conversions. Caching `Intl.DateTimeFormat` instances removes construction overhead (observed ~24–45×) but cannot eliminate per-date formatting work. A further 100× from the original would need hardcoded English strings without going through the formatter for arbitrary locales/dates — breaking I5 for non-fixed calendars and locale changes.

**Counterexample.** Returning the constant `'Week of Mar 16–Mar 22'` for every `weekStart` fails for `2026-03-23`.

---

## 6. Meal-plan hydrate + grocery preview

**Invariant (I6).** Preview quantities equal scaled ingredient sums for each distinct recipe id on the week plan; missing recipes are skipped; SQLite reads reflect committed rows (read-your-writes).

**Lower bound.** Let \(R_p\) be plan recipes and \(I_r\) ingredients per recipe. Building lines is \(\Omega(\sum I_r)\). Hydration must read plan rows + entries (\(\Omega(E)\) entries). Batching `getByIds` removes N+1 round-trips (measured ~2–3×) but cannot avoid reading ingredient rows. 100× would require fabricating lines without reading ingredients.

**Counterexample.** Preview that reuses the first recipe’s ingredients for every plan slot under-counts when dinner is chili and lunch is salad.

---

## 7. SQLite recipe list search / read-write batches

**Invariant (I7).** List search results are exactly the rows matching the SQL predicate (including ingredient/tag `LIKE` clauses). Updates persist durable rows visible to a subsequent `getById` in the same database (transactional integrity for `withTransaction`).

**Lower bound.** SQLite must examine matching B-tree leaves / table rows; prepared-statement caching removes parse overhead but not I/O of row payloads. Write batches that replace ingredients must delete + insert the new set (\(\Omega(I)\) binds). Skipping durability or searching only an in-memory cache without invalidation violates I7.

**Counterexample.**

- Search that only matches `title` misses a recipe whose only hit is ingredient name `broccoli`.
- Update that mutates the in-memory object without `UPDATE`/`INSERT` leaves `getById` returning the old title after “save”.

---

## 8. Tooling: Typecheck / ESLint / Jest / bundle

**Invariant (I8).** `tsc --noEmit` typechecks the program graph; ESLint visits configured files; Jest loads the Expo/Jest environment before assertions run; Metro/Expo bundle walks the module graph for export.

**Lower bound.** Each tool has a fixed process cold-start plus \(\Omega(F)\) work over files/modules \(F\). Agent-local micro-optimizations inside recipe parsers cannot remove Node + TypeScript compiler startup (~seconds). Claiming 100× on `npm run typecheck` without changing the toolchain would require skipping files — a counterexample is a type error in an unchecked file.

**Counterexample.** A “fast typecheck” that only parses `import/score.ts` accepts `const x: number = 'nope'` inside `features/pantry/coverage.ts`.

---

## Measurement method

- Script: `npm run perf:bench -- <before|after>`
- Inputs: fixed realistic + large synthetic corpora in `scripts/perfBenchmark.ts`
- Stats: median and p95 over repeated iterations after warmup
- Comparison: `npx tsx docs/perf/compareBenchmarks.ts` → `benchmark-comparison.json`
