import { cacheRecipeImage } from '@/import/images/cache';
import type { ImportDraft } from '@/import/types';

export async function withCachedRecipeImage(draft: ImportDraft): Promise<ImportDraft> {
  if (!draft.imageUri?.trim()) return draft;
  const cached = await cacheRecipeImage(draft.imageUri);
  if (!cached || cached === draft.imageUri) return draft;
  return { ...draft, imageUri: cached };
}
