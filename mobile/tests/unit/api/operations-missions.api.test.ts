import {afterEach, describe, expect, test, vi} from 'vitest';
import {operationsMissionService} from '@/api/operations-missions.api';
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

describe('operationsMissionService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('lists missions with filters and fetches detail, timeline, media, operators, telemetry, preflight, dispatch, logbook, review, replay, report', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({ok: true}));
        vi.stubGlobal('fetch', fetchMock);

        await operationsMissionService.list({status: 'PENDING_CONFIRMATION', missionType: 'AREA_INSPECTION', search: '  zone  ', page: 2, size: 15});
        await operationsMissionService.list();
        await operationsMissionService.detail(21);
        await operationsMissionService.timeline(21);
        await operationsMissionService.media(21);
        await operationsMissionService.operators();
        await operationsMissionService.latestTelemetry(21);
        await operationsMissionService.getPreflight(21);
        await operationsMissionService.upsertPreflight(21, {batteryChecked: true} as never);
        await operationsMissionService.dispatchCandidates(21);
        await operationsMissionService.autoAssign(21);
        await operationsMissionService.operatorLogbook();
        await operationsMissionService.getReview(21);
        await operationsMissionService.telemetryReplay(21);
        await operationsMissionService.inspectionReport(21);

        expect(fetchMock.mock.calls[0]?.[0]).toContain(
            '/api/v1/missions?page=2&size=15&status=PENDING_CONFIRMATION&missionType=AREA_INSPECTION&search=zone',
        );
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/missions\?page=0&size=50$/);
        expect(fetchMock.mock.calls[5]?.[0]).toContain('/api/v1/users?role=ROLE_OPERATOR&page=0&size=100');
        expect(fetchMock.mock.calls[8]?.[0]).toMatch(/\/api\/v1\/missions\/21\/preflight$/);
        expect((fetchMock.mock.calls[8]?.[1] as RequestInit).method).toBe('PUT');
        expect(fetchMock.mock.calls[10]?.[0]).toMatch(/\/api\/v1\/missions\/21\/auto-assign$/);
        expect(fetchMock.mock.calls[11]?.[0]).toMatch(/\/api\/v1\/missions\/operator-logbook$/);
    });

    test('executes mission workflow transitions, resource assignments, permits, and forceFail note trimming', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({id: 30}));
        vi.stubGlobal('fetch', fetchMock);

        await operationsMissionService.accept(30, 4);
        await operationsMissionService.confirm(30);
        await operationsMissionService.reject(30, '  Bad weather  ');
        await operationsMissionService.ready(30);
        await operationsMissionService.start(30);
        await operationsMissionService.complete(30, '  Mission OK  ', '  Good  ');
        await operationsMissionService.fail(30, '  Wind gust  ', '  Aborted safely  ');
        await operationsMissionService.forceFail(30, '  Emergency  ', '  Landed  ');
        await operationsMissionService.forceFail(30, '  Emergency only  ', '   ');
        await operationsMissionService.reportConflict(30, '  Airspace overlap  ');
        await operationsMissionService.upsertPermit(30, {permitNumber: 'P-1'} as never);
        await operationsMissionService.verifyPermit(30, {approved: true} as never);
        await operationsMissionService.assignStation(30, 101);
        await operationsMissionService.assignUav(30, 202);
        await operationsMissionService.assignOperator(30, 303);

        expect(JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))).toEqual({expectedVersion: 4});
        expect(fetchMock.mock.calls[2]?.[0]).toContain('/api/v1/missions/30/reject?reason=Bad+weather');
        expect(JSON.parse(String((fetchMock.mock.calls[5]?.[1] as RequestInit).body))).toEqual({
            completionNote: 'Mission OK',
            equipmentCondition: 'Good',
        });
        expect(JSON.parse(String((fetchMock.mock.calls[6]?.[1] as RequestInit).body))).toEqual({
            failureReason: 'Wind gust',
            notes: 'Aborted safely',
        });
        expect(JSON.parse(String((fetchMock.mock.calls[7]?.[1] as RequestInit).body))).toEqual({
            reason: 'Emergency',
            notes: 'Landed',
        });
        expect(JSON.parse(String((fetchMock.mock.calls[8]?.[1] as RequestInit).body))).toEqual({
            reason: 'Emergency only',
        });
        expect(fetchMock.mock.calls[9]?.[0]).toContain('/api/v1/missions/30/report-conflict?note=Airspace+overlap');
        expect(JSON.parse(String((fetchMock.mock.calls[12]?.[1] as RequestInit).body))).toEqual({resourceId: 101, quantity: 1});
        expect(JSON.parse(String((fetchMock.mock.calls[13]?.[1] as RequestInit).body))).toEqual({resourceId: 202, quantity: 1});
        expect(JSON.parse(String((fetchMock.mock.calls[14]?.[1] as RequestInit).body))).toEqual({resourceId: 303, quantity: 1});
    });

    test('surfaces 409 ApiError when accepting an already claimed mission', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Already accepted'}, 409)));
        await expect(operationsMissionService.accept(30, 1)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 409,
        );
    });
});
