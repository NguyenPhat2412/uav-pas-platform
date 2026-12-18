// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useAdminCustomerProjects,
    useAdminDispatchQueue,
    useAdminListings,
    useAdminMarketplaceOrderDetail,
    useAdminMarketplaceOrders,
    useAdminMarketplaceRealtime,
    useAdminMarketplaceStats,
    useAdminPayouts,
    useAdminProjectSubscriptions,
    useAdminProviders,
    useAutoDispatchOrder,
    useCancelAdminProjectSubscription,
    useCancelMarketplaceOrder,
    useManualDispatchOrder,
    useModerateListing,
    useModerateProvider,
    useModerateProviderDocument,
    useOpenProviderDocument,
    useProcessPayout,
} from '@/hooks/useAdminMarketplace';
import type {AdminProviderDocument} from '@/types/marketplace.types';

const authMock = vi.hoisted(() => ({
    user: null as {id?: number} | null,
    permissionsReady: true,
    perms: new Set<string>(['MARKETPLACE_MODERATE', 'MISSION_VIEW', 'PAYOUT_MANAGE', 'USER_MANAGE']),
}));

const apiMock = vi.hoisted(() => ({
    listProviders: vi.fn(async () => ({content: [], totalElements: 0})),
    moderateProvider: vi.fn(async () => ({})),
    moderateProviderDocument: vi.fn(async () => ({})),
    listListings: vi.fn(async () => ({content: [], totalElements: 0})),
    moderateListing: vi.fn(async () => ({})),
    listDispatchQueue: vi.fn(async () => ({content: [], totalElements: 0})),
    dispatchManual: vi.fn(async () => ({})),
    dispatchAuto: vi.fn(async () => ({})),
    getStats: vi.fn(async () => ({})),
    listOrders: vi.fn(async () => ({content: [], totalElements: 0})),
    getOrderDetail: vi.fn(async () => ({id: 1})),
    cancelOrder: vi.fn(async () => ({})),
    listPayouts: vi.fn(async () => ({content: [], totalElements: 0})),
    processPayout: vi.fn(async () => ({})),
    mediaDownloadUrl: vi.fn(async () => ({url: 'https://cdn.example/file.pdf'})),
    listCustomerProjects: vi.fn(async () => ({content: [], totalElements: 0})),
    listProjectSubscriptions: vi.fn(async () => ({content: [], totalElements: 0})),
    cancelProjectSubscription: vi.fn(async () => ({})),
}));

const realtimeListeners = vi.hoisted(() => ({
    statusCb: null as ((connected: boolean) => void) | null,
    frameCb: null as ((frame: {type: string; missionId?: number}) => void) | null,
}));

const toastMock = vi.hoisted(() => ({error: vi.fn(), success: vi.fn()}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authMock.user,
        permissionsReady: authMock.permissionsReady,
        can: (p: string) => authMock.perms.has(p),
    }),
}));

vi.mock('@/api/marketplace.api', () => ({adminMarketplaceApi: apiMock}));

vi.mock('@/lib/realtime-ws', () => ({
    adminRealtimeClient: {
        isConnected: () => false,
        subscribeStatus: (cb: (connected: boolean) => void) => {
            realtimeListeners.statusCb = cb;
            return () => {
                realtimeListeners.statusCb = null;
            };
        },
        subscribeFrames: (cb: (frame: {type: string; missionId?: number}) => void) => {
            realtimeListeners.frameCb = cb;
            return () => {
                realtimeListeners.frameCb = null;
            };
        },
    },
}));

vi.mock('@/providers/ToastContext', () => ({toast: toastMock}));

function makeWrapper() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    const wrapper = ({children}: {children: ReactNode}) => (
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    return {qc, wrapper};
}

