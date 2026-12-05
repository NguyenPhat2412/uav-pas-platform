// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {airspaceKeys} from '@/hooks/airspace-query-keys';
import {
    useAirspaceCheck,
    useAirspaceZones,
    useCreateAirspaceZone,
    useDeleteAirspaceZone,
    useUpdateAirspaceZone,
} from '@/hooks/useAirspace';

const authState = {
    user: {id: 14} as { id: number } | null,
    permissionsReady: true,
    perms: new Set<string>(['USER_MANAGE']),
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

describe('hooks/useAirspace', () => {
    beforeEach(() => {
        authState.user = {id: 14};
        authState.permissionsReady = true;
        authState.perms = new Set(['USER_MANAGE']);
    });

    afterEach(cleanup);

    it('allows activeOnly zones for any authenticated user, but requires USER_MANAGE for all zones', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/check')) return json({blocked: false, conflicts: []});
            return json([{id: 1, name: 'Sân bay Đà Nẵng'}]);
        });
        vi.stubGlobal('fetch', fetchMock);

        authState.perms = new Set();
        const {Wrapper: RegularWrapper} = createWrapper();
        const {result: regular} = renderHook(() => ({
            active: useAirspaceZones(true),
            all: useAirspaceZones(false),
            checkNull: useAirspaceCheck(null),
            check: useAirspaceCheck({latitude: 16.05, longitude: 108.2, altitudeMeters: 80}),
        }), {wrapper: RegularWrapper});

        await waitFor(() => {
            expect(regular.current.active.data).toHaveLength(1);
            expect(regular.current.check.data?.blocked).toBe(false);
        });
        expect(regular.current.all.fetchStatus).toBe('idle');
        expect(regular.current.checkNull.fetchStatus).toBe('idle');

        authState.perms = new Set(['USER_MANAGE']);
        const {Wrapper: AdminWrapper} = createWrapper();
        const {result: admin} = renderHook(() => useAirspaceZones(false), {wrapper: AdminWrapper});
        await waitFor(() => expect(admin.current.data).toHaveLength(1));
    });

    it('invalidates all airspace queries after create, update, and delete zone mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init: RequestInit = {}) => {
            if (init.method === 'DELETE') return new Response(null, {status: 204});
            return json({id: 3, name: 'NFZ-1'});
        }));

        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const {result} = renderHook(() => ({
            create: useCreateAirspaceZone(),
            update: useUpdateAirspaceZone(),
            remove: useDeleteAirspaceZone(),
        }), {wrapper: Wrapper});

        await act(async () => {
            await result.current.create.mutateAsync({name: 'NFZ-1'} as never);
            await result.current.update.mutateAsync({id: 3, input: {name: 'NFZ-2'} as never});
            await result.current.remove.mutateAsync(3);
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: airspaceKeys.all(14)});
        expect(invalidateSpy).toHaveBeenCalledTimes(3);
    });
});
