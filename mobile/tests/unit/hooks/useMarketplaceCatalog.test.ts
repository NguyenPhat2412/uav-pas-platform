import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mobileMarketplaceApi} from '@/api/marketplace.api';
import {
    useAcceptMissionBid,
    useMissionBids,
    usePublicListingDetail,
    usePublicListings,
    usePublicProvider,
} from '@/hooks/useMarketplaceCatalog';
import {useAuth} from '@/providers/AuthContext';
import {billingKeys} from '@/shared/hooks/billing-query-keys';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/marketplace.api', () => ({
    mobileMarketplaceApi: {
        listPublicListings: vi.fn(),
        getPublicListingBySlug: vi.fn(),
        getPublicProviderBySlug: vi.fn(),
        listMissionBids: vi.fn(),
        acceptMissionBid: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useMarketplaceCatalog hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({user: {id: 15}} as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('fetches public listings, listing detail, provider detail, and gates on slug/enabled', async () => {
        vi.mocked(mobileMarketplaceApi.listPublicListings).mockResolvedValue({content: [{id: 1}]} as never);
        vi.mocked(mobileMarketplaceApi.getPublicListingBySlug).mockResolvedValue({slug: 'spray-pro'} as never);
        vi.mocked(mobileMarketplaceApi.getPublicProviderBySlug).mockResolvedValue({slug: 'sky-ops'} as never);

        const listings = await renderHook(() => usePublicListings({province: 'HCM'}, true));
        await waitFor(() => {
            expect(listings.result.current.isSuccess).toBe(true);
        });
        expect(mobileMarketplaceApi.listPublicListings).toHaveBeenCalledWith({province: 'HCM'}, expect.any(AbortSignal));

        const disabledListing = await renderHook(() => usePublicListingDetail(null));
        expect(disabledListing.result.current.fetchStatus).toBe('idle');

        const listingDetail = await renderHook(() => usePublicListingDetail('spray-pro'));
        await waitFor(() => {
            expect(listingDetail.result.current.data).toEqual({slug: 'spray-pro'});
        });

        const disabledProvider = await renderHook(() => usePublicProvider(undefined));
        expect(disabledProvider.result.current.fetchStatus).toBe('idle');

        const providerDetail = await renderHook(() => usePublicProvider('sky-ops'));
        await waitFor(() => {
            expect(providerDetail.result.current.data).toEqual({slug: 'sky-ops'});
        });
    });

    test('useMissionBids gates on user and missionId, and useAcceptMissionBid invalidates bids, customer, and billing', async () => {
        vi.mocked(mobileMarketplaceApi.listMissionBids).mockResolvedValue([{id: 22}] as never);
        vi.mocked(mobileMarketplaceApi.acceptMissionBid).mockResolvedValue({id: 22, status: 'ACCEPTED'} as never);

        const idleBids = await renderHook(() => useMissionBids(undefined));
        expect(idleBids.result.current.fetchStatus).toBe('idle');

        const bids = await renderHook(() => useMissionBids(88, true));
        await waitFor(() => {
            expect(bids.result.current.data).toEqual([{id: 22}]);
        });
        expect(mobileMarketplaceApi.listMissionBids).toHaveBeenCalledWith(88, expect.any(AbortSignal));

        const accept = await renderHook(() => useAcceptMissionBid(88));
        const invalidateSpy = vi.spyOn(accept.queryClient, 'invalidateQueries');

        await act(async () => {
            await accept.result.current.mutateAsync(22);
        });

        expect(mobileMarketplaceApi.acceptMissionBid).toHaveBeenCalledWith(88, 22);
        expect(invalidateSpy).toHaveBeenCalledWith({
            queryKey: queryKeys.of(15, 'marketplace', 'mission-bids', 88),
        });
        expect(invalidateSpy).toHaveBeenCalledWith({
            queryKey: queryKeys.feature(15, 'customer'),
        });
        expect(invalidateSpy).toHaveBeenCalledWith({
            queryKey: billingKeys.customer(15),
        });
    });
});