describe('useAdminMarketplace branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authMock.user = null;
        authMock.permissionsReady = true;
        authMock.perms = new Set(['MARKETPLACE_MODERATE', 'MISSION_VIEW', 'PAYOUT_MANAGE', 'USER_MANAGE']);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('covers anonymous user fallbacks across all queries and mutations', async () => {
        const {wrapper} = makeWrapper();

        // Anonymous user with MISSION_VIEW only (false branch on MARKETPLACE_MODERATE) and USER_MANAGE only
        authMock.perms = new Set(['MISSION_VIEW', 'USER_MANAGE', 'MARKETPLACE_MODERATE', 'PAYOUT_MANAGE']);
        renderHook(() => useAdminProviders('', ''), {wrapper});
        renderHook(() => useAdminListings('', ''), {wrapper});
        renderHook(() => useAdminDispatchQueue(), {wrapper});
        renderHook(() => useAdminMarketplaceStats(), {wrapper});
        renderHook(() => useAdminMarketplaceOrders({page: 0}), {wrapper});
        renderHook(() => useAdminMarketplaceOrderDetail(12), {wrapper});
        renderHook(() => useAdminMarketplaceOrderDetail(null), {wrapper});
        renderHook(() => useAdminPayouts(''), {wrapper});
        renderHook(() => useAdminCustomerProjects({page: 0}), {wrapper});
        renderHook(() => useAdminProjectSubscriptions(5), {wrapper});
        renderHook(() => useAdminProjectSubscriptions(null), {wrapper});

        // Also test permission fallback (only MISSION_VIEW, not MARKETPLACE_MODERATE; only USER_MANAGE)
        authMock.perms = new Set(['MISSION_VIEW', 'USER_MANAGE']);
        renderHook(() => useAdminMarketplaceOrders({page: 1}), {wrapper});
        renderHook(() => useAdminMarketplaceOrderDetail(13), {wrapper});
        renderHook(() => useAdminCustomerProjects({page: 1}), {wrapper});
        renderHook(() => useAdminProjectSubscriptions(6), {wrapper});

        // Run every mutation with user = null to hit anonymous fallback in onSettled
        const m1 = renderHook(() => useModerateProvider(), {wrapper});
        const m2 = renderHook(() => useModerateProviderDocument(), {wrapper});
        const m3 = renderHook(() => useModerateListing(), {wrapper});
        const m4 = renderHook(() => useManualDispatchOrder(), {wrapper});
        const m5 = renderHook(() => useAutoDispatchOrder(), {wrapper});
        const m6 = renderHook(() => useCancelMarketplaceOrder(), {wrapper});
        const m7 = renderHook(() => useProcessPayout(), {wrapper});
        const m8 = renderHook(() => useCancelAdminProjectSubscription(), {wrapper});

        await act(async () => {
            await m1.result.current.mutateAsync({id: 1, payload: {status: 'VERIFIED'}});
            await m2.result.current.mutateAsync({providerId: 1, docId: 2, status: 'APPROVED'});
            await m3.result.current.mutateAsync({id: 1, payload: {status: 'APPROVED'}});
            await m4.result.current.mutateAsync({missionId: 1, payload: {providerId: 2}});
            await m5.result.current.mutateAsync({missionId: 1});
            await m6.result.current.mutateAsync({id: 1, reason: 'Cancelled by admin'});
            await m7.result.current.mutateAsync({id: 1, payload: {action: 'COMPLETE'}});
            await m8.result.current.mutateAsync({projectId: 1, subscriptionId: 2});
        });

        await waitFor(() => {
            expect(apiMock.cancelProjectSubscription).toHaveBeenCalledWith(1, 2);
        });
    });

    it('covers useAdminMarketplaceRealtime status false/true and frame ORDER_UPDATED vs other frames with anonymous id', () => {
        const {qc, wrapper} = makeWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        // user truthy but user.id undefined -> hits `user?.id ?? 'anonymous'` when active
        authMock.user = {};
        const {result, unmount} = renderHook(() => useAdminMarketplaceRealtime(true), {wrapper});
        expect(result.current.wsConnected).toBe(false);

        act(() => {
            realtimeListeners.statusCb?.(false);
        });
        expect(invalidateSpy).not.toHaveBeenCalled();

        act(() => {
            realtimeListeners.statusCb?.(true);
        });
        expect(result.current.wsConnected).toBe(true);
        expect(invalidateSpy).toHaveBeenCalledTimes(3);

        act(() => {
            realtimeListeners.frameCb?.({type: 'PING'});
        });
        expect(invalidateSpy).toHaveBeenCalledTimes(3);

        act(() => {
            realtimeListeners.frameCb?.({type: 'ORDER_UPDATED', missionId: 44});
        });
        expect(invalidateSpy).toHaveBeenCalledTimes(7);
        unmount();
    });

    it('covers useOpenProviderDocument when popup is blocked (tab === null) and non-Error rejection', async () => {
        const openMock = vi.spyOn(window, 'open').mockReturnValue(null);
        const {result} = renderHook(() => useOpenProviderDocument());

        const doc = {id: 1, mediaAssetId: 99, fileUrl: null} as unknown as AdminProviderDocument;
        await result.current(doc, 'fallback-err');
        expect(openMock).toHaveBeenCalledWith('https://cdn.example/file.pdf', '_blank', 'noopener,noreferrer');

        // Rejection with non-Error object -> falls back to fallbackError
        apiMock.mediaDownloadUrl.mockRejectedValueOnce('raw-fail');
        await result.current(doc, 'fallback-err');
        expect(toastMock.error).toHaveBeenCalledWith('fallback-err');

        // Rejection with Error that has a message
        const fakeTab = {opener: window, location: {href: ''}, close: vi.fn()};
        openMock.mockReturnValue(fakeTab as unknown as Window);
        apiMock.mediaDownloadUrl.mockRejectedValueOnce(new Error('presign failed'));
        await result.current(doc, 'fallback-err');
        expect(fakeTab.close).toHaveBeenCalled();
        expect(toastMock.error).toHaveBeenCalledWith('presign failed');
    });
});
