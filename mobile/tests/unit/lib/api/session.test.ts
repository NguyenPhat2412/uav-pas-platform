import {beforeEach, describe, expect, test, vi} from 'vitest';
import {
    onSessionEnded,
    onSessionTokenChanged,
    restoreSession,
    sessionStore,
} from '@/lib/api/session';

const tokenStorageMock = vi.hoisted(() => ({
    readTokens: vi.fn(),
    writeTokens: vi.fn(),
    clearTokens: vi.fn(),
}));

vi.mock('@/lib/storage/secure-tokens', () => tokenStorageMock);


describe('session store', () => {
    beforeEach(async () => {
        tokenStorageMock.readTokens.mockReset().mockResolvedValue(null);
        tokenStorageMock.writeTokens.mockReset().mockResolvedValue(undefined);
        tokenStorageMock.clearTokens.mockReset().mockResolvedValue(undefined);
        await sessionStore.clear('signed-out');
        tokenStorageMock.clearTokens.mockClear();
    });

    test('save writes to Keychain, updates sync cache, and notifies token listeners', async () => {
        const seenTokens: (string | null)[] = [];
        const unsub = onSessionTokenChanged(token => seenTokens.push(token));

        await sessionStore.save({accessToken: 'jwt-1', refreshToken: 'ref-1'});

        expect(sessionStore.read()).toEqual({accessToken: 'jwt-1', refreshToken: 'ref-1'});
        expect(tokenStorageMock.writeTokens).toHaveBeenCalledWith({accessToken: 'jwt-1', refreshToken: 'ref-1'});
        expect(seenTokens).toEqual(['jwt-1']);

        unsub();
    });

    test('clear notifies session-ended listeners only when a session was active', async () => {
        const ended: string[] = [];
        const tokens: (string | null)[] = [];
        const unsubEnd = onSessionEnded(reason => ended.push(reason));
        const unsubTok = onSessionTokenChanged(token => tokens.push(token));

        // Clearing while signed out should NOT fire onSessionEnded.
        await sessionStore.clear('expired');
        expect(ended).toEqual([]);
        expect(tokens).toEqual([null]);

        // Clearing an active session fires both listeners with the reason.
        await sessionStore.save({accessToken: 'jwt-2', refreshToken: 'ref-2'});
        await sessionStore.clear('expired');
        expect(sessionStore.read()).toBeNull();
        expect(ended).toEqual(['expired']);
        expect(tokens).toEqual([null, 'jwt-2', null]);

        unsubEnd();
        unsubTok();
        await sessionStore.save({accessToken: 'jwt-3', refreshToken: 'ref-3'});
        await sessionStore.clear('signed-out');
        expect(ended).toEqual(['expired']);
    });

    test('restoreSession hydrates memory from Keychain and returns presence boolean', async () => {
        const seenTokens: (string | null)[] = [];
        const unsub = onSessionTokenChanged(token => seenTokens.push(token));

        tokenStorageMock.readTokens.mockResolvedValueOnce(null);
        await expect(restoreSession()).resolves.toBe(false);
        expect(sessionStore.read()).toBeNull();

        tokenStorageMock.readTokens.mockResolvedValueOnce({accessToken: 'restored-jwt', refreshToken: 'restored-ref'});
        await expect(restoreSession()).resolves.toBe(true);
        expect(sessionStore.read()).toEqual({accessToken: 'restored-jwt', refreshToken: 'restored-ref'});
        expect(seenTokens).toEqual([null, 'restored-jwt']);

        unsub();
    });
});
