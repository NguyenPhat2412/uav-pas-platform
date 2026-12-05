import {afterEach, describe, expect, test, vi} from 'vitest';
import {airspaceService} from '@/api/airspace.api';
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


describe('airspaceService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('lists zones with activeOnly flag, checks airspace, and runs zone CRUD endpoints', async () => {
        const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
            new Response(init?.method === 'DELETE' ? null : JSON.stringify({ok: true}), {
                status: init?.method === 'DELETE' ? 204 : 200,
                headers: {'content-type': 'application/json'},
            }),
        );
        vi.stubGlobal('fetch', fetchMock);

        await airspaceService.zones();
        expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/v1/airspace/zones?activeOnly=true');

        await airspaceService.zones(false);
        expect(fetchMock.mock.calls[1]?.[0]).toContain('/api/v1/airspace/zones?activeOnly=false');

        const checkPayload = {lat: 21.01, lng: 105.52, altitudeMeters: 80} as never;
        await airspaceService.check(checkPayload);
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/airspace\/check$/);
        expect((fetchMock.mock.calls[2]?.[1] as RequestInit).method).toBe('POST');
        expect(JSON.parse(String((fetchMock.mock.calls[2]?.[1] as RequestInit).body))).toEqual(checkPayload);

        const zoneInput = {name: 'Zone A', zoneType: 'WARNING', active: true} as never;
        await airspaceService.createZone(zoneInput);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/airspace\/zones$/);
        expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe('POST');

        await airspaceService.updateZone(14, zoneInput);
        expect(fetchMock.mock.calls[4]?.[0]).toMatch(/\/api\/v1\/airspace\/zones\/14$/);
        expect((fetchMock.mock.calls[4]?.[1] as RequestInit).method).toBe('PUT');

        await airspaceService.deleteZone(14);
        expect(fetchMock.mock.calls[5]?.[0]).toMatch(/\/api\/v1\/airspace\/zones\/14$/);
        expect((fetchMock.mock.calls[5]?.[1] as RequestInit).method).toBe('DELETE');
    });

    test('surfaces 409 conflict ApiError from airspace zone mutations', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => new Response(JSON.stringify({message: 'Duplicate zone'}), {status: 409, headers: {'content-type': 'application/json'}})),
        );
        await expect(airspaceService.createZone({name: 'Dup'} as never)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 409,
        );
    });
});
