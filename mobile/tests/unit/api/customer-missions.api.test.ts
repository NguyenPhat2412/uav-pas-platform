import {afterEach, describe, expect, test, vi} from 'vitest';
import {customerMissionService} from '@/api/customer-missions.api';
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


const sampleMissionInput = {
    title: '  Survey field A  ',
    description: '  Crop health  ',
    missionType: 'AGRICULTURE',
    priority: 'NORMAL',
    locationName: '  Hoa Lac  ',
    startTime: '2026-12-10T08:00:00Z',
    endTime: '2026-12-10T10:00:00Z',
    lat: 21.01,
    lng: 105.52,
    altitude: 60,
    areaHectares: 4.5,
} as never;

describe('customerMissionService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('lists services and missions with filters, and fetches mission detail, replay, report, availability, timeline, media', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ok: true}), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await customerMissionService.services();
        await customerMissionService.missions(1, 'DRAFT', 'rice', undefined, {projectId: 9, statusGroup: 'PENDING'});
        await customerMissionService.missions();
        await customerMissionService.mission(10);
        await customerMissionService.telemetryReplay(10);
        await customerMissionService.inspectionReport(10);
        await customerMissionService.availability('2026-12-10T08:00:00Z', '2026-12-10T10:00:00Z');
        await customerMissionService.timeline(10);
        await customerMissionService.media(10);

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/uav-services$/);
        expect(fetchMock.mock.calls[1]?.[0]).toContain(
            '/api/v1/missions?size=20&page=1&status=DRAFT&search=rice&projectId=9&statusGroup=PENDING',
        );
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/missions\?size=20&page=0$/);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/missions\/10$/);
        expect(fetchMock.mock.calls[4]?.[0]).toMatch(/\/api\/v1\/missions\/10\/telemetry\/replay$/);
        expect(fetchMock.mock.calls[5]?.[0]).toMatch(/\/api\/v1\/missions\/10\/inspection-report$/);
        expect(fetchMock.mock.calls[6]?.[0]).toContain('/api/v1/missions/availability?startTime=2026-12-10T08%3A00%3A00Z&endTime=2026-12-10T10%3A00%3A00Z');
        expect(fetchMock.mock.calls[7]?.[0]).toMatch(/\/api\/v1\/missions\/10\/timeline$/);
        expect(fetchMock.mock.calls[8]?.[0]).toMatch(/\/api\/v1\/missions\/10\/media$/);
    });

    test('creates, updates with expectedVersion, submits, cancels, clones, upserts permit, manages flight sites and reviews', async () => {
        const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
            new Response(init?.method === 'DELETE' ? null : JSON.stringify({id: 10}), {
                status: init?.method === 'DELETE' ? 204 : 200,
                headers: {'content-type': 'application/json'},
            }),
        );
        vi.stubGlobal('fetch', fetchMock);

        await customerMissionService.create(sampleMissionInput);
        expect((fetchMock.mock.calls[0]?.[1] as RequestInit).method).toBe('POST');
        expect(JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))).toMatchObject({title: 'Survey field A'});

        await customerMissionService.update(10, sampleMissionInput, 3);
        expect((fetchMock.mock.calls[1]?.[1] as RequestInit).method).toBe('PATCH');
        expect(JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body))).toMatchObject({expectedVersion: 3});

        await customerMissionService.submit(10);
        await customerMissionService.cancel(10);
        await customerMissionService.clone(10);
        await customerMissionService.upsertPermit(10, {permitNumber: 'PM-01'} as never);
        await customerMissionService.flightSites();
        await customerMissionService.createFlightSite({name: 'Site 1'} as never);
        await customerMissionService.deleteFlightSite(5);
        await customerMissionService.getReview(10);
        await customerMissionService.upsertReview(10, {rating: 5, comment: 'Great'} as never);

        const paths = fetchMock.mock.calls.slice(2).map(c => new URL(String(c[0])).pathname);
        expect(paths).toEqual([
            '/api/v1/missions/10/submit',
            '/api/v1/missions/10/cancel',
            '/api/v1/missions/10/clone',
            '/api/v1/missions/10/permit',
            '/api/v1/flight-sites',
            '/api/v1/flight-sites',
            '/api/v1/flight-sites/5',
            '/api/v1/missions/10/review',
            '/api/v1/missions/10/review',
        ]);
    });

    test('propagates 409 optimistic lock ApiError on stale mission update', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'Version conflict'}), {status: 409, headers: {'content-type': 'application/json'}})));
        await expect(customerMissionService.update(10, sampleMissionInput, 1)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 409,
        );
    });
});
