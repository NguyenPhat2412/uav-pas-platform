import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {operationsMissionService} from '@/api/operations-missions.api';
import {sarService} from '@/api/sar.api';
import {useSarCockpit, useSarMissions} from '@/hooks/useSarCockpit';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/sar.api', () => ({
    sarService: {
        missions: vi.fn(),
        detections: vi.fn(),
        tasks: vi.fn(),
        verifyDetection: vi.fn(),
        dispatchRescue: vi.fn(),
        returnToHome: vi.fn(),
    },
}));

vi.mock('@/api/operations-missions.api', () => ({
    operationsMissionService: {
        latestTelemetry: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useSarCockpit & useSarMissions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 6},
            permissionsReady: true,
            can: (perm: string) => perm === 'MISSION_VIEW',
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useSarMissions fetches SAR missions with includeClosed flag', async () => {
        vi.mocked(sarService.missions).mockResolvedValue([{missionId: 10, sarStatus: 'SEARCHING'}] as never);

        const {result} = await renderHook(() => useSarMissions(true));
        await waitFor(() => {
            expect(result.current.data).toEqual([{missionId: 10, sarStatus: 'SEARCHING'}]);
        });
        expect(sarService.missions).toHaveBeenCalledWith(true, expect.any(AbortSignal));
    });

    test('useSarCockpit loads mission, detections, tasks, telemetry and dispatches verify/rescue/RTH mutations', async () => {
        vi.mocked(sarService.missions).mockResolvedValue([{missionId: 10, sarStatus: 'SEARCHING'}] as never);
        vi.mocked(sarService.detections).mockResolvedValue([{id: 500, verified: false}] as never);
        vi.mocked(sarService.tasks).mockResolvedValue([{id: 600, type: 'SEARCH'}] as never);
        vi.mocked(operationsMissionService.latestTelemetry).mockResolvedValue({batteryPct: 82} as never);
        vi.mocked(sarService.verifyDetection).mockResolvedValue({id: 500, verified: true} as never);
        vi.mocked(sarService.dispatchRescue).mockResolvedValue({ok: true} as never);
        vi.mocked(sarService.returnToHome).mockResolvedValue({ok: true} as never);

        const invalid = await renderHook(() => useSarCockpit(0));
        expect(invalid.result.current.mission).toBeNull();
        expect(sarService.missions).not.toHaveBeenCalled();

        const {result, queryClient} = await renderHook(() => useSarCockpit(10));
        await waitFor(() => {
            expect(result.current.mission).toEqual({missionId: 10, sarStatus: 'SEARCHING'});
            expect(result.current.detections.data).toEqual([{id: 500, verified: false}]);
            expect(result.current.tasks.data).toEqual([{id: 600, type: 'SEARCH'}]);
            expect(result.current.telemetry.data).toEqual({batteryPct: 82});
        });

        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
        await act(async () => {
            await result.current.verifyDetection.mutateAsync({detectionId: 500, verified: true});
            await result.current.dispatchRescue.mutateAsync({lat: 10.7, lng: 106.7});
            await result.current.returnToHome.mutateAsync();
        });

        expect(sarService.verifyDetection).toHaveBeenCalledWith(500, true);
        expect(sarService.dispatchRescue).toHaveBeenCalledWith(10, {lat: 10.7, lng: 106.7});
        expect(sarService.returnToHome).toHaveBeenCalledWith(10);
        const sarKey = queryKeys.feature(6, 'sar');
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: [...sarKey, 'missions']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: [...sarKey, 'mission', 10]});
    });
});
