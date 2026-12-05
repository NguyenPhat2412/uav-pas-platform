import {afterEach, describe, expect, test, vi} from 'vitest';
import {fetchMobileLocaleBundle, switchMobileLocale} from '@/api/i18n.api';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));


describe('i18n.api', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('fetches and switches remote locale bundles', async () => {
        const bundle = {locale: 'ja', version: 'v1', messages: {common: {ok: 'OK'}}};
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(bundle), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await expect(fetchMobileLocaleBundle('ja')).resolves.toEqual(bundle);
        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/public\/i18n\/ja$/);

        await expect(switchMobileLocale('en')).resolves.toEqual(bundle);
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/public\/i18n\/switch$/);
        expect(JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body))).toEqual({locale: 'en'});
    });

    test('returns null silently when network or server fails so bundled catalog stays active', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'down'}), {status: 503, headers: {'content-type': 'application/json'}})));
        await expect(fetchMobileLocaleBundle('vi')).resolves.toBeNull();

        vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))));
        await expect(switchMobileLocale('vi')).resolves.toBeNull();
    });
});
