import {beforeEach, describe, expect, test, vi} from 'vitest';
import {
    readDevApiBaseUrl,
    readSavedLocale,
    readSavedPortal,
    readSavedPushEndpoint,
    readSavedQueryCache,
    readSavedTextSize,
    saveDevApiBaseUrl,
    saveLocale,
    savePortal,
    savePushEndpoint,
    saveQueryCache,
    saveTextSize,
} from '@/lib/storage/preferences';

const storageState = vi.hoisted(() => ({
    map: new Map<string, string>(),
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: storageState.getItem,
        setItem: storageState.setItem,
        removeItem: storageState.removeItem,
    },
}));


describe('preferences storage', () => {
    beforeEach(() => {
        storageState.map.clear();
        storageState.getItem.mockReset().mockImplementation(async (k: string) => storageState.map.get(k) ?? null);
        storageState.setItem.mockReset().mockImplementation(async (k: string, v: string) => {
            storageState.map.set(k, v);
        });
        storageState.removeItem.mockReset().mockImplementation(async (k: string) => {
            storageState.map.delete(k);
        });
    });

    test('persists and reads locale and text size preferences', async () => {
        await saveLocale('ja');
        await expect(readSavedLocale()).resolves.toBe('ja');

        await saveTextSize('large');
        await expect(readSavedTextSize()).resolves.toBe('large');
    });

    test('readSavedPortal accepts only customer or operations and rejects invalid values', async () => {
        await savePortal('operations');
        await expect(readSavedPortal()).resolves.toBe('operations');

        await savePortal('customer');
        await expect(readSavedPortal()).resolves.toBe('customer');

        storageState.map.set('uav_portal', 'admin');
        await expect(readSavedPortal()).resolves.toBeNull();
    });

    test('push endpoint trims values and removes key when cleared or blank', async () => {
        await savePushEndpoint('  ExponentPushToken[abc]  ');
        await expect(readSavedPushEndpoint()).resolves.toBe('ExponentPushToken[abc]');

        storageState.map.set('uav_push_endpoint', '   ');
        await expect(readSavedPushEndpoint()).resolves.toBeNull();

        await savePushEndpoint('   ');
        expect(storageState.removeItem).toHaveBeenCalledWith('uav_push_endpoint');

        await savePushEndpoint(null);
        expect(storageState.removeItem).toHaveBeenCalledWith('uav_push_endpoint');
    });

    test('query cache is scoped per userId and removes snapshot when null', async () => {
        await saveQueryCache(42, '{"savedAt":1}');
        await expect(readSavedQueryCache(42)).resolves.toBe('{"savedAt":1}');
        await expect(readSavedQueryCache(43)).resolves.toBeNull();

        await saveQueryCache(42, null);
        expect(storageState.removeItem).toHaveBeenCalledWith('uav-pas:query-cache:42');
        await expect(readSavedQueryCache(42)).resolves.toBeNull();
    });

    test('dev API base URL trims on save and removes key when blank or null', async () => {
        await saveDevApiBaseUrl('  http://192.168.1.9:8080  ');
        await expect(readDevApiBaseUrl()).resolves.toBe('http://192.168.1.9:8080');

        await saveDevApiBaseUrl('');
        expect(storageState.removeItem).toHaveBeenCalledWith('uav_dev_api_url');
        await expect(readDevApiBaseUrl()).resolves.toBeNull();
    });

    test('swallows AsyncStorage read/write failures safely without throwing', async () => {
        storageState.getItem.mockRejectedValue(new Error('disk full'));
        storageState.setItem.mockRejectedValue(new Error('disk full'));
        storageState.removeItem.mockRejectedValue(new Error('disk full'));

        await expect(readSavedLocale()).resolves.toBeNull();
        await expect(saveLocale('en')).resolves.toBeUndefined();
        await expect(readSavedTextSize()).resolves.toBeNull();
        await expect(saveTextSize('normal')).resolves.toBeUndefined();
        await expect(readSavedPortal()).resolves.toBeNull();
        await expect(savePortal('customer')).resolves.toBeUndefined();
        await expect(readSavedPushEndpoint()).resolves.toBeNull();
        await expect(savePushEndpoint('tok')).resolves.toBeUndefined();
        await expect(readSavedQueryCache(1)).resolves.toBeNull();
        await expect(saveQueryCache(1, 'snap')).resolves.toBeUndefined();
        await expect(readDevApiBaseUrl()).resolves.toBeNull();
        await expect(saveDevApiBaseUrl('http://localhost:8080')).resolves.toBeUndefined();
    });
});
