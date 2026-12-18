// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useAcceptMissionBid,
    useMissionBids,
    useMyProviderFleet,
    useMyProviderListings,
    useMyProviderProfile,
    useMyProviderWallet,
    useMySubmittedBids,
    useOpenRfqMissions,
    useProviderFleetActions,
    useProviderListingActions,
    useProviderOnboardingActions,
    useProviderOrderActions,
    useProviderOrders,
    usePublicListingDetail,
    usePublicListings,
    usePublicProviderStorefront,
    useRequestPayout,
    useUploadListingCover,
} from '@/hooks/useMarketplace';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 7, username: 'alice'}, can: () => true, permissionsReady: true}),
}));

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('useMarketplace hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-mkh';
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('fetches public/provider marketplace queries and executes onboarding, listing, fleet, order, payout, and bid mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/cover-upload-url')) return json({mediaId: 44, url: 'https://r2.test/cover/44'});
            if (url === 'https://r2.test/cover/44') return new Response(null, {status: 200});
            if (url.endsWith('/cover-upload/44/confirm')) return json({mediaId: 44, url: '/api/v1/public/marketplace/covers/44'});
            if (url.endsWith('/upload-url')) return json({mediaId: 33, url: 'https://r2.test/doc/33'});
            if (url === 'https://r2.test/doc/33') return new Response(null, {status: 200});
            return json({content: [], id: 1});
        }));

        const q1 = renderHook(() => usePublicListings({q: 'lidar'}), {wrapper});
        const q2 = renderHook(() => usePublicListingDetail('lidar-hn'), {wrapper});
        const q3 = renderHook(() => usePublicProviderStorefront('sky-team'), {wrapper});
        const q4 = renderHook(() => useMyProviderProfile(), {wrapper});
        const q5 = renderHook(() => useMyProviderListings(), {wrapper});
        const q6 = renderHook(() => useMyProviderFleet(), {wrapper});
        const q7 = renderHook(() => useProviderOrders(), {wrapper});
        const q8 = renderHook(() => useOpenRfqMissions(), {wrapper});
        const q9 = renderHook(() => useMySubmittedBids(), {wrapper});
        const q10 = renderHook(() => useMyProviderWallet(), {wrapper});
        const q11 = renderHook(() => useMissionBids(15), {wrapper});

        await waitFor(() =>
            expect([q1, q2, q3, q4, q5, q6, q7, q8, q9, q10, q11].every(h => h.result.current.isSuccess)).toBe(true),
        );

        const onboard = renderHook(() => useProviderOnboardingActions(), {wrapper});
        const listings = renderHook(() => useProviderListingActions(), {wrapper});
        const uploadCover = renderHook(() => useUploadListingCover(), {wrapper});
        const fleet = renderHook(() => useProviderFleetActions(), {wrapper});
        const orders = renderHook(() => useProviderOrderActions(), {wrapper});
        const payout = renderHook(() => useRequestPayout(), {wrapper});
        const acceptBid = renderHook(() => useAcceptMissionBid(15), {wrapper});

        await act(async () => {
            await onboard.result.current.upsertProfile.mutateAsync({displayName: 'Sky'} as never);
            await onboard.result.current.addDocument.mutateAsync({documentType: 'BUSINESS_LICENSE', title: 'GPKD', mediaAssetId: 33} as never);
            await onboard.result.current.deleteDocument.mutateAsync(1);
            await onboard.result.current.uploadDocumentFile.mutateAsync(new File(['x'], 'a.pdf', {type: 'application/pdf'}));
            await onboard.result.current.discardDocumentUpload.mutateAsync(33);
            await onboard.result.current.getDocumentDownloadUrl.mutateAsync(1);

            await listings.result.current.createListing.mutateAsync({title: 'L1'} as never);
            await listings.result.current.updateListing.mutateAsync({id: 2, payload: {title: 'L2'} as never});
            await listings.result.current.togglePause.mutateAsync(2);
            await uploadCover.result.current.mutateAsync(new File(['x'], 'c.png', {type: 'image/png'}));

            await fleet.result.current.registerUav.mutateAsync({model: 'M30T', serialNumber: 'SN1', manufacturer: 'DJI'});
            await fleet.result.current.registerEquipment.mutateAsync({name: 'Battery', type: 'BATTERY', quantity: 2});

            await orders.result.current.respondToOrder.mutateAsync({missionId: 15, payload: {accept: true}});
            await orders.result.current.startOrder.mutateAsync(15);
            await orders.result.current.completeOrder.mutateAsync({missionId: 15, payload: {completionNote: 'ok', equipmentCondition: 'good'} as never});
            await orders.result.current.submitBid.mutateAsync({missionId: 15, payload: {proposedPriceVnd: 1000000} as never});

            await payout.result.current.mutateAsync({amountVnd: 500000, bankName: 'VCB', bankAccountNumber: '123', bankAccountHolder: 'A'});
            await acceptBid.result.current.mutateAsync(9);
        });
        await waitFor(() => expect(acceptBid.result.current.isSuccess).toBe(true));
    });
});
