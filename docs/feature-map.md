# Whisk feature map

User-facing features, entry files, and how to verify them. Device-level acceptance lives in [`docs/device-smoke-test.md`](./device-smoke-test.md). Linux / Cloud Agent verification uses Expo web + Playwright; **iOS is unverified** unless a Mac simulator or physical iPhone is available.

Start the app:

```bash
npx expo start --web --port 8081
# iOS / Android notes: docs/eas-dev-client.md and `npm run start:dev-client`
```

Tabs: Home · Recipes · Add · Plan · Shop. Account is a header button, not a sixth tab.

| Feature                           | Entry files                                                                    | How to verify                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| First launch, five-tab shell      | `app/_layout.tsx`, `app/(tabs)/_layout.tsx`                                    | App opens without crash; Home/Recipes/Add/Plan/Shop switch. Smoke §1.                                                |
| Home / guest mode / resume cook   | `app/(tabs)/index.tsx`, `components/trust/GuestModeBanner.tsx`                 | Home shows guest banner, Add CTA, Try cook mode / Continue cooking.                                                  |
| Recipe library, search, filters   | `app/(tabs)/recipes.tsx`, `features/recipes/useRecipeLibrary.ts`               | Empty state “No recipes yet” or `recipes-list`; search `recipes-search`; pantry chip opens pantry. Smoke §6a.        |
| Recipe detail + serving scale     | `app/recipe/[id].tsx`, `features/recipes/scale.ts`                             | Open a card; ingredients, units, Start cooking.                                                                      |
| Recipe edit + autosave            | `app/recipe/edit/[id].tsx`, `data/autosave.ts`                                 | Edit title/ingredients; save; reload persists.                                                                       |
| Add hub + free-tier gate          | `app/(tabs)/add.tsx`, `features/trust/freeTier.ts`                             | Limits shown **before** import; manual create is unlimited.                                                          |
| Paste / website URL import        | `app/import/url.tsx`, `import/adapters/websiteAdapter.ts`                      | Add → Paste a link; https URL or pasted text; preview before save. Smoke §3.                                         |
| OS share / auto-import            | `import/shareIntentHandler.ts`, `app/import/share.tsx`, `import/autoImport.ts` | Share sheet → `/import/share`. Web has no OS share; open `/import/share` directly. Smoke §2.                         |
| OCR / photo import                | `app/import/ocr.tsx`, `import/adapters/ocrAdapter.ts`                          | Add → Scan a photo. Native OCR needs a dev client. Missing module must error, not crash. Smoke §4.                   |
| Manual create                     | `app/import/manual.tsx`                                                        | Add → Create manually → Review before saving.                                                                        |
| Import preview + commit           | `app/import/preview.tsx`, `import/commit.ts`                                   | Never auto-save without preview (paste/OCR/manual). Share auto-import marks review + undo. Smoke §5.                 |
| Weekly meal plan                  | `app/(tabs)/plan.tsx`, `data/repositories/mealPlans.ts`                        | Empty week, add recipe to a slot, week prev/next.                                                                    |
| Plan templates + leftovers        | `features/plan-templates/`, plan modals in `components/plan/`                  | Save/apply template; leftovers to a later day.                                                                       |
| Grocery / Shop                    | `app/(tabs)/shop.tsx`, `features/shop/ShopScreen.tsx`                          | Empty list; generate from plan; check off, undo, aisle/recipe grouping.                                              |
| Pantry                            | `app/pantry.tsx`, `features/pantry/PantryScreen.tsx`                           | Account or Recipes pantry link; add staple; coverage labels on Recipes.                                              |
| Cook mode + timers                | `app/cook/[recipeId].tsx`, `features/cook/`                                    | Large Back/Next; timers; progress survives leaving the screen.                                                       |
| Account, export, trash, unlock UX | `app/profile.tsx`, `features/trust/exportRecipes.ts`                           | Profile button; export JSON; restore trash; honest guest/unlock copy.                                                |
| Recipe parser settings            | `app/settings/openai.tsx`, `import/parse/parseRecipeText.ts`                   | Optional OpenAI key; on-device parser remains default.                                                               |
| Household grocery collab          | `features/household/HouseholdCollabCard.tsx`, `docs/household-collab.md`       | Account card; guest/local still completes the core loop.                                                             |
| Compat import/export              | `import/compat/`, `docs/compat-io.md`                                          | Preview then confirm; hostile URL schemes rejected.                                                                  |
| Browser extension capture         | `app/extension/capture.tsx`, `extension/`                                      | `/extension/capture` validates payload then import preview.                                                          |
| Video / Whisper transcription     | `import/transcribe/whisper.ts` (native), `whisper.web.ts` (web stub)           | Native: share video → audio → transcript. Web: tabs boot; transcription reports unavailable. `docs/video-import.md`. |
| Safe URLs                         | `import/net/publicUrl.ts`, `import/parse/url.ts`                               | `javascript:`, `file:`, `data:`, and `http:` must reject. Smoke §8.                                                  |

## Verification commands

```bash
npm test
npm run typecheck
# Web user-flow (Linux):
npx expo start --web --port 8081
node scripts/timing/web.mjs --url http://127.0.0.1:8081 --screenshots /opt/cursor/artifacts
```

Expo web Recipes/Plan/Shop need SharedArrayBuffer. Drive them with `scripts/timing/web.mjs` (adds COOP/COEP). A raw tab at `/` currently crashes those screens.

iOS / Android: follow [`docs/device-smoke-test.md`](./device-smoke-test.md) on a development client. OCR, share extension, IAP, and Whisper native modules are **not** proven by Expo web.
