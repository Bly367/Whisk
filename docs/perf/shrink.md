# Shrink report

Target: half the codebase. Only deletions that stayed green under Jest, typecheck, and Expo web verification.

## LOC and dependencies

Counted `*.ts/tsx/js/jsx` (including tests and scripts). Markdown is separate.

| Tree | JS files | JS LOC | Markdown LOC | runtime deps | dev deps |
| --- | ---: | ---: | ---: | ---: | ---: |
| `main` | 250 | 32861 | 3535 | 31 | 12 |
| timing PR #55 | 254 | 33302 | 3743 | 31 | 12 |
| speed PR #56 | 256 | 33708 | 3831 | 31 | 12 |
| this shrink branch | 258 | 33742 | see note | 31 | 12 |

JS LOC **rose**, it did not fall. Timing/speed/shrink PRs add harnesses, docs-adjacent scripts, and new tests. Those were required for proof. The app no longer uses `import/sharePayload.ts` (`sharePayloadStore.ts` replaced it), but that file was **kept** because draft PR #54 imports `consumeSharePayload` / `setSharePayload`. The JS deletion that shipped is the unused `assertNeverHouseholdAuthz` helper.

Markdown fell because `docs/archive/CODE_REVIEW_FINDINGS.md` and `docs/archive/phase-c2-integration-report.md` were unreferenced historical reports. New perf/verify docs offset some of that.

No `package.json` dependency was removed. `expo-asset` and `expo-constants` have no direct app imports but are Expo config/plugin peers (`app.json` lists `expo-asset`). `react-native-worklets` is a Reanimated peer. Removing them is not proven safe.

## Why half is not reachable

Half of `main` JS is ~16430 LOC. Reaching that would mean deleting about 16k lines of product code, tests, or both.

- Product modules (`app/`, `features/`, `import/`, `data/`, `components/`) are imported by screens or Jest.
- Existing tests were not modified or deleted (hard rule). Tests alone are a large share of the tree.
- Caption/transcript/JSON-LD helpers overlap, but each path is covered by existing tests with slightly different entity decoding. Merging them is a behavior risk, not a proven deletion.
- Native Whisper/audio/OCR cannot be deleted; they are the import path.

Half the codebase is not a safe outcome on this repo without dropping features Brian still ships.

## What was removed

- `assertNeverHouseholdAuthz` — defined, never called
- `import/sharePayload.ts` left in place so #54's new property test still resolves
- `docs/archive/*` historical reports
- Duplicate `NUMBER_WORDS` maps consolidated into `import/parse/numberWords.ts`

Proof: `npx jest --no-coverage` 58 suites / 522 tests; `tsc --noEmit`; Expo web screenshots of Home/Recipes/Add/Plan/Shop and import screens. iOS unverified.
