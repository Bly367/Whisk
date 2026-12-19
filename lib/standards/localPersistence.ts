
export type SyncStatus = 'saved_locally' | 'syncing' | 'synced' | 'needs_attention';

export type LocalWriteResult = {
  persisted: boolean;
};

export type SyncAttempt = 'idle' | 'in_progress' | 'success' | 'failure';

export function statusAfterLocalWrite(result: LocalWriteResult): SyncStatus {
  return result.persisted ? 'saved_locally' : 'needs_attention';
}

export function mayCelebrateSuccess(args: {
  localPersisted: boolean;
  syncComplete?: boolean;
}): boolean {
  if (!args.localPersisted) {
    return false;
  }
  return true;
}

export function resolveSyncStatus(args: {
  localPersisted: boolean;
  sync: SyncAttempt;
}): SyncStatus {
  if (!args.localPersisted) {
    return 'needs_attention';
  }
  switch (args.sync) {
    case 'in_progress':
      return 'syncing';
    case 'success':
      return 'synced';
    case 'failure':
      return 'needs_attention';
    case 'idle':
      return 'saved_locally';
    default: {
      const _exhaustive: never = args.sync;
      return _exhaustive;
    }
  }
}

export function assertDomainWritePath(path: 'repository' | 'zustand' | 'ad_hoc_sqlite'): void {
  if (path !== 'repository') {
    throw new Error(`Invalid domain write path "${path}". Use typed repositories → SQLite only.`);
  }
}
