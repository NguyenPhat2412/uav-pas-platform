import {afterEach, describe, expect, test, vi} from 'vitest';
import {fleetService} from '@/api/fleet.api';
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


describe('fleetService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('fetches fleetMap, uavs, stations, telemetry, healthAnalytics, and maintenance orders', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({content: []}), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await fleetService.fleetMap();
        await fleetService.uavs();
        await fleetService.stations();
        await fleetService.fleetTelemetry();
        await fleetService.healthAnalytics();
        await fleetService.orders(1, 'IN_PROGRESS');
        await fleetService.orders();

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/dashboard\/fleet-map$/);
        expect(fetchMock.mock.calls[1]?.[0]).toContain('/api/v1/uavs?size=50');
        expect(fetchMock.mock.calls[2]?.[0]).toContain('/api/v1/stations?size=50');
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/uavs\/telemetry\/latest$/);
        expect(fetchMock.mock.calls[4]?.[0]).toMatch(/\/api\/v1\/uavs\/health-analytics$/);
        expect(fetchMock.mock.calls[5]?.[0]).toContain('/api/v1/maintenance/orders?page=1&size=20&status=IN_PROGRESS');
        expect(fetchMock.mock.calls[6]?.[0]).toMatch(/\/api\/v1\/maintenance\/orders\?page=0&size=20$/);
    });

    test('starts and completes repair orders with trimmed closing note and expectedVersion', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({id: 5}), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await fleetService.startOrder(5, 2);
        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/maintenance\/orders\/5\/start$/);
        expect(JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))).toEqual({expectedVersion: 2});

        await fleetService.completeOrder(5, 3, '  Propeller balanced  ', true);
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/maintenance\/orders\/5\/complete$/);
        expect(JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body))).toEqual({
            expectedVersion: 3,
            inspectionNotes: 'Propeller balanced',
            inspectionPassed: true,
        });
    });

    test('propagates 409 conflict ApiError on stale order version', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'Stale version'}), {status: 409, headers: {'content-type': 'application/json'}})));
        await expect(fleetService.startOrder(5, 1)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 409,
        );
    });
});
