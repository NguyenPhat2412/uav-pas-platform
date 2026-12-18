// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {OperationsRealtimeFrame} from '@/lib/realtime-ws';
import type {Mission} from '@/types/mission.types';
import {
    useMyProviderFleet,
    useMyProviderListings,
    useMyProviderProfile,
    useMyProviderWallet,
    usePilotTodayActions,
    useProviderFleetActions,
    useProviderListingActions,
    useProviderOnboardingActions,
    useProviderOrderActions,
    useProviderOrders,
    useProviderPilotActions,
    useProviderPilots,
    useRequestProviderPayout,
    useServiceTemplates,
    useUploadListingCover,
} from '@/hooks/useMarketplace';

const wsListeners = new Set<(frame: OperationsRealtimeFrame) => void>();
const toastInfo = vi.fn();

vi.mock('@/lib/realtime-ws', () => ({
    operationsRealtimeClient: {
        subscribeFrames: (cb: (frame: OperationsRealtimeFrame) => void) => {
            wsListeners.add(cb);
            return () => wsListeners.delete(cb);
        },
    },
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {info: (...args: unknown[]) => toastInfo(...args)},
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

describe('hooks/useMarketplace', () => {
    beforeEach(() => {
        wsListeners.clear();
        toastInfo.mockReset();
    });

    afterEach(cleanup);

    it('loads provider profile, templates, listings, fleet, pilots, orders, and wallet', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/provider/me')) return json({id: 1, displayName: 'SkyVN'});
            if (url.includes('/uav-services')) return json([{id: 2, name: 'Khảo sát'}]);
            if (url.includes('/provider/listings')) return json([{id: 3, title: 'Gói bay A'}]);
            if (url.includes('/provider/fleet')) return json({uavs: [{id: 4}], equipment: []});
            if (url.includes('/provider/pilots')) return json([{id: 5, fullName: 'Pilot A'}]);
            if (url.includes('/provider/orders')) return json([{id: 6, status: 'PENDING'}]);
            if (url.includes('/provider/wallet')) return json({availableVnd: 1_000_000, pendingVnd: 0});
            return json({});
        }));

        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            profile: useMyProviderProfile(),
            templates: useServiceTemplates(),
            listings: useMyProviderListings(),
            fleet: useMyProviderFleet(),
            pilots: useProviderPilots(),
            orders: useProviderOrders(),
            wallet: useMyProviderWallet(),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.profile.data?.displayName).toBe('SkyVN');
            expect(result.current.templates.data).toHaveLength(1);
            expect(result.current.listings.data).toHaveLength(1);
            expect(result.current.fleet.data?.uavs).toHaveLength(1);
            expect(result.current.pilots.data).toHaveLength(1);
            expect(result.current.orders.data).toHaveLength(1);
            expect(result.current.wallet.data).toMatchObject({availableVnd: 1_000_000});
        });
    });

    it('reacts to ORDER_UPDATED realtime frames by invalidating orders/missions and showing toast', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json([])));
        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        const {unmount} = renderHook(() => useProviderOrders(true), {wrapper: Wrapper});
        expect(wsListeners.size).toBe(1);

        act(() => {
            for (const listener of wsListeners) {
                listener({type: 'ORDER_UPDATED', missionId: 77, status: 'CONFIRMED'} as OperationsRealtimeFrame);
                listener({type: 'NOTIFICATION_CREATED', unreadCount: 2} as OperationsRealtimeFrame);
            }
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['marketplace', 'provider-orders']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['missions']});
        expect(toastInfo).toHaveBeenCalledTimes(1);
        expect(toastInfo).toHaveBeenCalledWith('#77 · Đã xác nhận');

        unmount();
        expect(wsListeners.size).toBe(0);
    });

    it('executes onboarding, listing, fleet, pilot, and order mutations and invalidates matching caches', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            if (url.endsWith('/documents/upload-url')) return json({mediaId: 33, url: 'https://r2.test/doc/33'});
            if (url === 'https://r2.test/doc/33') return new Response(null, {status: 200});
            if (url.endsWith('/listings/cover-upload-url')) return json({mediaId: 44, url: 'https://r2.test/cover/44', operation: 'upload', expiresInSeconds: 300});
            if (url === 'https://r2.test/cover/44') return new Response(null, {status: 200});
            if (url.endsWith('/listings/cover-upload/44/confirm')) return json({mediaId: 44, url: '/api/v1/public/marketplace/covers/44', operation: 'public', expiresInSeconds: 0});
            if (init.method === 'DELETE' || url.includes('/upload-confirm/')) return new Response(null, {status: 204});
            return json({id: 1, url: 'https://r2.test/dl'});
        }));

        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        const {result} = renderHook(() => ({
            onboarding: useProviderOnboardingActions(),
            listings: useProviderListingActions(),
            uploadCover: useUploadListingCover(),
            fleet: useProviderFleetActions(),
            pilots: useProviderPilotActions(),
            orders: useProviderOrderActions(),
            requestPayout: useRequestProviderPayout(),
        }), {wrapper: Wrapper});

        await act(async () => {
            await result.current.onboarding.upsertProfile.mutateAsync({displayName: 'A'} as never);
            await result.current.onboarding.addDocument.mutateAsync({documentType: 'LICENSE'} as never);
            await result.current.onboarding.deleteDocument.mutateAsync(1);
            await result.current.onboarding.uploadDocumentFile.mutateAsync(new File(['a'], 'doc.pdf', {type: 'application/pdf'}));
            await result.current.onboarding.discardDocumentUpload.mutateAsync(33);
            await result.current.onboarding.getDocumentDownloadUrl.mutateAsync(1);

            await result.current.listings.createListing.mutateAsync({title: 'L1'} as never);
            await result.current.listings.createFromTemplate.mutateAsync({categoryServiceId: 2} as never);
            await result.current.listings.updateListing.mutateAsync({id: 3, payload: {title: 'L2'} as never});
            await result.current.listings.togglePause.mutateAsync(3);
            await result.current.listings.deleteListing.mutateAsync(3);
            const cover = await result.current.uploadCover.mutateAsync(new File(['img'], 'cover.png', {type: 'image/png'}));
            expect(cover.url).toBe('/api/v1/public/marketplace/covers/44');

            await result.current.fleet.registerUav.mutateAsync({model: 'M350'} as never);
            await result.current.fleet.updateUav.mutateAsync({id: 4, payload: {status: 'AVAILABLE'} as never});
            await result.current.fleet.deleteUav.mutateAsync(4);
            await result.current.fleet.registerEquipment.mutateAsync({name: 'Pin'} as never);
            await result.current.fleet.deleteEquipment.mutateAsync(5);

            await result.current.pilots.createPilot.mutateAsync({fullName: 'An'} as never);
            await result.current.pilots.updatePilot.mutateAsync({id: 6, payload: {fullName: 'Bình'} as never});
            await result.current.pilots.deletePilot.mutateAsync(6);

            await result.current.orders.respondToOrder.mutateAsync({missionId: 7, payload: {accept: true} as never});
            await result.current.orders.assignOrder.mutateAsync({missionId: 7, payload: {uavId: 4} as never});
            await result.current.orders.startOrder.mutateAsync(7);
            await result.current.orders.completeOrder.mutateAsync({missionId: 7, payload: {completionNote: 'Done'} as never});
            await result.current.requestPayout.mutateAsync({amountVnd: 500_000, providerNote: 'Rút đợt 1'});
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['marketplace', 'provider-me']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['marketplace', 'provider-listings']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['marketplace', 'provider-fleet']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['marketplace', 'provider-pilots']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['marketplace', 'provider-orders']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['marketplace', 'provider-wallet']});
    });

    it('usePilotTodayActions skips already IN_PROGRESS, routes marketplace vs internal missions, and runs 4-step deliverable upload', async () => {
        const calls: Array<{method: string; url: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({method: init.method ?? 'GET', url});
            if (url.includes('/upload-url')) return json({mediaId: 91, url: 'https://r2.test/deliverable/91'});
            if (url === 'https://r2.test/deliverable/91') return new Response(null, {status: 200});
            return json({id: 1, status: 'OK'});
        }));

        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => usePilotTodayActions(), {wrapper: Wrapper});

        const inProgress = {id: 1, status: 'IN_PROGRESS'} as Mission;
        const marketplaceMission = {id: 2, status: 'READY', providerId: 55} as Mission;
        const internalMission = {id: 3, status: 'READY', providerId: null} as Mission;

        await act(async () => {
            const skipped = await result.current.startTask.mutateAsync(inProgress);
            expect(skipped).toBe(inProgress);

            await result.current.startTask.mutateAsync(marketplaceMission);
            await result.current.startTask.mutateAsync(internalMission);

            const uploadedName = await result.current.uploadDeliverable.mutateAsync({
                missionId: 2,
                file: new File(['img'], 'ortho.tif', {type: 'image/tiff'}),
            });
            expect(uploadedName).toBe('ortho.tif');

            await result.current.completeTask.mutateAsync({
                mission: {...marketplaceMission, status: 'IN_PROGRESS'},
                completionNote: 'Done MP',
                equipmentCondition: 'GOOD',
            });
            await result.current.completeTask.mutateAsync({
                mission: {...internalMission, status: 'IN_PROGRESS'},
                completionNote: 'Done INT',
                equipmentCondition: 'GOOD',
            });
        });

        const summary = calls.map(c => `${c.method} ${c.url.replace('http://localhost:8080', '')}`);
        expect(summary).toEqual([
            'POST /api/v1/marketplace/provider/orders/2/start',
            'POST /api/v1/missions/3/start',
            'POST /api/v1/missions/2/media/upload-url',
            'PUT https://r2.test/deliverable/91',
            'POST /api/v1/missions/2/media/91/confirm',
            'POST /api/v1/missions/2/media',
            'POST /api/v1/marketplace/provider/orders/2/complete',
            'POST /api/v1/missions/3/complete',
        ]);
    });
});
