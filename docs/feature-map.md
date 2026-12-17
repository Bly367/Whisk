# Whisk feature map

User-facing features, entry files, and how to verify them.

**Preferred proof:** GitHub Actions workflow [`ios-sim-verify`](../.github/workflows/ios-sim-verify.yml) on pinned `macos-15` / `macos-14` (real iOS Simulator + Maestro). Agents trigger it with `gh workflow run ios-sim-verify.yml` and read `summary.md` from the `ios-sim-verify` artifact — Brian does not run the simulator.

**Linux fallback:** Expo web + Playwright (`scripts/timing/web.mjs`). Native OCR, share extension, IAP, and Whisper are **not** proven by web; use the latest green `ios-sim-verify` run or see [`docs/perf/ios-verify-floor.md`](./perf/ios-verify-floor.md) for hard limits.

Device acceptance checklist (physical iPhone): [`docs/device-smoke-test.md`](./device-smoke-test.md). Agent skill: [`.cursor/skills/verify/SKILL.md`](../.cursor/skills/verify/SKILL.md).

## Start / trigger

```bash
# iOS (preferred) — from the PR branch
gh workflow run ios-sim-verify.yml --ref "$(git branch --show-current)"
gh run list --workflow=ios-sim-verify.yml --limit 1
gh run download <run-id> -n ios-sim-verify -D /tmp/ios-sim-verify
cat /tmp/ios-sim-verify/summary.md

# Web fallback (Linux)
npx expo start --web --port 8081
node scripts/timing/web.mjs --url http://127.0.0.1:8081 --screenshots /opt/cursor/artifacts
```

Tabs: Home · Recipes · Add · Plan · Shop. Account is a header button, not a sixth tab.

| Feature                           | Entry files                                                                    | How to verify                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| First launch, five-tab shell      | `app/_layout.tsx`, `app/(tabs)/_layout.tsx`                                    | Maestro `home` + tab flows; or web smoke §1.                                                                         |
| Home / guest mode / resume cook   | `app/(tabs)/index.tsx`, `components/trust/GuestModeBanner.tsx`                 | `.maestro/home.yaml` → `screen-home`.                                                                                |
| Recipe library, search, filters   | `app/(tabs)/recipes.tsx`, `features/recipes/useRecipeLibrary.ts`               | `.maestro/recipes.yaml` → `screen-recipes`.                                                                          |
| Recipe detail + serving scale     | `app/recipe/[id].tsx`, `features/recipes/scale.ts`                             | Open a card after import; ingredients, Start cooking.                                                                |
| Recipe edit + autosave            | `app/recipe/edit/[id].tsx`, `data/autosave.ts`                                 | Edit title/ingredients; save; reload persists.                                                                       |
| Add hub + free-tier gate          | `app/(tabs)/add.tsx`, `features/trust/freeTier.ts`                             | `.maestro/add.yaml`; import flows tap Alert `Continue`.                                                              |
| Paste / website URL import        | `app/import/url.tsx`, `import/adapters/websiteAdapter.ts`                      | `.maestro/import-url.yaml` (paste path, no network).                                                                 |
| OS share / auto-import            | `import/shareIntentHandler.ts`, `app/import/share.tsx`, `import/autoImport.ts` | `.maestro/import-share.yaml` via `whisk://verify/share` (store seed). Real Instagram/TikTok sheet → floor doc.       |
| OCR / photo import                | `app/import/ocr.tsx`, `import/adapters/ocrAdapter.ts`                          | Add → Scan. Simulator may lack Vision path; missing module must error, not crash. Physical smoke §4.                 |
| Manual create                     | `app/import/manual.tsx`                                                        | `.maestro/import-manual.yaml`.                                                                                       |
| Import preview + commit           | `app/import/preview.tsx`, `import/commit.ts`                                   | Covered by URL + manual Maestro flows → `screen-import-preview`.                                                     |
| Weekly meal plan                  | `app/(tabs)/plan.tsx`, `data/repositories/mealPlans.ts`                        | `.maestro/plan.yaml`.                                                                                                |
| Plan templates + leftovers        | `features/plan-templates/`, plan modals in `components/plan/`                  | Save/apply template; leftovers to a later day.                                                                       |
| Grocery / Shop                    | `app/(tabs)/shop.tsx`, `features/shop/ShopScreen.tsx`                          | `.maestro/shop.yaml`.                                                                                                |
| Pantry                            | `app/pantry.tsx`, `features/pantry/PantryScreen.tsx`                           | Account or Recipes pantry link; add staple.                                                                          |
| Cook mode + timers                | `app/cook/[recipeId].tsx`, `features/cook/`                                    | Large Back/Next; timers; progress survives leaving the screen.                                                       |
| Account, export, trash, unlock UX | `app/profile.tsx`, `features/trust/exportRecipes.ts`                           | Profile button; export JSON; restore trash; honest guest/unlock copy.                                                |
| Recipe parser settings            | `app/settings/openai.tsx`, `import/parse/parseRecipeText.ts`                   | Optional OpenAI key; on-device parser remains default.                                                               |
| Household grocery collab          | `features/household/HouseholdCollabCard.tsx`, `docs/household-collab.md`       | Account card; guest/local still completes the core loop.                                                             |
| Compat import/export              | `import/compat/`, `docs/compat-io.md`                                          | Preview then confirm; hostile URL schemes rejected.                                                                  |
| Browser extension capture         | `app/extension/capture.tsx`, `extension/`                                      | `/extension/capture` validates payload then import preview.                                                          |
| Video / Whisper transcription     | `import/transcribe/whisper.ts` (native), `whisper.web.ts` (web stub)           | `.maestro/whisper.yaml` → `whisk://verify/whisper` + injected `ggml-tiny.en.bin`.                                    |
| Safe URLs                         | `import/net/publicUrl.ts`, `import/parse/url.ts`                               | `javascript:`, `file:`, `data:`, and `http:` must reject. Smoke §8.                                                  |

## Verification commands

```bash
npm test
npm run typecheck
# iOS Simulator (CI):
gh workflow run ios-sim-verify.yml --ref "$(git branch --show-current)"
# Web user-flow (Linux):
npx expo start --web --port 8081
node scripts/timing/web.mjs --url http://127.0.0.1:8081 --screenshots /opt/cursor/artifacts
```

Expo web Recipes/Plan/Shop need SharedArrayBuffer. Drive them with `scripts/timing/web.mjs` (adds COOP/COEP).

iOS Simulator proof is the `ios-sim-verify` artifact. Physical-only gaps are listed in [`docs/perf/ios-verify-floor.md`](./perf/ios-verify-floor.md).
