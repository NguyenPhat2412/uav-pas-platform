// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {usePermissionChanges, useUserPermissionOverrides} from '@/hooks/useAccess';
import type {RoleTemplate, User} from '@/types/admin';

const authState = vi.hoisted(() => ({
    user: {id: 10, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_PERMISSION_MANAGE']),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (key: string) => key}),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useAccess hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 10, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_PERMISSION_MANAGE']);
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-access';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('gates useUserPermissionOverrides on permissionsReady && USER_PERMISSION_MANAGE and fetches when allowed', async () => {
        const fetchMock = vi.fn(async () => json([{permissionCode: 'USER_VIEW', allowed: true}]));
        vi.stubGlobal('fetch', fetchMock);

        authState.permissionsReady = false;
        const blocked = renderHook(() => useUserPermissionOverrides(77), {wrapper});
        expect(blocked.result.current.fetchStatus).toBe('idle');
        expect(fetchMock).not.toHaveBeenCalled();

        authState.permissionsReady = true;
        authState.allowed = new Set();
        const denied = renderHook(() => useUserPermissionOverrides(77), {wrapper});
        expect(denied.result.current.fetchStatus).toBe('idle');
        expect(fetchMock).not.toHaveBeenCalled();

        authState.allowed = new Set(['USER_PERMISSION_MANAGE']);
        const allowed = renderHook(() => useUserPermissionOverrides(77), {wrapper});
        await waitFor(() => expect(allowed.result.current.isSuccess).toBe(true));
        expect(allowed.result.current.data).toEqual([{permissionCode: 'USER_VIEW', allowed: true}]);
        expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/api/v1/permissions/users/77');
    });

    it('saves user permission overrides (set & clear) and preserves partial failures', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            const method = init.method ?? 'GET';
            calls.push({url, method, body: typeof init.body === 'string' ? init.body : undefined});
            if (url.includes('MISSION_DELETE')) return json({message: 'Forbidden override'}, 403);
            return json({ok: true});
        }));

        const target = {id: 55, username: 'ops', role: 'ROLE_OPERATOR'} as User;
        const {result} = renderHook(() => usePermissionChanges({target}), {wrapper});

        let outcome: {succeeded: string[]; failed: Array<{code: string; message: string}>} | undefined;
        await act(async () => {
            outcome = await result.current.save.mutateAsync([
                {code: 'USER_VIEW', value: true},
                {code: 'MISSION_VIEW', value: null},
                {code: 'MISSION_DELETE', value: false},
            ]);
        });

        expect(outcome?.succeeded).toEqual(['USER_VIEW', 'MISSION_VIEW']);
        expect(outcome?.failed).toHaveLength(1);
        expect(outcome?.failed[0]?.code).toBe('MISSION_DELETE');
        expect(calls.some(c => c.method === 'PUT' && c.url.includes('/permissions/users/55/USER_VIEW?granted=true'))).toBe(true);
        expect(calls.some(c => c.method === 'DELETE' && c.url.includes('/permissions/users/55/MISSION_VIEW'))).toBe(true);

        const spyInvalidate = vi.spyOn(qc, 'invalidateQueries');
        await act(async () => {
            await result.current.reload.mutateAsync();
        });
        expect(spyInvalidate).toHaveBeenCalled();
    });

    it('saves role template permissions and invalidates role template cache on reload', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), method: init.method ?? 'GET', body: typeof init.body === 'string' ? init.body : undefined});
            return json({ok: true});
        }));

        const template = {role: 'ROLE_OPERATOR', permissions: ['MISSION_VIEW']} as unknown as RoleTemplate;
        const {result} = renderHook(() => usePermissionChanges({template}), {wrapper});

        await act(async () => {
            const res = await result.current.save.mutateAsync([
                {code: 'MISSION_APPROVE', value: true},
                {code: 'MISSION_VIEW', value: false},
            ]);
            expect(res.failed).toHaveLength(0);
            expect(res.succeeded).toEqual(['MISSION_APPROVE', 'MISSION_VIEW']);
        });

        expect(calls[0]?.url).toContain('/ROLE_OPERATOR/permissions/MISSION_APPROVE');
        expect(calls[0]?.url).toContain('granted=true');
        expect(calls[0]?.method).toBe('PUT');
        expect(calls[1]?.url).toContain('granted=false');

        const spyInvalidate = vi.spyOn(qc, 'invalidateQueries');
        await act(async () => {
            await result.current.invalidate();
        });
        expect(spyInvalidate).toHaveBeenCalled();
    });
});
