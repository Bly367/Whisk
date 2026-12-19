
export const GROCERY_CONFLICT_POLICY = {
  strategy: 'last_write_wins' as const,
  distinctItems: 'merge' as const,
  tieBreaker: 'revision' as const,
  summary:
    'Per grocery item, last-write-wins by updatedAtIso (revision tiebreaker). ' +
    'Distinct item ids merge. Soft-delete is a write competing under the same LWW rules. ' +
    'Reorder events LWW against the list updatedAt clock. ' +
    'applyEvent requires list.householdId === event.householdId.',
};

export type GroceryConflictCandidate = {
  id: string;
  name: string;
  quantity: string | null;
  isCompleted: boolean;
  position: number;
  updatedAtIso: string;
  revision: number;
  deleted: boolean;
};

export function resolveGroceryItemConflict(
  a: GroceryConflictCandidate,
  b: GroceryConflictCandidate,
): GroceryConflictCandidate {
  if (a.id !== b.id) {
    return b.updatedAtIso >= a.updatedAtIso ? b : a;
  }
  if (a.updatedAtIso !== b.updatedAtIso) {
    return a.updatedAtIso > b.updatedAtIso ? a : b;
  }
  return a.revision >= b.revision ? a : b;
}

export function shouldApplyRemoteGroceryWrite(
  local: GroceryConflictCandidate | null,
  incoming: GroceryConflictCandidate,
): boolean {
  if (!local) {
    return true;
  }
  return resolveGroceryItemConflict(local, incoming) === incoming;
}
