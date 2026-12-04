import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {fleetService} from '@/api/fleet.api';
import {
    useFleetOverview,
    useMaintenanceOrderActions,
    useMaintenanceOrders,
    useUavHealthAnalytics,
} from '@/hooks/useFleetAndMaintenance';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/fleet.api', () => ({
    fleetService: {
        fleetMap: vi.fn(),
        uavs: vi.fn(),
        stations: vi.fn(),
        fleetTelemetry: vi.fn(),
        healthAnalytics: vi.fn(),
        orders: vi.fn(),
        startOrder: vi.fn(),
        completeOrder: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useFleetAndMaintenance hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useFleetOverview uses fleetMap when MISSION_VIEW_ALL is granted and indexes telemetryByUavId', async () => {
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 8},
            permissionsReady: true,
            can: (p: string) => p === 'MISSION_VIEW_ALL' || p === 'UAV_VIEW',
        } as unknown as ReturnType<typeof useAuth>);
        vi.mocked(fleetService.fleetMap).mockResolvedValue({uavs: [{id: 1}], stations: [], generatedAt: 'now'} as never);
        vi.mocked(fleetService.fleetTelemetry).mockResolvedValue([{uavId: 1, batteryPct: 91}] as never);

        const {result} = await renderHook(() => useFleetOverview());
        await waitFor(() => {
            expect(result.current.overview.data?.uavs).toHaveLength(1);
            expect(result.current.telemetryByUavId.get(1)).toMatchObject({batteryPct: 91});
        });
        expect(fleetService.fleetMap).toHaveBeenCalledTimes(1);
        expect(fleetService.uavs).not.toHaveBeenCalled();
    });

    test('useFleetOverview synthesizes FleetMap from uavs + stations when MISSION_VIEW_ALL is absent', async () => {
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 8},
            permissionsReady: true,
            can: (p: string) => p === 'UAV_VIEW' || p === 'STATION_VIEW',
        } as unknown as ReturnType<typeof useAuth>);
        vi.mocked(fleetService.uavs).mockResolvedValue({
            content: [
                {id: 11, model: 'T50', serialNumber: 'SN-11', status: 'AVAILABLE', stationId: 3, stationName: 'Hub A'},
                {id: 12, model: 'M30', serialNumber: 'SN-12', status: 'MAINTENANCE', stationId: null},
            ],
        } as never);
        vi.mocked(fleetService.stations).mockResolvedValue({
            content: [{id: 3, code: 'HUB-A', name: 'Hub A', latitude: 10.7, longitude: 106.7, status: 'ACTIVE'}],
        } as never);
        vi.mocked(fleetService.fleetTelemetry).mockResolvedValue([] as never);

        const {result} = await renderHook(() => useFleetOverview());
        await waitFor(() => {
            expect(result.current.overview.isSuccess).toBe(true);
        });

        expect(result.current.overview.data?.stations[0]).toMatchObject({id: 3, uavCount: 1});
        expect(result.current.overview.data?.uavs[0]).toMatchObject({id: 11, positionSource: 'STATION'});
        expect(result.current.overview.data?.uavs[1]).toMatchObject({id: 12, positionSource: 'NONE'});
    });

    test('useUavHealthAnalytics, useMaintenanceOrders, and useMaintenanceOrderActions run queries/mutations and invalidate caches', async () => {
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 8},
            permissionsReady: true,
            can: (p: string) => p === 'UAV_VIEW' || p === 'UAV_MAINTENANCE_VIEW',
        } as unknown as ReturnType<typeof useAuth>);
        vi.mocked(fleetService.healthAnalytics).mockResolvedValue([{uavId: 11, healthScore: 95}] as never);
        vi.mocked(fleetService.orders).mockResolvedValue({content: [{id: 70}]} as never);
        vi.mocked(fleetService.startOrder).mockResolvedValue({id: 70, status: 'IN_PROGRESS'} as never);
        vi.mocked(fleetService.completeOrder).mockResolvedValue({id: 70, status: 'COMPLETED'} as never);

        const health = await renderHook(() => useUavHealthAnalytics());
        await waitFor(() => expect(health.result.current.isSuccess).toBe(true));

        const orders = await renderHook(() => useMaintenanceOrders('OPEN'));
        await waitFor(() => expect(orders.result.current.isSuccess).toBe(true));
        expect(fleetService.orders).toHaveBeenCalledWith(0, 'OPEN', expect.any(AbortSignal));

        const actions = await renderHook(() => useMaintenanceOrderActions());
        const invalidateSpy = vi.spyOn(actions.queryClient, 'invalidateQueries');
        await act(async () => {
            await actions.result.current.startOrder.mutateAsync({orderId: 70, expectedVersion: 1});
            await actions.result.current.completeOrder.mutateAsync({
                orderId: 70,
                expectedVersion: 2,
                inspectionNotes: 'Propellers replaced',
                inspectionPassed: true,
            });
        });

        expect(fleetService.startOrder).toHaveBeenCalledWith(70, 1);
        expect(fleetService.completeOrder).toHaveBeenCalledWith(70, 2, 'Propellers replaced', true);
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(8, 'maintenance')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(8, 'fleet')});
    });
});
