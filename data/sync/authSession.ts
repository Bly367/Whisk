import { create } from 'zustand';

import type {
  AuthIdentity,
  AuthMode,
  AuthTokens,
  AuthTransport,
  AuthUser,
  SecureTokenStorage,
  SignInCredentials,
} from '@/data/sync/contracts';
import {
  createSecureTokenStorage,
  createMemorySecureTokenStorage,
} from '@/data/sync/secureTokenStorage';
import { useSessionStore } from '@/features/trust/sessionStore';

type AuthSessionDeps = {
  storage: SecureTokenStorage;
  transport: AuthTransport;
};

export type AuthSessionState = {
  mode: AuthMode;
  identity: AuthIdentity | null;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  signIn: (credentials: SignInCredentials) => Promise<void>;
  signOut: () => Promise<void>;
  getTokens: () => Promise<AuthTokens | null>;
  configureForTests: (deps: Partial<AuthSessionDeps>) => void;
  resetForTests: () => Promise<void>;
};

let deps: AuthSessionDeps = {
  storage: createSecureTokenStorage(),
  transport: createStubAuthTransport(),
};

function identityFrom(user: AuthUser, hasTokens: boolean): AuthIdentity {
  return { user, hasTokens };
}

export function createStubAuthTransport(
  preset?: { user?: AuthUser; tokens?: AuthTokens },
): AuthTransport {
  return {
    async signIn(credentials) {
      const email = credentials.email.trim().toLowerCase();
      if (!email || !credentials.password) {
        throw new Error('Email and password are required.');
      }
      const user =
        preset?.user ??
        ({
          id: `stub-${email}`,
          email,
          displayName: email.split('@')[0] || null,
        } satisfies AuthUser);
      const tokens =
        preset?.tokens ??
        ({
          accessToken: `stub-access-${user.id}`,
          refreshToken: `stub-refresh-${user.id}`,
          expiresAtIso: null,
        } satisfies AuthTokens);
      return { user, tokens };
    },
    async signOut() {
    },
  };
}

export const useAuthSessionStore = create<AuthSessionState>((set, get) => ({
  mode: 'guest',
  identity: null,
  hydrated: false,

  configureForTests(partial) {
    deps = {
      storage: partial.storage ?? deps.storage,
      transport: partial.transport ?? deps.transport,
    };
  },

  async resetForTests() {
    deps = {
      storage: createMemorySecureTokenStorage(),
      transport: createStubAuthTransport(),
    };
    await deps.storage.clear();
    set({ mode: 'guest', identity: null, hydrated: true });
  },

  async hydrate() {
    try {
      const tokens = await deps.storage.read();
      if (tokens) {
        const identity = identityFrom(
          {
            id: 'restored',
            email: null,
            displayName: null,
          },
          true,
        );
        set({ mode: 'signed_in', identity, hydrated: true });
        await useSessionStore.getState().setMode('signed_in');
        return;
      }
    } catch {
    }
    set({ mode: 'guest', identity: null, hydrated: true });
    await useSessionStore.getState().setMode('guest');
  },

  async signIn(credentials) {
    const { user, tokens } = await deps.transport.signIn(credentials);
    await deps.storage.write(tokens);
    set({
      mode: 'signed_in',
      identity: identityFrom(user, true),
      hydrated: true,
    });
    await useSessionStore.getState().setMode('signed_in');
  },

  async signOut() {
    try {
      await deps.transport.signOut();
    } catch {
    }
    await deps.storage.clear();
    set({ mode: 'guest', identity: null, hydrated: true });
    await useSessionStore.getState().setMode('guest');
  },

  async getTokens() {
    return deps.storage.read();
  },
}));

export function getAuthTokens(): Promise<AuthTokens | null> {
  return useAuthSessionStore.getState().getTokens();
}
