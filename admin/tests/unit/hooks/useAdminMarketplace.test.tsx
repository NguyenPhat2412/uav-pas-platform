// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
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
    useAdminPayoutSummary,
    useAdminProjectSubscriptions,
    useAdminProviders,
    useAutoDispatchOrder,
    useCancelAdminProjectSubscription,
    useCancelMarketplaceOrder,
    useCreateAdminPayout,
    useManualDispatchOrder,
    useModerateListing,
    useModerateProvider,
    useModerateProviderDocument,
    useOpenProviderDocument,
    useProcessPayout,
} from '@/hooks/useAdminMarketplace';
import type {AdminRealtimeFrame} from '@/lib/realtime-ws';
import type {AdminProviderDocument} from '@/types/marketplace.types';

const authState = vi.hoisted(() => ({
    user: {id: 2, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['MARKETPLACE_MODERATE', 'MISSION_VIEW', 'PAYOUT_MANAGE', 'USER_MANAGE']),
}));

const wsState = vi.hoisted(() => ({
    connected: false,
    statusListeners: [] as Array<(connected: boolean) => void>,
    frameListeners: [] as Array<(frame: AdminRealtimeFrame) => void>,
}));

const toastErrorMock = vi.hoisted(() => vi.fn());

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {error: (...args: unknown[]) => toastErrorMock(...args)},
}));
vi.mock('@/lib/realtime-ws', () => ({
    adminRealtimeClient: {
        isConnected: () => wsState.connected,
        subscribeStatus: (cb: (connected: boolean) => void) => {
            wsState.statusListeners.push(cb);
            return () => {
                const i = wsState.statusListeners.indexOf(cb);
                if (i >= 0) wsState.statusListeners.splice(i, 1);
            };
        },
        subscribeFrames: (cb: (frame: AdminRealtimeFrame) => void) => {
            wsState.frameListeners.push(cb);
            return () => {
                const i = wsState.frameListeners.indexOf(cb);
                if (i >= 0) wsState.frameListeners.splice(i, 1);
            };
        },
    },
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useAdminMarketplace hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 2, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['MARKETPLACE_MODERATE', 'MISSION_VIEW', 'PAYOUT_MANAGE', 'USER_MANAGE']);
        wsState.connected = false;
        wsState.statusListeners.length = 0;
        wsState.frameListeners.length = 0;
        toastErrorMock.mockReset();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-mkt';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('gates marketplace queries by permission and reacts to realtime ORDER_UPDATED + reconnect', async () => {
        authState.allowed = new Set();
        const fetchMock = vi.fn(async () => json({content: []}));
        vi.stubGlobal('fetch', fetchMock);

        const deniedProviders = renderHook(() => useAdminProviders('', ''), {wrapper});
        const deniedPayouts = renderHook(() => useAdminPayouts(''), {wrapper});
        const deniedPayoutSummary = renderHook(() => useAdminPayoutSummary(), {wrapper});
        const deniedRealtime = renderHook(() => useAdminMarketplaceRealtime(true), {wrapper});
        expect(deniedProviders.result.current.fetchStatus).toBe('idle');
        expect(deniedPayouts.result.current.fetchStatus).toBe('idle');
        expect(deniedPayoutSummary.result.current.fetchStatus).toBe('idle');
        expect(wsState.frameListeners).toHaveLength(0);
        expect(deniedRealtime.result.current.wsConnected).toBe(false);

        authState.allowed = new Set(['MARKETPLACE_MODERATE']);
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const rt = renderHook(() => useAdminMarketplaceRealtime(true), {wrapper});
        act(() => {
            wsState.statusListeners.forEach(cb => cb(true));
        });
        expect(rt.result.current.wsConnected).toBe(true);
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['session', 2, 'admin-marketplace', 'dispatch']});

        invalidateSpy.mockClear();
        act(() => {
            wsState.frameListeners.forEach(cb =>
                cb({type: 'ORDER_UPDATED', timestamp: '2026-05-01T00:00:00Z', missionId: 404, status: 'DISPATCHED'}),
            );
        });
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['session', 2, 'admin-marketplace', 'order', 404]});
        rt.unmount();
    });

    it('executes all marketplace queries and moderation/dispatch/payout/subscription mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({content: [], id: 1, status: 'OK'})));

        const providers = renderHook(() => useAdminProviders('PENDING_REVIEW', 'sky', 0), {wrapper});
        const listings = renderHook(() => useAdminListings('PENDING_REVIEW', 'spray', 0), {wrapper});
        const dispatch = renderHook(() => useAdminDispatchQueue(0), {wrapper});
        const stats = renderHook(() => useAdminMarketplaceStats(), {wrapper});
        const orders = renderHook(() => useAdminMarketplaceOrders({page: 0}), {wrapper});
        const orderDetail = renderHook(() => useAdminMarketplaceOrderDetail(15), {wrapper});
        const orderNull = renderHook(() => useAdminMarketplaceOrderDetail(null), {wrapper});
        const payouts = renderHook(() => useAdminPayouts('PENDING', 0), {wrapper});
        const payoutSummary = renderHook(() => useAdminPayoutSummary(), {wrapper});
        const projects = renderHook(() => useAdminCustomerProjects({page: 0}), {wrapper});
        const subs = renderHook(() => useAdminProjectSubscriptions(21, 'ACTIVE', 0), {wrapper});
        const subsNull = renderHook(() => useAdminProjectSubscriptions(null), {wrapper});

        expect(orderNull.result.current.fetchStatus).toBe('idle');
        expect(subsNull.result.current.fetchStatus).toBe('idle');

        await waitFor(() => {
            expect(providers.result.current.isSuccess).toBe(true);
            expect(listings.result.current.isSuccess).toBe(true);
            expect(dispatch.result.current.isSuccess).toBe(true);
            expect(stats.result.current.isSuccess).toBe(true);
            expect(orders.result.current.isSuccess).toBe(true);
            expect(orderDetail.result.current.isSuccess).toBe(true);
            expect(payouts.result.current.isSuccess).toBe(true);
            expect(payoutSummary.result.current.isSuccess).toBe(true);
            expect(projects.result.current.isSuccess).toBe(true);
            expect(subs.result.current.isSuccess).toBe(true);
        });

        const modProvider = renderHook(() => useModerateProvider(), {wrapper});
        const modDoc = renderHook(() => useModerateProviderDocument(), {wrapper});
        const modListing = renderHook(() => useModerateListing(), {wrapper});
        const manualDispatch = renderHook(() => useManualDispatchOrder(), {wrapper});
        const autoDispatch = renderHook(() => useAutoDispatchOrder(), {wrapper});
        const cancelOrder = renderHook(() => useCancelMarketplaceOrder(), {wrapper});
        const createPayout = renderHook(() => useCreateAdminPayout(), {wrapper});
        const processPayout = renderHook(() => useProcessPayout(), {wrapper});
        const cancelSub = renderHook(() => useCancelAdminProjectSubscription(), {wrapper});

        await act(async () => {
            await modProvider.result.current.mutateAsync({id: 3, payload: {status: 'APPROVED'}});
            await modDoc.result.current.mutateAsync({providerId: 3, docId: 9, status: 'REJECTED', reviewerNote: 'Blurry'});
            await modListing.result.current.mutateAsync({id: 4, payload: {status: 'APPROVED'}});
            await manualDispatch.result.current.mutateAsync({missionId: 15, payload: {providerId: 3}});
            await autoDispatch.result.current.mutateAsync({missionId: 15});
            await cancelOrder.result.current.mutateAsync({id: 15, reason: 'Weather'});
            await createPayout.result.current.mutateAsync({providerId: 3, amountVnd: 200_000, bankTransferRef: 'TX-8'});
            await processPayout.result.current.mutateAsync({id: 7, payload: {status: 'COMPLETED', bankReference: 'TX-7'}});
            await cancelSub.result.current.mutateAsync({projectId: 21, subscriptionId: 5});
        });
        await waitFor(() => expect(cancelSub.result.current.isSuccess).toBe(true));
    });

    it('optimistically updates the cached document status and rolls back when the PATCH fails', async () => {
        const key = ['session', 2, 'admin-marketplace', 'providers', '', '', 0];
        const page = {content: [{id: 3, documents: [{id: 9, status: 'PENDING', reviewerNote: null}, {id: 10, status: 'PENDING'}]}, {id: 4, documents: []}]};
        qc.setQueryData(key, page);
        let release!: (r: Response) => void;
        vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(resolve => { release = resolve; })));
        const modDoc = renderHook(() => useModerateProviderDocument(), {wrapper});

        act(() => modDoc.result.current.mutate({providerId: 3, docId: 9, status: 'REJECTED', reviewerNote: 'Mờ'}));
        await waitFor(() => expect(qc.getQueryData<typeof page>(key)?.content[0].documents[0]).toMatchObject({status: 'REJECTED', reviewerNote: 'Mờ'}));
        expect(qc.getQueryData<typeof page>(key)?.content[0].documents[1].status).toBe('PENDING');

        await act(async () => release(json({message: 'conflict'}, 409)));
        await waitFor(() => expect(modDoc.result.current.isError).toBe(true));
        expect(qc.getQueryData<typeof page>(key)?.content[0].documents[0].status).toBe('PENDING');
    });

    it('opens direct URLs, resolves signed media URLs in a blank tab, and closes tab with toast on error', async () => {
        const fakeTab = {opener: 'self' as unknown, location: {href: ''}, close: vi.fn()};
        const openSpy = vi.spyOn(window, 'open').mockImplementation(() => fakeTab as unknown as Window);

        let failSigned = false;
        vi.stubGlobal('fetch', vi.fn(async () =>
            failSigned ? json({message: 'Asset expired'}, 410) : json({url: 'https://cdn.example.com/signed.pdf'}),
        ));

        const {result} = renderHook(() => useOpenProviderDocument(), {wrapper});

        // 1. Direct https URL
        await result.current({id: 1, fileUrl: 'https://files.example.com/kyc.pdf'} as AdminProviderDocument, 'Fallback');
        expect(openSpy).toHaveBeenCalledWith('https://files.example.com/kyc.pdf', '_blank', 'noopener,noreferrer');

        // 2. Missing both fileUrl and mediaAssetId
        await result.current({id: 2} as AdminProviderDocument, 'No document link');
        expect(toastErrorMock).toHaveBeenCalledWith('No document link');

        // 3. Presigned mediaAssetId success
        await result.current({id: 3, mediaAssetId: 88} as AdminProviderDocument, 'Fallback');
        expect(fakeTab.opener).toBeNull();
        expect(fakeTab.location.href).toBe('https://cdn.example.com/signed.pdf');

        // 4. Presigned mediaAssetId failure closes blank tab and reports error
        failSigned = true;
        await result.current({id: 4, mediaAssetId: 89} as AdminProviderDocument, 'Fallback');
        expect(fakeTab.close).toHaveBeenCalledTimes(1);
        expect(toastErrorMock).toHaveBeenCalledWith('Asset expired');
    });
});
