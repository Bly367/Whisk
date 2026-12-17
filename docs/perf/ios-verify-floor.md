# iOS verification floor

What the `ios-sim-verify` GitHub Action **cannot** prove, with evidence and the closest automated substitute we ship. Do not treat a green CI run as coverage for these rows.

Recorded while building `cursor/ios-sim-verify-bd0e` against Apple Simulator + Maestro on pinned `macos-15` / `macos-26` runners (`macos-14` retired 2026-11-02).

## Method

For each gap: attempt or cite the platform limit → log / doc quote → substitute in CI → residual risk.

## Gaps

### 1. Real OS share sheet from Instagram / TikTok / Safari

| | |
| --- | --- |
| **Claim** | CI cannot present the system share sheet from a third-party app into Whisk's share extension. |
| **Evidence** | Apple Documents: [Share extensions](https://developer.apple.com/documentation/xcode/app-extensions) run inside the host app's process. `simctl` has no API to invoke another app's `UIActivityViewController` targeting Whisk. `xcrun simctl openurl` only delivers URL schemes / universal links to the booted app — it does not load Instagram or TikTok. |
| **Attempt** | Maestro `openLink: whisk://verify/share` (see `.maestro/import-share.yaml`). Host apps Instagram/TikTok are not installed on GitHub's stock simulator image; installing them requires App Store signed builds and accounts (out of scope for public CI). |
| **Substitute** | `app/verify/share.tsx` (gated by `EXPO_PUBLIC_IOS_VERIFY=1`) writes `useSharePayloadStore` then `router.replace('/import/share')`, exercising the same in-app auto-import path as `useShareIntentHandler` after a successful parse. |
| **Residual** | Share-extension binary, App Group handoff, and host-app payload shapes (IG URL-only vs Photos video file) remain unproven until a physical or manual multi-app session. |

### 2. Real microphone / camera capture

| | |
| --- | --- |
| **Claim** | CI cannot exercise live mic input or camera frames as a user would. |
| **Evidence** | Simulator camera is a fixed scene / Mac camera passthrough when available; GitHub-hosted macOS runners have no interactive camera operator. Microphone permission prompts and AVAudioSession hardware routes differ on device ([TN2083](https://developer.apple.com/library/archive/technotes/tn2083/_index.html) class of issues). |
| **Attempt** | Not automated: no Maestro step grants mic and records. OCR flow is intentionally omitted from Maestro for this reason. |
| **Substitute** | Whisper path uses a bundled 16 kHz WAV (`assets/verify/whisper-fixture.wav`) + injected `ggml-tiny.en.bin` via `scripts/ios-verify/inject-whisper-model.sh`. OCR remains "must not crash" on missing module; physical smoke §4 covers Vision. |
| **Residual** | Live speech noise, interruption (phone call), and camera lighting/permission denial UX. |

### 3. App Store / StoreKit IAP

| | |
| --- | --- |
| **Claim** | StoreKit product sheets and production receipt validation are outside this workflow. |
| **Evidence** | StoreKit testing needs StoreKit Configuration files or Sandbox Apple IDs ([Apple: Testing at all stages of development](https://developer.apple.com/documentation/storekit/testing-at-all-stages-of-development-with-xcode-and-the-sandbox)). Public CI has no Sandbox Apple ID secret in this repo's workflows. |
| **Attempt** | Workflow does not link a `.storekit` config or call `Product.products(for:)`. |
| **Substitute** | Profile unlock / admin code paths remain unit-tested in Jest; honest copy is covered in feature-map Account row. |
| **Residual** | Real purchase, restore, and Ask-to-Buy. |

### 4. Physical-device-only behavior

| | |
| --- | --- |
| **Claim** | Performance, thermal throttling, background audio, and some Neural Engine / ANE paths differ on device vs simulator. |
| **Evidence** | Apple Forums / whisper.cpp notes: simulator runs x86_64/arm64 Mac slice, not the phone SoC. `whisper.rn` Metal paths on simulator are not identical to A-series/M-series phone GPUs. |
| **Attempt** | `.maestro/whisper.yaml` runs `transcribeAudio` on the simulator. A `ConcurrentFunctionDefinition` / `Operation Stopped` failure here is still a real signal (native module + New Architecture), but a pass does not prove on-device latency or ANE stability. |
| **Substitute** | Simulator whisper probe + logs uploaded as artifacts. |
| **Residual** | Physical iPhone smoke in `docs/device-smoke-test.md` for release candidates. |

### 5. Push notifications, Background App Refresh, Keychain across restarts under device policy

| | |
| --- | --- |
| **Claim** | Not in Maestro flows; not required for the current feature-map smoke. |
| **Evidence** | No `aps-environment` entitlement exercise in `ios-sim-verify.yml`. |
| **Substitute** | None in this PR. |
| **Residual** | Explicitly unverified. |

## What CI *does* prove

- Release iphonesimulator build of the Expo prebuild (embedded JS, `whisper.rn` linked).
- Cold launch to `screen-home` without crash.
- Five-tab shell: Home, Recipes, Add, Plan, Shop.
- Paste import → preview; manual create → preview.
- Share-payload handoff into `/import/share` (in-app substitute).
- On-device Whisper init + `transcribe` against tiny.en + JFK fixture (native path).
- Crash reports under DiagnosticReports that mention Whisk fail the job.

## Agent token cost (read CI vs drive sim)

| Approach | Typical agent actions | Approx. tokens (order of magnitude) |
| --- | --- | --- |
| `gh run watch` + read `summary.md` + 1 failed log slice | 2–4 tool calls | ~2–8k |
| Download full artifact + skim all screenshots | 5–10 tool calls | ~10–30k |
| Local Maestro drive with iterative YAML fixes on a Mac VM | dozens of rebuilds | 100k+ and wall-clock hours |

Prefer the first row. Only download screenshots when a flow is red or when attaching proof to a PR body.
