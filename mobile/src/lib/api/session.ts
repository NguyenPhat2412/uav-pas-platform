import {clearTokens, readTokens, writeTokens} from '@/lib/storage/secure-tokens';
import type {SessionEndReason, SessionStore, TokenPair} from '@/lib/api/core';

// Tokens are read from the Keychain once at start-up and kept in memory, so every request reads them synchronously.
let tokens: TokenPair | null = null;
let generation = 0;
let sessionRefresher: (() => Promise<string | null>) | null = null;
const listeners = new Set<(reason: SessionEndReason) => void>();
const tokenListeners = new Set<(accessToken: string | null) => void>();

export const sessionStore: SessionStore = {
    read: () => tokens,
    getGeneration: () => generation,
    save: async next => {
        generation += 1;
        tokens = next;
        await writeTokens(next);
        tokenListeners.forEach(listener => listener(next.accessToken));
    },
    clear: async reason => {
        const hadSession = tokens !== null;
        generation += 1;
        tokens = null;
        await clearTokens();
        tokenListeners.forEach(listener => listener(null));
        if (hadSession) listeners.forEach(listener => listener(reason));
    },
};

/** Loads the Keychain tokens; true when a session may still be alive (the backend decides with /auth/me). */
export async function restoreSession(): Promise<boolean> {
    generation += 1;
    tokens = await readTokens();
    tokenListeners.forEach(listener => listener(tokens?.accessToken ?? null));
    return tokens !== null;
}

/** Called when the backend refuses the session (or the user signs out), so the app returns to sign-in. */
export function onSessionEnded(listener: (reason: SessionEndReason) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** Notifies realtime sockets whenever the in-memory JWT is restored, refreshed, or cleared. */
export function onSessionTokenChanged(listener: (accessToken: string | null) => void): () => void {
    tokenListeners.add(listener);
    return () => tokenListeners.delete(listener);
}

/** Registers the HTTP client's token refresh routine without pulling React Native into pure realtime modules. */
export function registerSessionRefresher(refresher: () => Promise<string | null>): void {
    sessionRefresher = refresher;
}

/** Requests a fresh access token when an active WebSocket detects an expired JWT. */
export function requestSessionRefresh(): Promise<string | null> {
    return sessionRefresher ? sessionRefresher().catch(() => null) : Promise.resolve(null);
}
