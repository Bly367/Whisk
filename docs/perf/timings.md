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

## Run 2026-12-17 (`cursor/perf-speed-floor-bd0e`)

Same machine as Baseline. `npm run timing` after the speed changes. Metro export and the first web cold start in the harness are cache/compile sensitive; a warm Playwright drive of the same server measured FMP **1907 ms** and Recipes tab **144 ms**. iOS cold start remains unverified.

### Suite timings

| Step                                                    | Baseline (PR #55) | This run                                    |
| ------------------------------------------------------- | ----------------- | ------------------------------------------- |
| install                                                 | skipped           | skipped (`node_modules` already present)    |
| typecheck                                               | 4691 ms           | 4067 ms                                     |
| Jest (full)                                             | 7331 ms           | 3276 ms                                     |
| Metro `expo export --platform web`                      | 19566 ms          | 2554 ms (warm; not a claimed speedup)       |
| Web cold start / first meaningful paint (`screen-home`) | 1982 ms           | 9324 ms first harness compile; 1907 ms warm |
| Web first contentful paint                              | 1907 ms           | 1828 ms warm                                |
| Recipes tab list render                                 | 169 ms            | 166 ms harness / 144 ms warm                |

Same-session Baseline tree (`cursor/perf-timing-verify-bd0e`, `--skip-web`): typecheck 3903 ms, Jest 3050 ms, Metro 2680 ms. Suite deltas vs that same-session baseline are noise, not 100×.

### Hot paths (median)

Harness medians matched Baseline within 1 ms (share 1 ms, mocked Whisper 50 ms, `recipes.list` 1 ms). Scaled paths are in `docs/perf/floor.md`.

| Scaled path                |   Before |    After | Speedup |
| -------------------------- | -------: | -------: | ------: |
| pantry boost 400×40        | 106.2 ms |  11.5 ms |    9.2× |
| pantry off 400×40          | 105.2 ms |   2.4 ms |     45× |
| grocery preview 40 recipes |  4.11 ms |  1.55 ms |    2.7× |
| recipes.list 400           |  2.43 ms |  2.30 ms |   ~1.1× |
| grocery.list 200           | 0.192 ms | 0.183 ms |   ~1.0× |

100× was not reached. Floors: [`floor.md`](./floor.md).

## Run 2026-12-17 (`cursor/shrink-lean-bd0e`)

Same machine. `npm run timing -- --skip-web` after deletions. Web verification was a separate Playwright drive (screenshots), not a second cold-start sample.

| Step | Speed PR | Shrink |
| --- | ---: | ---: |
| typecheck | 4067 ms | 3770 ms |
| Jest full | 3276 ms | 3100 ms |
| Metro web export | 2554 ms | 2920 ms |
| share.extract median | 1 ms | 1 ms |
| mocked Whisper cached | 50 ms | 51 ms |
| sqlite.recipes.list | 1 ms | 1 ms |

No claimed speedup. Shrink is size hygiene. iOS unverified.

## Run 2026-12-17 (`cursor/ios-sim-verify-bd0e`) — iOS Simulator CI

Machine: GitHub Actions pinned `macos-15` or `macos-26` (whichever acquires a runner first; see workflow logs for Xcode / hardware). Proof channel: workflow `ios-sim-verify` (Maestro + `xcrun simctl`). Agents read CI results instead of driving a local simulator.

### Manual simulator pass (reference)

A careful human pass of the same nine flows on a local Mac simulator historically takes ~15–25 minutes including a cold `expo prebuild` + `xcodebuild` when DerivedData is empty, or ~5–8 minutes when the app is already installed and only Maestro is re-run.

### Automated job (run [50147242396](https://github.com/Bly367/Whisk/actions/runs/50147242396), `macos-26`, Xcode 26.6, iPhone 17 / iOS 26.2)

| Step | Seconds |
| --- | ---: |
| cold build | 1185 |
| warm build | _not measured this run_ |
| prebuild | 3 |
| pod install | 71 |
| xcodebuild | 1111 |
| Maestro flows (sum) | 988 |
| macos-26 job wall (boot→complete) | ~2826 |

| Flow | Status | Seconds |
| --- | --- | ---: |
| home | pass | 112 |
| recipes | pass | 63 |
| add | pass | 60 |
| plan | pass | 91 |
| shop | pass | 83 |
| import-url | pass | 134 |
| import-share | pass | 128 |
| import-manual | pass | 184 |
| whisper | pass | 133 |

Whisper transcribed the JFK fixture on-device; no ConcurrentFunctionDefinition / Operation Stopped error on this path.

### Agent token cost

| Approach | Approx. tokens |
| --- | --- |
| `gh run watch` + read PR comment / `summary.md` | ~2–8k |
| Download artifact + open failing screenshots only | ~10–30k |
| Iterative local simulator driving | 100k+ |

Compared to this agent’s multi-iteration CI debug loop (hundreds of thousands of tokens across failed harness runs), reading a green `summary.md` is orders of magnitude cheaper.

Floor for unreachable surfaces: [`ios-verify-floor.md`](./ios-verify-floor.md).
