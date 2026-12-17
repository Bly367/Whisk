# Whisk performance timings

Baseline for later speed / size PRs. Keep the **Baseline** section unchanged; later PRs append a new run.

Reproduce:

```bash
npm install   # first clone only
npm run timing
```

The harness is `scripts/timing/run.mjs`. Raw JSON is written to `scripts/timing/results/latest.json` (gitignored). This baseline is committed as `scripts/timing/results/baseline.json`.

Install is skipped when `node_modules` is already present.

iOS cold start is **unverified** on Linux. Web first paint uses Expo web + Playwright at 390×844. Playwright adds COOP/COEP so `expo-sqlite` sync APIs can use `SharedArrayBuffer`.

Microbench values are rounded to 0.001 ms. A printed `0` means the median was under 0.0005 ms, not that the path was skipped. Whisper mock timings are dominated by the 50 ms fixture delay in `__mocks__/whisper.rn.ts`.

## Baseline

Recorded 2026-12-17 on branch `cursor/perf-timing-verify-bd0e` via `npm run timing`.

### Machine

| Field | Value                          |
| ----- | ------------------------------ |
| uname | Linux 6.12.115+ x86_64         |
| node  | v22.24.0                       |
| npm   | 10.9.9                         |
| cpu   | Intel(R) Xeon(R) Processor × 4 |
| mem   | 15.63 GiB                      |

### Suite timings

| Step                                                    | Duration                                 |
| ------------------------------------------------------- | ---------------------------------------- |
| install                                                 | skipped (`node_modules` already present) |
| typecheck                                               | 4691 ms                                  |
| Jest (full)                                             | 7331 ms                                  |
| Metro `expo export --platform web`                      | 19566 ms                                 |
| Web cold start / first meaningful paint (`screen-home`) | 1982 ms                                  |
| Web first contentful paint                              | 1907 ms                                  |
| Recipes tab list render                                 | 169 ms                                   |

### Hot paths (median)

| Path                                  | Median | Mean      | n   |
| ------------------------------------- | ------ | --------- | --- |
| share.extract_canonicalize_detect     | 1 ms   | 0.910 ms  | 200 |
| share.draftFromPastedText             | 0 ms   | 0.163 ms  | 80  |
| share.cleanSocialCaption              | 0 ms   | 0.375 ms  | 80  |
| audio.extractAudioFromVideo (mock)    | 0 ms   | 0.050 ms  | 40  |
| whisper.transcribeAudio.first (mock)  | 51 ms  | 50.750 ms | 8   |
| whisper.transcribeAudio.cached (mock) | 50 ms  | 50.250 ms | 8   |
| whisper.checkWhisperModelStatus       | 0 ms   | 0.025 ms  | 40  |
| sqlite.recipes.list                   | 1 ms   | 0.767 ms  | 60  |
| sqlite.recipes.list.search            | 0 ms   | 0.450 ms  | 60  |
| sqlite.recipes.getById                | 0 ms   | 0.087 ms  | 80  |
| sqlite.grocery.getById                | 0 ms   | 0.167 ms  | 60  |
| sqlite.mealPlans.getById              | 0 ms   | 0.050 ms  | 60  |
| list.applyLibraryFilters              | 0 ms   | 0.037 ms  | 80  |
| list.groupGroceryItems                | 0 ms   | 0.113 ms  | 80  |

## Later runs

Append a new `## Run YYYY-MM-DD (branch)` section with the same tables. Do not edit the Baseline numbers.
