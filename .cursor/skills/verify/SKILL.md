---
name: verify
description: Start Whisk, drive each major feature as a user, and capture screenshots. Use when verifying UI, import, plan, shop, cook, or account flows.
---

# Verify Whisk like a user

Linux has no iOS Simulator. Drive **Expo web** with Playwright (phone viewport). Treat native OCR, share extension, IAP, and Whisper as **iOS unverified** until a device run.

Persona-style rules adapted from [pierridotite/mobile-agent-testers](https://github.com/pierridotite/mobile-agent-testers): screenshot after every meaningful action, try the next recovery a real user would try, and write down blockers instead of stopping at the first error.

Device acceptance: [`docs/device-smoke-test.md`](../../docs/device-smoke-test.md). Feature index: [`docs/feature-map.md`](../../docs/feature-map.md). EAS / dev client: [`docs/eas-dev-client.md`](../../docs/eas-dev-client.md).

## Start the app

### Web (Linux / Cloud Agent)

```bash
npm install   # skip if node_modules exists
npx expo start --web --port 8081
```

Open `http://127.0.0.1:8081`. First meaningful paint is `[data-testid="screen-home"]`.

Expo web HTML for `/` does not send COOP/COEP, so `expo-sqlite` sync calls throw `SharedArrayBuffer is not defined`. `scripts/timing/web.mjs` adds those isolation headers while driving the real bundle. Prefer that helper over a raw browser tab when verifying Recipes, Plan, and Shop.

One-shot drive + screenshots:

```bash
node scripts/timing/web.mjs --url http://127.0.0.1:8081 --screenshots /opt/cursor/artifacts
```

If Playwright is missing:

```bash
npm install --no-save playwright
npx playwright install chromium
```

### iOS / Android (not available on this Linux VM)

```bash
npm run start:dev-client
# or
npx expo start --ios
npx expo start --android
```

Physical iPhone smoke: follow `docs/device-smoke-test.md` on an EAS development-device build. OCR and Whisper need that native client.

## Drive features

Use tab `testID`s: `tab-home`, `tab-recipes`, `tab-add`, `tab-plan`, `tab-shop`. Profile: `profile-button`.

1. **Home** — `screen-home`, guest banner, Add a recipe, Open sample recipe.
2. **Recipes** — `screen-recipes`; empty `recipes-empty` or list `recipes-list`; type in `recipes-search`.
3. **Add** — `screen-add`; `add-source-link`, `add-source-scan`, `add-source-manual`. Continue through the free-tier alert when shown.
4. **Paste / URL import** — `screen-import-url`; paste text or https URL; land on `screen-import-preview`; save only after review.
5. **Share import** — web has no OS share sheet. Open `/import/share` (`screen-import-share`). On device, follow smoke §2.
6. **OCR** — `screen-import-ocr`. On web/simulator without the native module, expect a clear error, not a crash.
7. **Manual** — `screen-import-manual` → preview → save.
8. **Plan** — `screen-plan`; empty week or day slots; add a recipe when the library is non-empty.
9. **Shop** — `screen-shop`; generate from plan when a week has meals; check off / undo.
10. **Pantry** — `profile-button` → `profile-open-pantry` or Recipes pantry chip; `screen-pantry`.
11. **Cook** — recipe detail `start-cooking`; `screen-cook`; Back/Next.
12. **Account** — export, trash restore, OpenAI parser settings (`profile-openai-parser`).

Hostile URLs from smoke §8 must show an error and must not navigate.

## Screenshots

Write PNGs under `/opt/cursor/artifacts/`:

- `whisk-web-home.png`
- `whisk-web-plan.png`
- `whisk-web-shop.png`
- `whisk-web-recipes.png`
- `whisk-web-add.png`
- `whisk-web-import-url.png` / `whisk-web-import-share.png` / `whisk-web-import-manual.png` when reachable

Record console/page errors. If Home never appears, check Metro logs for `whisper.rn` (web must load `import/transcribe/whisper.web.ts`).

## Timings

```bash
npm run timing
```

See [`docs/perf/timings.md`](../../docs/perf/timings.md).
