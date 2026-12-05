// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {queryKeys} from '@/lib/query';
import {useUav, useUavHealthAnalytics, useUavHistory, useUavMutations, useUavs} from '@/hooks/useUavs';

const authState = {
    user: {id: 4} as { id: number } | null,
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

describe('hooks/useUavs', () => {
    beforeEach(() => {
        authState.user = {id: 4};
        authState.permissionsReady = true;
        authState.perms = new Set(['UAV_VIEW']);
    });

    afterEach(cleanup);

    it('gates UAV list, detail, history, and health analytics on UAV_VIEW and id', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('health-analytics')) return json({healthy: 5});
            if (url.includes('/history')) return json({content: [{id: 9}]});
            if (url.endsWith('/uavs/10')) return json({id: 10, serialNumber: 'SN-10'});
            return json({content: [{id: 10}]});
        });
        vi.stubGlobal('fetch', fetchMock);

        authState.perms = new Set();
        const {Wrapper: Denied} = createWrapper();
        renderHook(() => {
            useUavs(0);
            useUav(10);
            useUavHistory(10, 0);
            useUavHealthAnalytics();
        }, {wrapper: Denied});
        expect(fetchMock).not.toHaveBeenCalled();

        authState.perms = new Set(['UAV_VIEW']);
        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            list: useUavs(0),
            detail: useUav(10),
            history: useUavHistory(10, 0),
            analytics: useUavHealthAnalytics(),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.list.data?.content).toHaveLength(1);
            expect(result.current.detail.data?.serialNumber).toBe('SN-10');
            expect(result.current.history.data?.content).toHaveLength(1);
            expect(result.current.analytics.data).toEqual({healthy: 5});
        });
    });

    it('invalidates uavs, dashboard, and audit on create/maintenance/recover/assign mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({id: 10})));

        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        const {result} = renderHook(() => useUavMutations(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.create.mutateAsync({serialNumber: 'SN-1'} as never);
            await result.current.maintenance.mutateAsync({id: 10, reason: 'Kiểm tra định kỳ', expectedStatus: 'AVAILABLE'});
            await result.current.recover.mutateAsync({id: 10, reason: 'Hoàn tất bảo trì', expectedStatus: 'MAINTENANCE'});
            await result.current.assign.mutateAsync({id: 10, stationId: 2});
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(4, 'uavs')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(4, 'dashboard')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(4, 'audit')});
    });
});
