// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {queryKeys} from '@/lib/query';
import {useStation, useStationMutations, useStations} from '@/hooks/useStations';

const authState = {
    user: {id: 6} as { id: number } | null,
    perms: new Set<string>(['STATION_VIEW']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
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

describe('hooks/useStations', () => {
    beforeEach(() => {
        authState.user = {id: 6};
        authState.perms = new Set(['STATION_VIEW']);
    });

    afterEach(cleanup);

    it('gates station queries on STATION_VIEW and fetches list and detail', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/stations/2')) return json({id: 2, name: 'Trạm Đà Nẵng'});
            return json({content: [{id: 2, name: 'Trạm Đà Nẵng'}]});
        });
        vi.stubGlobal('fetch', fetchMock);

        authState.perms = new Set();
        const {Wrapper: Denied} = createWrapper();
        renderHook(() => {
            useStations(0, 10);
            useStation(2);
        }, {wrapper: Denied});
        expect(fetchMock).not.toHaveBeenCalled();

        authState.perms = new Set(['STATION_VIEW']);
        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            list: useStations(0, 10),
            detail: useStation(2),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.list.data?.content).toHaveLength(1);
            expect(result.current.detail.data?.name).toBe('Trạm Đà Nẵng');
        });
    });

    it('runs create, update, setStatus, and remove mutations and invalidates stations/dashboard/audit', async () => {
        vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init: RequestInit = {}) => {
            if (init.method === 'DELETE') return new Response(null, {status: 204});
            return json({id: 2});
        }));

        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        const {result} = renderHook(() => useStationMutations(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.create.mutateAsync({name: 'S1'} as never);
            await result.current.update.mutateAsync({id: 2, data: {name: 'S2'} as never});
            await result.current.setStatus.mutateAsync({id: 2, status: 'ACTIVE'});
            await result.current.remove.mutateAsync(2);
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(6, 'stations')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(6, 'dashboard')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(6, 'audit')});
    });
});
