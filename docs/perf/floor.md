# Performance floors

Target was **100×** on measured paths. None of the user-visible suite timings can reach 100× on this machine. This note records the measured number next to a lower bound.

Machine: Linux 6.12.115+ x86_64, Node v22.24.0, Intel Xeon × 4, 15.63 GiB. Compared against the #55 baseline harness and a same-session scaled bench (`scripts/timing/scaled.bench.ts`).

## Suite / startup

| Path                               |                             Baseline |                            After speed PR | Bound                | Why 100× is unreachable                                                                                                                           |
| ---------------------------------- | -----------------------------------: | ----------------------------------------: | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| typecheck                          | 4691 ms (#55) / 3903 ms same-session |                                   4067 ms | ≥ ~3 s               | `tsc --noEmit` must parse and check the whole TS graph. 100× would be ~47 ms, below Node startup + program load on this VM.                       |
| Jest full                          | 7331 ms (#55) / 3050 ms same-session |                                   3276 ms | ≥ ~2 s               | 57 suites still import Expo/RN test runtime. 100× of 7.3 s is 73 ms, less than one cold Jest worker on this VM.                                   |
| Metro `expo export --platform web` |                       19566 ms (#55) |     2554 ms (warm cache; not a real 7.6×) | ≥ ~2 s               | Bundling still walks the app graph. A cold export cannot drop two orders of magnitude without dropping Expo/RN. Warm cache is not a code speedup. |
| Web first meaningful paint         |          1982 ms (#55) / ~1.9 s warm | 1907 ms warm; 9324 ms first Metro compile | ≥ ~1 s               | Browser parse + React mount + SQLite WASM/headers. 100× of 2 s is 20 ms, below Chromium paint + JS eval. iOS cold start **unverified**.           |
| Recipes tab list render            |                               169 ms |                                144–166 ms | ≥ one frame (~16 ms) | React commit + layout. 100× is 1.7 ms, below a vsync frame.                                                                                       |

## Hot paths already under 1 ms

Baseline medians for share URL parse, caption cleanup, mocked audio extract, SQLite `getById`, and list filter/group were **0–1 ms**. 100× of 1 ms is 10 µs. That is below:

- a SQLite statement round-trip on better-sqlite3 / expo-sqlite sync APIs
- `JSON.parse` of a recipe row
- a mocked `setTimeout` (Whisper mock **forces a 50 ms fixture delay**; first/cached transcribe stay ~50 ms until a real model is timed on device)

These paths cannot be 100× faster without changing the measurement, not the product.

## Paths that had headroom

Same-session scaled bench (median):

| Path                                        |   Before |    After | Speedup | Bound                        | Why not 100×                                                                                                                                       |
| ------------------------------------------- | -------: | -------: | ------: | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| pantry boost, 400 recipes × 40 pantry names | 106.2 ms |  11.5 ms |    9.2× | ≥ ~1 ms                      | Still O(recipes × ingredients × pantry) whole-word checks. 100× would be 1.1 ms, near the loop overhead of 400 recipes.                            |
| pantry off, same set                        | 105.2 ms |   2.4 ms |     45× | ≥ memcpy of 400 rows         | Off mode no longer scores. Remaining cost is cloning list rows. 100× of 105 ms is 1.05 ms; measured 2.4 ms is ~2× that floor.                      |
| grocery preview, 40 planned recipes         |  4.11 ms |  1.55 ms |    2.7× | ≥ one batched SQLite hydrate | Was 40 `getById` + 80 ingredient/tag queries. Now one `getByIds`. Remaining work is merge/aisle. 100× of 4.1 ms is 41 µs, below the batched query. |
| `recipes.list` 400 rows                     |  2.43 ms |  2.30 ms |   ~1.1× | ≥ SQLite scan + row map      | Correlated `GROUP_CONCAT` stayed; a JS-side batch was **slower** (5.9 ms) so it was reverted. 100× would be 24 µs, below the scan.                 |
| `grocery.list` 200 rows                     | 0.192 ms | 0.183 ms |   ~1.0× | ≥ index lookup               | Added `idx_grocery_lists_active_updated`. At 200 rows the table scan is already cheaper than the bound of “faster than a syscall.”                 |

## Native work not timed here

| Path                                 | Measured                                                                  | Bound                                                                                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Whisper tiny.en inference            | Jest mock only (~50 ms fixture delay). No ggml model on this Linux image. | Real inference is compute-bound: a few seconds of audio on-device cannot become 100× faster without a smaller model or skipping transcription. iOS **unverified**. |
| Native PCM WAV extract               | Mock ~0.05 ms mean                                                        | On device, decode + write is disk/CPU bound by video duration. 100× would require not decoding.                                                                    |
| Model download / first `initWhisper` | Not measured (no network model fetch in the harness)                      | First load is disk read of the ggml file. Cache hits skip download; they cannot skip mapping the model.                                                            |

## What this PR actually bought

- Defer `whisper.rn` until a transcription starts (cold graph no longer evaluates the native module).
- Keep `@/import` barrel from re-exporting `runAutoImport` (URL/OCR/manual screens no longer pull the share pipeline).
- Skip pantry scoring when the Recipes pantry mode is off (~45× on the scaled off-mode path).
- Cache compiled whole-word pantry regexes (~9× boost).
- Batch grocery-from-plan recipe hydrates (~2.7×).
- Index active grocery lists for existing v2 databases.

100× on install/typecheck/test/Metro/cold start is not reachable. The floors above are the reason.
