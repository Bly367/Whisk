import * as SecureStore from 'expo-secure-store';

import type { AuthTokens, SecureTokenStorage } from '@/data/sync/contracts';

export const SECURE_TOKEN_STORAGE_KEY = 'whisk.auth.tokens.v1';

function parseTokens(raw: string | null): AuthTokens | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<AuthTokens>;
    if (
      typeof parsed.accessToken !== 'string' ||
      typeof parsed.refreshToken !== 'string' ||
      (parsed.expiresAtIso !== null &&
        parsed.expiresAtIso !== undefined &&
        typeof parsed.expiresAtIso !== 'string')
    ) {
      return null;
    }
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      expiresAtIso: parsed.expiresAtIso ?? null,
    };
  } catch {
    return null;
  }
}

export function createSecureTokenStorage(
  options: { key?: string } = {},
): SecureTokenStorage {
  const key = options.key ?? SECURE_TOKEN_STORAGE_KEY;
  return {
    async read() {
      const raw = await SecureStore.getItemAsync(key);
      return parseTokens(raw);
    },
    async write(tokens) {
      await SecureStore.setItemAsync(key, JSON.stringify(tokens));
    },
    async clear() {
      await SecureStore.deleteItemAsync(key);
    },
  };
}

export function createMemorySecureTokenStorage(): SecureTokenStorage {
  let held: AuthTokens | null = null;
  return {
    async read() {
      return held;
    },
    async write(tokens) {
      held = { ...tokens };
    },
    async clear() {
      held = null;
    },
  };
}
