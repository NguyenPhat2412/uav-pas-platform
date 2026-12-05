import {afterEach, describe, expect, test, vi} from 'vitest';
import {mobileSettingsService} from '@/api/site-info.api';
import {ApiError} from '@/lib/api/client';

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


const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('mobileSettingsService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('fetches publicSiteInfo, falls back to null on failure, and manages admin settings + history', async () => {
        const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()
            .mockResolvedValueOnce(json({siteName: 'UAV PAS'}))
            .mockRejectedValueOnce(new TypeError('offline'))
            .mockResolvedValueOnce(json([{configKey: 'support.phone'}]))
            .mockResolvedValueOnce(json({configKey: 'support.phone', configValue: '1900'}))
            .mockResolvedValueOnce(json([]));
        vi.stubGlobal('fetch', fetchMock);

        await expect(mobileSettingsService.publicSiteInfo()).resolves.toEqual({siteName: 'UAV PAS'});
        await expect(mobileSettingsService.publicSiteInfo()).resolves.toBeNull();
        await mobileSettingsService.listSettings();
        await mobileSettingsService.updateSetting('support.phone', '1900');
        await mobileSettingsService.settingHistory('support.phone');

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/public\/site-info$/);
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/settings$/);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/settings\/support\.phone$/);
        expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe('PUT');
        expect(JSON.parse(String((fetchMock.mock.calls[3]?.[1] as RequestInit).body))).toEqual({configValue: '1900'});
        expect(fetchMock.mock.calls[4]?.[0]).toContain('/api/v1/settings/support.phone/history?limit=25');
    });

    test('propagates 403 ApiError on unauthorized updateSetting', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Forbidden'}, 403)));
        await expect(mobileSettingsService.updateSetting('k', 'v')).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 403,
        );
    });
});
