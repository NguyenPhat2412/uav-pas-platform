// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useAirspaceCheck,
    useAirspaceZones,
    useCreateAirspaceZone,
    useDeleteAirspaceZone,
    useUpdateAirspaceZone,
} from '@/hooks/useAirspace';
import {airspaceKeys} from '@/hooks/airspace-query-keys';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_MANAGE']),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useAirspace hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_MANAGE']);
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-airspace';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('gates activeOnly=false on USER_MANAGE while allowing activeOnly=true for authenticated users', async () => {
        const fetchMock = vi.fn(async () => json([{id: 1, name: 'No-Fly Airport'}]));
        vi.stubGlobal('fetch', fetchMock);

        authState.allowed = new Set();
        const adminListBlocked = renderHook(() => useAirspaceZones(false), {wrapper});
        expect(adminListBlocked.result.current.fetchStatus).toBe('idle');
        adminListBlocked.unmount();

        const activeList = renderHook(() => useAirspaceZones(true), {wrapper});
        await waitFor(() => expect(activeList.result.current.isSuccess).toBe(true));
        expect(activeList.result.current.data).toHaveLength(1);

        authState.allowed = new Set(['USER_MANAGE']);
        const adminList = renderHook(() => useAirspaceZones(false), {wrapper});
        await waitFor(() => expect(adminList.result.current.isSuccess).toBe(true));
    });

    it('runs airspace check only when input is non-null and invalidates airspace queries on create/update/delete', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({id: 10, clear: true, conflicts: []})));

        const idleCheck = renderHook(() => useAirspaceCheck(null), {wrapper});
        expect(idleCheck.result.current.fetchStatus).toBe('idle');

        const activeCheck = renderHook(() => useAirspaceCheck({latitude: 10.77, longitude: 106.7, radiusMeters: 500, maxAltitudeMeters: 120}), {wrapper});
        await waitFor(() => expect(activeCheck.result.current.isSuccess).toBe(true));

        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const create = renderHook(() => useCreateAirspaceZone(), {wrapper});
        const update = renderHook(() => useUpdateAirspaceZone(), {wrapper});
        const remove = renderHook(() => useDeleteAirspaceZone(), {wrapper});

        await act(async () => {
            await create.result.current.mutateAsync({name: 'Zone A'} as never);
            await update.result.current.mutateAsync({id: 10, input: {name: 'Zone A2'} as never});
            await remove.result.current.mutateAsync(10);
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: airspaceKeys.all(1)});
        expect(invalidateSpy).toHaveBeenCalledTimes(3);
    });
});
