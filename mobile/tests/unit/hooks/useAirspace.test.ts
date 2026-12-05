import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {airspaceService} from '@/api/airspace.api';
import {useAirspaceZones, useMissionAirspaceCheck} from '@/hooks/useAirspace';
import {useAuth} from '@/providers/AuthContext';
import type {AirspaceCheckResult, AirspaceZone} from '@/shared/types/airspace.types';
import {cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/airspace.api', () => ({
    airspaceService: {
        zones: vi.fn(),
        check: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useAirspace hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 11},
            status: 'signed-in',
            permissionsReady: true,
            can: (perm: string) => perm === 'USER_MANAGE',
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useAirspaceZones fetches active zones for any signed-in user and gates inactive zones on USER_MANAGE', async () => {
        const zones = [{id: 1, name: 'Tan Son Nhat NFZ'}] as unknown as AirspaceZone[];
        vi.mocked(airspaceService.zones).mockResolvedValue(zones);

        const activeHook = await renderHook(() => useAirspaceZones(true));
        await waitFor(() => {
            expect(activeHook.result.current.data).toEqual(zones);
        });
        expect(airspaceService.zones).toHaveBeenCalledWith(true, expect.any(AbortSignal));

        vi.mocked(useAuth).mockReturnValue({
            user: {id: 11},
            status: 'signed-in',
            permissionsReady: true,
            can: () => false,
        } as unknown as ReturnType<typeof useAuth>);
        const forbiddenHook = await renderHook(() => useAirspaceZones(false));
        expect(forbiddenHook.result.current.fetchStatus).toBe('idle');

        vi.mocked(useAuth).mockReturnValue({
            user: {id: 11},
            status: 'signed-in',
            permissionsReady: true,
            can: (perm: string) => perm === 'USER_MANAGE',
        } as unknown as ReturnType<typeof useAuth>);
        const adminHook = await renderHook(() => useAirspaceZones(false));
        await waitFor(() => {
            expect(adminHook.result.current.isSuccess).toBe(true);
        });
        expect(airspaceService.zones).toHaveBeenCalledWith(false, expect.any(AbortSignal));
    });

    test('useMissionAirspaceCheck derives check input from mission coordinates and skips null missions', async () => {
        const checkResult = {blocked: false, conflicts: []} as unknown as AirspaceCheckResult;
        vi.mocked(airspaceService.check).mockResolvedValue(checkResult);

        const emptyHook = await renderHook(() => useMissionAirspaceCheck(null));
        expect(emptyHook.result.current.fetchStatus).toBe('idle');
        expect(airspaceService.check).not.toHaveBeenCalled();

        const mission = {
            latitude: 10.77,
            longitude: 106.7,
            startTime: '2026-12-05T08:00:00Z',
            expectedEndTime: '2026-12-05T09:00:00Z',
            flightPlan: null,
        };
        const checkHook = await renderHook(() => useMissionAirspaceCheck(mission));
        await waitFor(() => {
            expect(checkHook.result.current.data).toEqual(checkResult);
        });
        expect(airspaceService.check).toHaveBeenCalledTimes(1);
    });
});
