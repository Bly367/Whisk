import { runImport, resetImportAdapters } from '@/import/adapters/registry';

/**
 * CI Maestro paste path (no URL) must produce a reviewable draft.
 * websiteAdapter.canHandle previously rejected non-URL text, so Import with
 * pasted text showed "Whisk does not recognize that source yet."
 */
describe('paste-only import (ios-sim-verify)', () => {
  afterEach(() => {
    resetImportAdapters();
  });

  it('imports freeform recipe text without a URL into a preview draft', async () => {
    const result = await runImport({
      text: `Simple Pasta

Ingredients:
1 lb pasta
2 tbsp olive oil
3 cloves garlic

Instructions:
1. Boil pasta
2. Saute garlic in oil
3. Toss and serve`,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.title.toLowerCase()).toContain('pasta');
    expect(result.draft.ingredients.length).toBeGreaterThan(0);
    expect(result.draft.instructions.length).toBeGreaterThan(0);
  });
});
