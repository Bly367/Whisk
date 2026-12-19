
export const PANTRY_UI_MUTATIONS = ['create', 'update', 'consume'] as const;

export type PantryUiMutation = (typeof PANTRY_UI_MUTATIONS)[number];

export function isPantryUiSoftDeleteAllowed(): boolean {
  return false;
}

export function refusePantryUiSoftDelete(itemName?: string): never {
  const subject = itemName?.trim() ? ` ${itemName.trim()}` : '';
  throw new Error(
    `Pantry Remove is not available${subject}. Mark items as used up instead (Show used up keeps history). Soft-delete needs confirm and undo before it can return.`,
  );
}
