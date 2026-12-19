import { useEffect } from 'react';

import {
  createGroceryRealtimeHub,
  createHouseholdCollaboration,
  createInMemoryGroceryRealtimeTransport,
  getRepositories,
  type GroceryRealtimeEvent,
  type GroceryRealtimeUnsubscribe,
} from '@/data';
import { getAuthTokens, useAuthSessionStore } from '@/data/sync/authSession';

const sharedTransport = createInMemoryGroceryRealtimeTransport();

export function useHouseholdGrocerySync(input: {
  listId: string | null;
  householdId: string | null;
  onApplied: () => void;
}): void {
  const userId = useAuthSessionStore((s) => s.identity?.user.id ?? null);
  const mode = useAuthSessionStore((s) => s.mode);
  const { listId, householdId, onApplied } = input;

  useEffect(() => {
    if (mode !== 'signed_in' || !userId || !householdId || !listId) {
      return;
    }

    let cancelled = false;
    let unsubscribe: GroceryRealtimeUnsubscribe | null = null;

    void (async () => {
      try {
        const repos = getRepositories();
        const collab = createHouseholdCollaboration(repos);
        if (!collab.isActiveMember(householdId, userId)) {
          return;
        }
        const tokens = await getAuthTokens();
        if (!tokens || cancelled) {
          return;
        }
        const hub = createGroceryRealtimeHub({
          transport: sharedTransport,
          collaboration: collab,
          grocery: repos.grocery,
        });
        unsubscribe = await hub.subscribe({
          householdId,
          userId,
          tokens,
          onEvent: (event: GroceryRealtimeEvent) => {
            const result = hub.applyEvent(event);
            if (result.applied) {
              onApplied();
            }
          },
        });
      } catch {
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [mode, userId, householdId, listId, onApplied]);
}

export function getSharedGroceryRealtimeTransport() {
  return sharedTransport;
}
