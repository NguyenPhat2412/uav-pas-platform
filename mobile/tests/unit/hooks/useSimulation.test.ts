import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {simulationService} from '@/api/simulation.api';
import {useSimulationActions, useSimulationRuns, useSimulations} from '@/hooks/useSimulation';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/simulation.api', () => ({
    MOBILE_SIMULATION_POLL_MS: 5_000,
    simulationService: {
        list: vi.fn(),
        runs: vi.fn(),
        start: vi.fn(),
        rehearseMission: vi.fn(),
        command: vi.fn(),
        stop: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useSimulation hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 4},
            permissionsReady: true,
            can: (perm: string) => perm === 'UAV_VIEW',
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useSimulations and useSimulationRuns gate on UAV_VIEW and fetch data', async () => {
        vi.mocked(simulationService.list).mockResolvedValue([{uavId: 10}] as never);
        vi.mocked(simulationService.runs).mockResolvedValue([{id: 90}] as never);

        const sessions = await renderHook(() => useSimulations(true));
        await waitFor(() => {
            expect(sessions.result.current.data).toEqual([{uavId: 10}]);
        });

        const runs = await renderHook(() => useSimulationRuns({uavId: 10, missionId: 5}, true));
        await waitFor(() => {
            expect(runs.result.current.data).toEqual([{id: 90}]);
        });
        expect(simulationService.runs).toHaveBeenCalledWith({uavId: 10, missionId: 5}, expect.any(AbortSignal));

        const disabled = await renderHook(() => useSimulations(false));
        expect(disabled.result.current.fetchStatus).toBe('idle');
    });

    test('useSimulationActions executes start, rehearseMission, command, and stop and invalidates simulation & fleet', async () => {
        vi.mocked(simulationService.start).mockResolvedValue({uavId: 10} as never);
        vi.mocked(simulationService.rehearseMission).mockResolvedValue({id: 11} as never);
        vi.mocked(simulationService.command).mockResolvedValue({uavId: 10} as never);
        vi.mocked(simulationService.stop).mockResolvedValue(undefined as never);

        const {result, queryClient} = await renderHook(() => useSimulationActions());
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            await result.current.start.mutateAsync({uavId: 10} as never);
            await result.current.rehearseMission.mutateAsync({missionId: 5} as never);
            await result.current.command.mutateAsync({uavId: 10, command: 'RTH' as never});
            await result.current.stop.mutateAsync(10);
        });

        expect(simulationService.start).toHaveBeenCalledTimes(1);
        expect(simulationService.rehearseMission).toHaveBeenCalledTimes(1);
        expect(simulationService.command).toHaveBeenCalledWith({uavId: 10, command: 'RTH'});
        expect(simulationService.stop).toHaveBeenCalledWith(10);
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(4, 'simulation')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(4, 'fleet')});
    });
});
