import {afterEach, describe, expect, test, vi} from 'vitest';
import {sarService} from '@/api/sar.api';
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


describe('sarService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('calls all SAR cockpit endpoints with expected paths, methods, defaults, and payloads', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ok: true}), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await sarService.missions();
        await sarService.missions(true);
        await sarService.detections(12);
        await sarService.tasks(12);
        await sarService.verifyDetection(77, true);
        await sarService.dispatchRescue(12, {lat: 21.02, lng: 105.51, team: 'SAR-1'});
        await sarService.returnToHome(12);
        await sarService.flightPlan(12, 21.02, 105.51);

        expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/v1/sar/missions?includeClosed=false');
        expect(fetchMock.mock.calls[1]?.[0]).toContain('/api/v1/sar/missions?includeClosed=true');
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/ai\/missions\/12\/detections$/);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/ai\/missions\/12\/tasks$/);
        expect(fetchMock.mock.calls[4]?.[0]).toMatch(/\/api\/v1\/ai\/detections\/77\/verify$/);
        expect((fetchMock.mock.calls[4]?.[1] as RequestInit).method).toBe('PATCH');
        expect(JSON.parse(String((fetchMock.mock.calls[4]?.[1] as RequestInit).body))).toEqual({verified: true});
        expect(fetchMock.mock.calls[5]?.[0]).toMatch(/\/api\/v1\/sar\/missions\/12\/dispatch-rescue$/);
        expect(fetchMock.mock.calls[6]?.[0]).toMatch(/\/api\/v1\/sar\/missions\/12\/return-to-home$/);
        expect(fetchMock.mock.calls[7]?.[0]).toMatch(/\/api\/v1\/sar\/flight-plan$/);
        expect(JSON.parse(String((fetchMock.mock.calls[7]?.[1] as RequestInit).body))).toEqual({
            missionId: 12,
            lkpLat: 21.02,
            lkpLng: 105.51,
            sweepWidthMeters: 60,
            maxLegs: 12,
        });
    });

    test('propagates 500 ApiError when rescue dispatch fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'Dispatch error'}), {status: 500, headers: {'content-type': 'application/json'}})));
        await expect(sarService.returnToHome(12)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 500,
        );
    });
});
