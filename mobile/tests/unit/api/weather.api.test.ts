import {afterEach, describe, expect, test, vi} from 'vitest';
import {weatherService} from '@/api/weather.api';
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


describe('weatherService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('queries forecast, mission weather, stations, and admin provider settings', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ok: true}), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await weatherService.forecast({lat: 21.01, lng: 105.52, at: '2026-12-10T08:00:00Z', serviceId: 3});
        await weatherService.forMission(42);
        await weatherService.stations();
        await weatherService.providerSettings();
        await weatherService.updateProvider({provider: 'OPEN_METEO', enforcePreflight: true} as never);

        expect(fetchMock.mock.calls[0]?.[0]).toContain(
            '/api/v1/weather/forecast?lat=21.01&lng=105.52&at=2026-12-10T08%3A00%3A00Z&serviceId=3',
        );
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/weather\/missions\/42$/);
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/weather\/stations$/);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/admin\/weather\/provider$/);
        expect(fetchMock.mock.calls[4]?.[0]).toMatch(/\/api\/v1\/admin\/weather\/provider$/);
        expect((fetchMock.mock.calls[4]?.[1] as RequestInit).method).toBe('PUT');
    });

    test('propagates 503 ApiError when weather upstream is unavailable', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'Weather upstream down'}), {status: 503, headers: {'content-type': 'application/json'}})));
        await expect(weatherService.stations()).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 503,
        );
    });
});
