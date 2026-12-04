// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {queryKeys} from '@/lib/query';
import {useSimulationMutations, useSimulationRuns, useSimulations} from '@/hooks/useSimulation';

const authState = {
    user: {id: 5} as { id: number } | null,
    permissionsReady: true,
    perms: new Set<string>(['UAV_VIEW']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (perm: string) => authState.perms.has(perm),
    }),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function createWrapper(client?: QueryClient) {
    const qc = client ?? new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    function Wrapper({children}: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return {qc, Wrapper};
}

describe('hooks/useSimulation & useOperationMutation', () => {
    beforeEach(() => {
        authState.user = {id: 5};
        authState.permissionsReady = true;
        authState.perms = new Set(['UAV_VIEW']);
    });

    afterEach(cleanup);

    it('gates simulation list and run history on permissionsReady and UAV_VIEW', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/runs')) return json([{id: 100, status: 'COMPLETED'}]);
            return json([{uavId: 1, running: true}]);
        });
        vi.stubGlobal('fetch', fetchMock);

        authState.perms = new Set();
        const {Wrapper: Denied} = createWrapper();
        renderHook(() => {
            useSimulations();
            useSimulationRuns({missionId: 9});
        }, {wrapper: Denied});
        expect(fetchMock).not.toHaveBeenCalled();

        authState.perms = new Set(['UAV_VIEW']);
        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            sims: useSimulations(),
            runs: useSimulationRuns({missionId: 9}),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.sims.data).toEqual([{uavId: 1, running: true}]);
            expect(result.current.runs.data).toEqual([{id: 100, status: 'COMPLETED'}]);
        });
    });

    it('invalidates simulation, simulation-runs, and audit features via useOperationMutation', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({ok: true})));

        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        const {result} = renderHook(() => useSimulationMutations(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.start.mutateAsync({uavId: 1, homeLatitude: 16, homeLongitude: 108} as never);
            await result.current.rehearseMission.mutateAsync({missionId: 9} as never);
            await result.current.command.mutateAsync({uavId: 1, command: 'RTL'} as never);
            await result.current.stop.mutateAsync(1);
            await result.current.surveyPlan.mutateAsync({polygon: []} as never);
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(5, 'simulation')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(5, 'simulation-runs')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(5, 'audit')});
    });
});
