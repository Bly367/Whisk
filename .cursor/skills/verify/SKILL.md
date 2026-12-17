---
name: verify
description: Prove Whisk works like a user. Prefer the ios-sim-verify GitHub Action on a Mac runner; fall back to Expo web + Playwright on Linux. Use when verifying UI, import, plan, shop, cook, or account flows.
---

# Verify Whisk like a user

Agents must not ask Brian to run the simulator. Prefer the automated **ios-sim-verify** job (real iOS Simulator + Maestro). The workflow starts `macos-15` and `macos-26` in parallel (`macos-14` was retired 2026-11-02), cancels a Mac job still queued after 10 minutes, and succeeds when either pinned image finishes the flows. On Linux Cloud Agents without a Mac runner, drive Expo web with Playwright and treat native OCR / share extension / IAP / Whisper as covered only when the latest `ios-sim-verify` run is green.

Persona-style rules adapted from [pierridotite/mobile-agent-testers](https://github.com/pierridotite/mobile-agent-testers): screenshot after every meaningful action, try the next recovery a real user would try, and write down blockers instead of stopping at the first error.

Feature index: [`docs/feature-map.md`](../../docs/feature-map.md). Device smoke (physical): [`docs/device-smoke-test.md`](../../docs/device-smoke-test.md). Limits CI cannot reach: [`docs/perf/ios-verify-floor.md`](../../docs/perf/ios-verify-floor.md). Timings: [`docs/perf/timings.md`](../../docs/perf/timings.md).

## Doctor (read-only)

```bash
gh run list --workflow=ios-sim-verify.yml --limit 5
gh run view <run-id> --json conclusion,status,url,displayTitle
gh run download <run-id> -n ios-sim-verify -D /tmp/ios-sim-verify
cat /tmp/ios-sim-verify/summary.md
```

Ready means: latest run on your branch is `success`, `summary.md` lists every flow as `pass`, and screenshots exist under the artifact. A green `CI / verify` (Jest) run is **not** iOS proof.

## Launch — iOS Simulator via GitHub Actions (preferred)

Trigger from the PR branch (token-cheap; do not drive a local sim from a Linux agent):

```bash
gh workflow run ios-sim-verify.yml --ref "$(git branch --show-current)"
# or with cold-build timing:
gh workflow run ios-sim-verify.yml --ref "$(git branch --show-current)" -f force_cold=true
```

Watch and read results without downloading everything when possible:

```bash
gh run list --workflow=ios-sim-verify.yml --branch "$(git branch --show-current)" --limit 1
gh run watch <run-id>
gh run view <run-id> --log-failed   # only on failure
# PR comment is posted by the workflow (pass/fail per flow + artifact link).
```

What the job does:

1. `expo prebuild --platform ios` + `xcodebuild` Release iphonesimulator `.app` (embedded JS, `EXPO_PUBLIC_IOS_VERIFY=1`)
2. Boots a pinned iPhone via `xcrun simctl` (prefers `iPhone 16`; Xcode 26.6 on `macos-26` falls back to `iPhone 17`), installs the app
3. Injects cached `ggml-tiny.en.bin` into the app Documents dir
4. Runs `.maestro/*.yaml` flows for the feature map
5. Uploads screenshots, simctl logs, crash reports as artifact `ios-sim-verify`
6. Fails the job on any red flow or Whisk crash report

Helpers live under `scripts/ios-verify/`. Maestro flows: `.maestro/`.

### Verify-only deep links (CI builds)

| Link | Purpose |
| --- | --- |
| `whisk://verify/share` | Seeds `sharePayloadStore` then opens `/import/share` (share-sheet substitute) |
| `whisk://verify/whisper` | Runs `transcribeAudio` on `assets/verify/whisper-fixture.wav` against the injected tiny model |

These screens are no-ops unless `EXPO_PUBLIC_IOS_VERIFY=1` at bundle time.

## Launch — Expo web (Linux fallback only)

```bash
npm install   # skip if node_modules exists
npx expo start --web --port 8081
node scripts/timing/web.mjs --url http://127.0.0.1:8081 --screenshots /opt/cursor/artifacts
```

Expo web HTML for `/` does not send COOP/COEP; `scripts/timing/web.mjs` adds them. Prefer that helper for Recipes / Plan / Shop.

If Playwright is missing:

```bash
npm install --no-save playwright
npx playwright install chromium
```

## Drive features (selectors)

Use tab `testID`s: `tab-home`, `tab-recipes`, `tab-add`, `tab-plan`, `tab-shop`. Profile: `profile-button`.

| Feature | Maestro flow / web path | Ready when |
| --- | --- | --- |
| Home | `.maestro/home.yaml` | `screen-home` |
| Recipes | `.maestro/recipes.yaml` | `screen-recipes` |
| Add | `.maestro/add.yaml` | `screen-add` + source rows |
| Plan | `.maestro/plan.yaml` | `screen-plan` |
| Shop | `.maestro/shop.yaml` | `screen-shop` |
| URL / paste import | `.maestro/import-url.yaml` | `screen-import-preview` |
| Share import | `.maestro/import-share.yaml` | `screen-import-share` then failure code or recipe |
| Manual import | `.maestro/import-manual.yaml` | `screen-import-preview` |
| Whisper native | `.maestro/whisper.yaml` | `verify-whisper-ok` |

Hostile URLs from smoke §8 must show an error and must not navigate.

## Evidence

- **iOS:** artifact `ios-sim-verify` → `screenshots/`, `summary.md`, `logs/simctl.log`, any `.ips`/`.crash`
- **Web fallback:** PNGs under `/opt/cursor/artifacts/`
- Keep evidence after cleanup. Never delete the artifact download used as proof.

## Cleanup

- Actions runners are ephemeral; no local teardown.
- If you started Expo web locally: stop only the Metro/Playwright processes you started (by PID), leave unrelated services alone.
- Proof artifacts stay in `/tmp/ios-sim-verify` or `/opt/cursor/artifacts`.

## Timings

```bash
npm run timing                  # JS/web harness
# iOS job timings land in the artifact timings.json and docs/perf/timings.md
```
