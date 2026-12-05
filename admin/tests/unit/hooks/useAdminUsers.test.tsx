// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useAdminMutations,
    useAdminReferenceData,
    useAdminUser,
    useAdminUserCounts,
    useAdminUsers,
} from '@/hooks/useAdminUsers';

const authState = vi.hoisted(() => ({
    user: {id: 42, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_VIEW', 'USER_PERMISSION_MANAGE']),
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

describe('useAdminUsers full query & mutation suite', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 42, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_VIEW', 'USER_PERMISSION_MANAGE']);
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-users';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('fetches paginated users, per-status counts, single user detail (valid id only), and reference data', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = new URL(String(input));
            if (url.pathname.endsWith('/users/99')) return json({id: 99, username: 'pilot99', role: 'ROLE_PILOT'});
            if (url.pathname.endsWith('/users')) {
                const status = url.searchParams.get('status');
                const counts: Record<string, number> = {ACTIVE: 12, INACTIVE: 3, SUSPENDED: 1};
                return json({content: [], totalElements: status ? counts[status] : 16});
            }
            if (url.pathname.endsWith('/permissions')) return json([{code: 'USER_VIEW', module: 'USERS'}]);
            if (url.pathname.endsWith('/role-templates')) return json([{role: 'ROLE_ADMIN', permissions: ['USER_VIEW']}]);
            return json({});
        }));

        const list = renderHook(() => useAdminUsers(0, 'pilot', 'ROLE_PILOT', 'ACTIVE'), {wrapper});
        const counts = renderHook(() => useAdminUserCounts('pilot', 'ROLE_PILOT'), {wrapper});
        const invalidDetail = renderHook(() => useAdminUser(0), {wrapper});
        const validDetail = renderHook(() => useAdminUser(99), {wrapper});
        const refData = renderHook(() => useAdminReferenceData(), {wrapper});

        expect(invalidDetail.result.current.fetchStatus).toBe('idle');
        await waitFor(() => {
            expect(list.result.current.isSuccess).toBe(true);
            expect(validDetail.result.current.isSuccess).toBe(true);
            expect(refData.result.current.permissions.isSuccess).toBe(true);
            expect(refData.result.current.templates.isSuccess).toBe(true);
            expect(counts.result.current.ALL).toBe(16);
        });

        expect(counts.result.current).toEqual({ALL: 16, ACTIVE: 12, INACTIVE: 3, SUSPENDED: 1});
        expect(validDetail.result.current.data?.username).toBe('pilot99');
    });

    it('runs lock, unlock, role update, create, resetPassword, bulkLock, and exportCsv mutations and invalidates caches', async () => {
        const requests: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            requests.push({method: init.method ?? 'GET', path: url.pathname});
            if (url.pathname.endsWith('/export')) {
                return new Response('id,username\n1,alice', {status: 200, headers: {'content-type': 'text/csv'}});
            }
            return json({id: 5, username: 'alice', status: 'ACTIVE'});
        }));

        // Seed cache queries to verify targeted invalidation predicate runs
        qc.setQueryData(['session', 42, 'admin-users', 0, '', undefined, undefined], {content: []});
        qc.setQueryData(['session', 42, 'admin-user', 5], {id: 5});
        qc.setQueryData(['session', 42, 'admin-user-permissions', 5], []);
        qc.setQueryData(['session', 42, 'permissions'], ['USER_VIEW']);
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        const {result} = renderHook(() => useAdminMutations(), {wrapper});

        await act(async () => {
            await result.current.lock.mutateAsync(5);
            await result.current.unlock.mutateAsync(5);
            await result.current.role.mutateAsync({id: 5, nextRole: 'ROLE_OPERATOR'});
            await result.current.create.mutateAsync({
                username: 'newop',
                email: 'newop@example.com',
                password: 'Password1!',
                fullName: 'New Operator',
                role: 'ROLE_OPERATOR',
            });
            await result.current.resetPassword.mutateAsync({id: 5, password: 'NewPassword1!'});
            await result.current.bulkLock.mutateAsync({ids: [5, 6], locked: true});
            const csv = await result.current.exportCsv.mutateAsync({keyword: 'alice', role: 'ROLE_PILOT', status: 'ACTIVE'});
            expect(csv).toContain('id,username');
        });

        expect(requests.some(r => r.path.endsWith('/users/5/lock') && r.method === 'POST')).toBe(true);
        expect(requests.some(r => r.path.endsWith('/users/5/unlock') && r.method === 'POST')).toBe(true);
        expect(requests.some(r => r.path.endsWith('/users/5/role') && r.method === 'PUT')).toBe(true);
        expect(requests.some(r => r.path.endsWith('/users') && r.method === 'POST')).toBe(true);
        expect(requests.some(r => r.path.endsWith('/users/5/reset-password') && r.method === 'POST')).toBe(true);
        expect(requests.some(r => r.path.endsWith('/users/bulk-lock') && r.method === 'POST')).toBe(true);
        expect(requests.some(r => r.path.endsWith('/users/export') && r.method === 'GET')).toBe(true);
        expect(invalidateSpy).toHaveBeenCalled();
    });
});
