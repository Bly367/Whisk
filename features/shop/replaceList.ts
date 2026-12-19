import type { GroceryListWithItems, Repositories } from '@/data';
import {
  commitGroceryPreview,
  type GroceryGeneratePreview,
} from '@/features/shop/generateFromPlan';

export type ReplaceGroceryResult = {
  created: GroceryListWithItems;
  replacedListId: string | null;
  replacedListName: string | null;
};

export function replaceGroceryListFromPreview(
  grocery: Repositories['grocery'],
  preview: GroceryGeneratePreview,
  previous: GroceryListWithItems | null,
): ReplaceGroceryResult {
  const created = commitGroceryPreview(grocery, preview);
  const replacedListId = previous?.id ?? null;
  const replacedListName = previous?.name ?? null;
  if (replacedListId) {
    grocery.softDeleteList(replacedListId);
  }
  return { created, replacedListId, replacedListName };
}

export function undoReplaceGroceryList(
  grocery: Repositories['grocery'],
  params: { newListId: string; previousListId: string },
): GroceryListWithItems {
  grocery.softDeleteList(params.newListId);
  return grocery.restoreList(params.previousListId);
}
