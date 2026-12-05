import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mobileMarketplaceApi} from '@/api/marketplace.api';
import {
    useMyProviderBids,
    useMyProviderFleet,
    useMyProviderListings,
    useMyProviderPilots,
    useMyProviderProfile,
    useMyProviderWallet,
    useOpenRfqs,
    useProviderOrders,
    useProviderStudioMutations,
} from '@/hooks/useProviderStudio';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/marketplace.api', () => ({
    mobileMarketplaceApi: {
        getMyProfile: vi.fn(),
        listMyListings: vi.fn(),
        getMyFleet: vi.fn(),
        listMyPilots: vi.fn(),
        listMyOrders: vi.fn(),
        listOpenRfqs: vi.fn(),
        listMyBids: vi.fn(),
        getMyWallet: vi.fn(),
        upsertMyProfile: vi.fn(),
        addDocument: vi.fn(),
        uploadDocumentAsset: vi.fn(),
        discardDocumentUpload: vi.fn(),
        getDocumentDownloadUrl: vi.fn(),
        deleteDocument: vi.fn(),
        createListing: vi.fn(),
        createListingFromTemplate: vi.fn(),
        updateListing: vi.fn(),
        deleteListing: vi.fn(),
        toggleListingPause: vi.fn(),
        registerUav: vi.fn(),
        deleteUav: vi.fn(),
        registerEquipment: vi.fn(),
        createPilot: vi.fn(),
        updatePilot: vi.fn(),
        deletePilot: vi.fn(),
        respondToOrder: vi.fn(),
        assignOrder: vi.fn(),
        startOrder: vi.fn(),
        completeOrder: vi.fn(),
        submitBid: vi.fn(),
        requestPayout: vi.fn(),
    },
}));

vi.mock('@/hooks/useOrders', () => ({
    useOrderRealtimeSync: vi.fn(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useProviderStudio hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({user: {id: 66}} as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('fetches all 8 provider studio queries when signed in', async () => {
        vi.mocked(mobileMarketplaceApi.getMyProfile).mockResolvedValue({id: 1} as never);
        vi.mocked(mobileMarketplaceApi.listMyListings).mockResolvedValue([{id: 2}] as never);
        vi.mocked(mobileMarketplaceApi.getMyFleet).mockResolvedValue({uavs: []} as never);
        vi.mocked(mobileMarketplaceApi.listMyPilots).mockResolvedValue([{id: 3}] as never);
        vi.mocked(mobileMarketplaceApi.listMyOrders).mockResolvedValue([{id: 4}] as never);
        vi.mocked(mobileMarketplaceApi.listOpenRfqs).mockResolvedValue([{id: 5}] as never);
        vi.mocked(mobileMarketplaceApi.listMyBids).mockResolvedValue([{id: 6}] as never);
        vi.mocked(mobileMarketplaceApi.getMyWallet).mockResolvedValue({balanceVnd: 1_000_000} as never);

        const profile = await renderHook(() => useMyProviderProfile());
        const listings = await renderHook(() => useMyProviderListings());
        const fleet = await renderHook(() => useMyProviderFleet());
        const pilots = await renderHook(() => useMyProviderPilots());
        const orders = await renderHook(() => useProviderOrders());
        const rfqs = await renderHook(() => useOpenRfqs());
        const bids = await renderHook(() => useMyProviderBids());
        const wallet = await renderHook(() => useMyProviderWallet());

        await waitFor(() => {
            expect(profile.result.current.isSuccess).toBe(true);
            expect(listings.result.current.isSuccess).toBe(true);
            expect(fleet.result.current.isSuccess).toBe(true);
            expect(pilots.result.current.isSuccess).toBe(true);
            expect(orders.result.current.isSuccess).toBe(true);
            expect(rfqs.result.current.isSuccess).toBe(true);
            expect(bids.result.current.isSuccess).toBe(true);
            expect(wallet.result.current.isSuccess).toBe(true);
        });
    });

    test('useProviderStudioMutations executes all studio mutations and invalidates marketplace/site-info/orders caches', async () => {
        const ok = {ok: true} as never;
        vi.mocked(mobileMarketplaceApi.upsertMyProfile).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.addDocument).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.uploadDocumentAsset).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.discardDocumentUpload).mockResolvedValue(undefined as never);
        vi.mocked(mobileMarketplaceApi.getDocumentDownloadUrl).mockResolvedValue({url: 'https://x'} as never);
        vi.mocked(mobileMarketplaceApi.deleteDocument).mockResolvedValue(undefined as never);
        vi.mocked(mobileMarketplaceApi.createListing).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.createListingFromTemplate).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.updateListing).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.deleteListing).mockResolvedValue(undefined as never);
        vi.mocked(mobileMarketplaceApi.toggleListingPause).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.registerUav).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.deleteUav).mockResolvedValue(undefined as never);
        vi.mocked(mobileMarketplaceApi.registerEquipment).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.createPilot).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.updatePilot).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.deletePilot).mockResolvedValue(undefined as never);
        vi.mocked(mobileMarketplaceApi.respondToOrder).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.assignOrder).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.startOrder).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.completeOrder).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.submitBid).mockResolvedValue(ok);
        vi.mocked(mobileMarketplaceApi.requestPayout).mockResolvedValue(ok);

        const {result, queryClient} = await renderHook(() => useProviderStudioMutations());
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            await result.current.upsertProfile.mutateAsync({companyName: 'Sky'} as never);
            await result.current.addDocument.mutateAsync({type: 'LICENSE'} as never);
            await result.current.uploadDocumentAsset.mutateAsync({uri: 'file:///doc.pdf', fileName: 'doc.pdf'});
            await result.current.discardDocumentUpload.mutateAsync(11);
            await result.current.getDocumentDownloadUrl.mutateAsync(12);
            await result.current.deleteDocument.mutateAsync(12);
            await result.current.createListing.mutateAsync({title: 'Spraying'} as never);
            await result.current.createListingFromTemplate.mutateAsync({templateCode: 'SPRAY'} as never);
            await result.current.updateListing.mutateAsync({id: 2, payload: {title: 'Spraying 2'} as never});
            await result.current.deleteListing.mutateAsync(2);
            await result.current.toggleListingPause.mutateAsync(2);
            await result.current.registerUav.mutateAsync({model: 'T50'} as never);
            await result.current.deleteUav.mutateAsync(5);
            await result.current.registerEquipment.mutateAsync({name: 'Radar'} as never);
            await result.current.createPilot.mutateAsync({fullName: 'An'} as never);
            await result.current.updatePilot.mutateAsync({id: 3, payload: {fullName: 'An Nguyen'}});
            await result.current.deletePilot.mutateAsync(3);
            await result.current.respondToOrder.mutateAsync({missionId: 9, payload: {action: 'ACCEPT'} as never});
            await result.current.assignOrder.mutateAsync({missionId: 9, payload: {pilotId: 3} as never});
            await result.current.startOrder.mutateAsync(9);
            await result.current.completeOrder.mutateAsync({missionId: 9, payload: {completionNote: 'Done'} as never});
            await result.current.submitBid.mutateAsync({missionId: 9, payload: {priceVnd: 500_000} as never});
            await result.current.requestPayout.mutateAsync({amountVnd: 500_000} as never);
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(66, 'marketplace')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['marketplace']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['public', 'site-info']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(66, 'orders')});
    });
});
