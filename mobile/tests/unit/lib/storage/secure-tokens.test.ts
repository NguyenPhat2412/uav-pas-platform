import {beforeEach, describe, expect, test, vi} from 'vitest';
import {
    clearSupportVisitorToken,
    clearTokens,
    readSupportVisitorToken,
    readTokens,
    writeSupportVisitorToken,
    writeTokens,
} from '@/lib/storage/secure-tokens';

const secureStoreState = vi.hoisted(() => ({
    store: new Map<string, string>(),
    getItemAsync: vi.fn(),
    setItemAsync: vi.fn(),
    deleteItemAsync: vi.fn(),
}));

vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: secureStoreState.getItemAsync,
    setItemAsync: secureStoreState.setItemAsync,
    deleteItemAsync: secureStoreState.deleteItemAsync,
}));


const EXPECTED_OPTS = {keychainAccessible: 2};

describe('secure-tokens', () => {
    beforeEach(() => {
        secureStoreState.store.clear();
        secureStoreState.getItemAsync.mockReset().mockImplementation(async (key: string) => secureStoreState.store.get(key) ?? null);
        secureStoreState.setItemAsync.mockReset().mockImplementation(async (key: string, value: string) => {
            secureStoreState.store.set(key, value);
        });
        secureStoreState.deleteItemAsync.mockReset().mockImplementation(async (key: string) => {
            secureStoreState.store.delete(key);
        });
    });

    test('writes, reads, and clears access + refresh tokens using WHEN_UNLOCKED_THIS_DEVICE_ONLY', async () => {
        await writeTokens({accessToken: 'acc-1', refreshToken: 'ref-1'});

        expect(secureStoreState.setItemAsync).toHaveBeenCalledWith('uav_access_token', 'acc-1', EXPECTED_OPTS);
        expect(secureStoreState.setItemAsync).toHaveBeenCalledWith('uav_refresh_token', 'ref-1', EXPECTED_OPTS);

        await expect(readTokens()).resolves.toEqual({accessToken: 'acc-1', refreshToken: 'ref-1'});

        await clearTokens();
        expect(secureStoreState.deleteItemAsync).toHaveBeenCalledWith('uav_access_token', EXPECTED_OPTS);
        expect(secureStoreState.deleteItemAsync).toHaveBeenCalledWith('uav_refresh_token', EXPECTED_OPTS);
        await expect(readTokens()).resolves.toBeNull();
    });

    test('readTokens returns null when either token is missing or Keychain throws', async () => {
        secureStoreState.store.set('uav_access_token', 'only-access');
        await expect(readTokens()).resolves.toBeNull();

        secureStoreState.getItemAsync.mockRejectedValueOnce(new Error('Keychain locked'));
        await expect(readTokens()).resolves.toBeNull();
    });

    test('clearTokens settles cleanly even if one Keychain delete rejects', async () => {
        secureStoreState.store.set('uav_access_token', 'a');
        secureStoreState.store.set('uav_refresh_token', 'r');
        secureStoreState.deleteItemAsync
            .mockRejectedValueOnce(new Error('delete failed'))
            .mockImplementationOnce(async (key: string) => {
                secureStoreState.store.delete(key);
            });

        await expect(clearTokens()).resolves.toBeUndefined();
        expect(secureStoreState.store.has('uav_refresh_token')).toBe(false);
    });

    test('support visitor token trims whitespace on read/write, handles Keychain errors, and clears cleanly', async () => {
        await writeSupportVisitorToken('  vis-token-99  ');
        expect(secureStoreState.setItemAsync).toHaveBeenCalledWith(
            'uav_support_visitor_token',
            'vis-token-99',
            EXPECTED_OPTS,
        );
        await expect(readSupportVisitorToken()).resolves.toBe('vis-token-99');

        secureStoreState.store.set('uav_support_visitor_token', '   ');
        await expect(readSupportVisitorToken()).resolves.toBeNull();

        secureStoreState.getItemAsync.mockRejectedValueOnce(new Error('denied'));
        await expect(readSupportVisitorToken()).resolves.toBeNull();

        await clearSupportVisitorToken();
        expect(secureStoreState.deleteItemAsync).toHaveBeenCalledWith('uav_support_visitor_token', EXPECTED_OPTS);
    });
});
