// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useCreateDeviceKey,
    useDeviceKeys,
    useDeviceKeyUavOptions,
    useRevokeDeviceKey,
} from '@/hooks/useDeviceKeys';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_PERMISSION_MANAGE', 'UAV_VIEW']),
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

describe('useDeviceKeys hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_PERMISSION_MANAGE', 'UAV_VIEW']);
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-dk';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('gates device key list on USER_PERMISSION_MANAGE and UAV options on UAV_VIEW, and revokes/creates keys', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('/uavs')) return json({content: [{id: 3, serialNumber: 'UAV-03'}]});
            if (path.endsWith('/revoke')) return json({id: 9, revoked: true});
            return json([{id: 9, name: 'Drone-Key-1', prefix: 'dk_live_'}]);
        }));

        authState.allowed = new Set();
        const blockedKeys = renderHook(() => useDeviceKeys(), {wrapper});
        const blockedUavs = renderHook(() => useDeviceKeyUavOptions(), {wrapper});
        expect(blockedKeys.result.current.query.fetchStatus).toBe('idle');
        expect(blockedUavs.result.current.fetchStatus).toBe('idle');
        blockedKeys.unmount();
        blockedUavs.unmount();

        authState.allowed = new Set(['USER_PERMISSION_MANAGE', 'UAV_VIEW']);
        const keys = renderHook(() => useDeviceKeys(), {wrapper});
        const uavs = renderHook(() => useDeviceKeyUavOptions(), {wrapper});
        await waitFor(() => {
            expect(keys.result.current.query.isSuccess).toBe(true);
            expect(uavs.result.current.isSuccess).toBe(true);
        });

        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const create = renderHook(() => useCreateDeviceKey(), {wrapper});
        const revoke = renderHook(() => useRevokeDeviceKey(), {wrapper});

        await act(async () => {
            await create.result.current.mutateAsync({name: 'Edge Key', uavId: 3} as never);
            await revoke.result.current.mutateAsync(9);
            await keys.result.current.refresh();
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['session', 1, 'device-keys']});
    });
});
