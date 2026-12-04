// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useMaintenanceLists, useMaintenanceOrder} from '@/hooks/useMaintenance';
import {useMaintenanceAction} from '@/hooks/useMaintenanceAction';

const authState = {
    user: {id: 3} as { id: number } | null,
    perms: new Set<string>(['UAV_MAINTENANCE_VIEW']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        can: (perm: string) => authState.perms.has(perm),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (key: string) => key}),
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

describe('hooks/useMaintenance & useMaintenanceAction', () => {
    beforeEach(() => {
        authState.user = {id: 3};
        authState.perms = new Set(['UAV_MAINTENANCE_VIEW']);
    });

    afterEach(() => {
        cleanup();
    });

    it('loads schedules, repair orders, and order detail when permitted and skips without permission', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/schedules')) return json({content: [{id: 1}], totalPages: 1});
            if (url.includes('/orders/99')) return json({id: 99, status: 'PENDING'});
            if (url.includes('/orders')) return json({content: [{id: 99}], totalPages: 2});
            return json({});
        });
        vi.stubGlobal('fetch', fetchMock);

        authState.perms = new Set();
        const {Wrapper: Denied} = createWrapper();
        renderHook(() => {
            useMaintenanceLists({uavId: '', dueStatus: '', status: '', schedulePage: 0, orderPage: 0, onPages: vi.fn()});
            useMaintenanceOrder(99);
        }, {wrapper: Denied});
        expect(fetchMock).not.toHaveBeenCalled();

        authState.perms = new Set(['UAV_MAINTENANCE_VIEW']);
        const onPages = vi.fn();
        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const {result} = renderHook(() => ({
            lists: useMaintenanceLists({uavId: '5', dueStatus: 'DUE', status: 'OPEN', schedulePage: 2, orderPage: 3, onPages}),
            order: useMaintenanceOrder(99),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.lists.schedules.data?.content).toHaveLength(1);
            expect(result.current.lists.orders.data?.content).toHaveLength(1);
            expect(result.current.order.data?.id).toBe(99);
        });

        let ok = false;
        await act(async () => {
            ok = await result.current.lists.refresh();
        });
        expect(ok).toBe(true);
        expect(onPages).toHaveBeenCalledTimes(1);
        const pageArgs = onPages.mock.calls[0][0];
        // schedule totalPages=1 -> page 2 clamps to 0; order totalPages=2 -> page 3 clamps to 1
        expect(pageArgs.schedulePage(2)).toBe(0);
        expect(pageArgs.orderPage(3)).toBe(1);
        expect(invalidateSpy).toHaveBeenCalled();
    });

    it('refresh resolves false when a list refetch fails', async () => {
        let failOrders = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/schedules')) return json({content: [], totalPages: 1});
            if (failOrders) return json({message: 'DB error'}, 500);
            return json({content: [], totalPages: 1});
        }));

        const onPages = vi.fn();
        const {Wrapper} = createWrapper();
        const {result} = renderHook(
            () => useMaintenanceLists({uavId: '', dueStatus: '', status: '', schedulePage: 0, orderPage: 0, onPages}),
            {wrapper: Wrapper},
        );
        await waitFor(() => expect(result.current.orders.isSuccess).toBe(true));

        failOrders = true;
        let ok = true;
        await act(async () => {
            ok = await result.current.refresh();
        });
        expect(ok).toBe(false);
        expect(onPages.mock.calls[0][0].orderPage).toBeUndefined();
    });

    it('useMaintenanceAction runs one write at a time, reports errors, blocks when stale, and recovers on retry', async () => {
        let refreshResult = true;
        let throwOnRefresh = false;
        const refresh = vi.fn(async () => {
            if (throwOnRefresh) throw new Error('network');
            return refreshResult;
        });

        const {result} = renderHook(() => useMaintenanceAction(refresh));
        const onSuccess = vi.fn();

        // 1. Successful write
        await act(async () => {
            await result.current.run(async () => undefined, 'opsAssets.maintenance.saved', onSuccess);
        });
        expect(result.current.success).toBe('opsAssets.maintenance.saved');
        expect(result.current.error).toBe('');
        expect(result.current.stale).toBe(false);
        expect(onSuccess).toHaveBeenCalledTimes(1);

        // 2. Failing write still reloads lists and sets error without calling onSuccess
        const failOnSuccess = vi.fn();
        await act(async () => {
            await result.current.run(async () => {
                throw new Error('Conflict');
            }, 'ignored', failOnSuccess);
        });
        expect(result.current.error).toBeTruthy();
        expect(result.current.success).toBe('');
        expect(failOnSuccess).not.toHaveBeenCalled();

        // 3. Reload returns false -> view becomes stale and blocks further runs
        refreshResult = false;
        const blockedRequest = vi.fn(async () => undefined);
        await act(async () => {
            await result.current.run(async () => undefined, 'saved');
        });
        expect(result.current.stale).toBe(true);
        expect(result.current.blocked).toBe(true);
        expect(result.current.error).toBe('opsAssets.maintenance.errors.staleReload');

        await act(async () => {
            await result.current.run(blockedRequest, 'shouldNotRun');
        });
        expect(blockedRequest).not.toHaveBeenCalled();

        // 4. Retry fails with throw -> shows staleRetry error
        throwOnRefresh = true;
        await act(async () => {
            await result.current.retry();
        });
        expect(result.current.stale).toBe(true);
        expect(result.current.error).toBe('opsAssets.maintenance.errors.staleRetry');

        // 5. Retry succeeds -> clears stale and error
        throwOnRefresh = false;
        refreshResult = true;
        await act(async () => {
            await result.current.retry();
        });
        expect(result.current.stale).toBe(false);
        expect(result.current.error).toBe('');
    });
});
