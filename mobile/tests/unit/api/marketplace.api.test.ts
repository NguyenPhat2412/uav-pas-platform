import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mobileMarketplaceApi} from '@/api/marketplace.api';
import {ApiError} from '@/lib/api/client';
import {sessionStore} from '@/lib/api/session';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));


const json = (body: unknown, status = 200) =>
    new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: {'content-type': 'application/json'},
    });

describe('mobileMarketplaceApi', () => {
    beforeEach(async () => {
        await sessionStore.clear('signed-out');
    });

    afterEach(() => vi.unstubAllGlobals());

    test('builds public listing filters accurately including zero maxPriceVnd and omits blank filters', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({content: []}));
        vi.stubGlobal('fetch', fetchMock);

        await mobileMarketplaceApi.listPublicListings({
            keyword: '  spraying ',
            listingType: 'FLIGHT_SERVICE',
            missionType: 'AREA_INSPECTION',
            pricingModel: 'PER_HECTARE',
            province: '  Ha Noi ',
            maxPriceVnd: 0,
            categoryServiceId: 5,
            sortBy: 'price_asc',
            page: 2,
            size: 10,
        });
        expect(fetchMock.mock.calls[0]?.[0]).toContain(
            '/api/v1/public/marketplace/listings?keyword=spraying&listingType=FLIGHT_SERVICE&missionType=AREA_INSPECTION&pricingModel=PER_HECTARE&province=Ha+Noi&maxPriceVnd=0&categoryServiceId=5&sortBy=price_asc&page=2&size=10',
        );

        await mobileMarketplaceApi.listPublicListings({keyword: '  ', maxPriceVnd: '', categoryServiceId: ''});
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/public\/marketplace\/listings\?page=0&size=15$/);

        await mobileMarketplaceApi.getPublicListingBySlug('agro-spray-1');
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/public\/marketplace\/listings\/agro-spray-1$/);

        await mobileMarketplaceApi.getPublicProviderBySlug('viet-uav');
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/public\/marketplace\/providers\/viet-uav$/);
    });

    test('uploadDocumentAsset reads real blob size, requests signed URL, PUTs without Bearer token, and confirms upload', async () => {
        await sessionStore.save({accessToken: 'provider-jwt', refreshToken: 'provider-ref'});
        const blob = new Blob([new Uint8Array(2048)], {type: 'application/pdf'});
        const signedUrl = 'https://r2.storage.test/kyc/doc-77.pdf?X-Amz-Signature=sig123';

        const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
            if (url.startsWith('file://')) return {blob: async () => blob} as unknown as Response;
            if (url === signedUrl) return new Response(null, {status: 200});
            if (url.endsWith('/documents/upload-url')) return json({mediaId: 77, url: signedUrl});
            if (url.endsWith('/documents/upload-confirm/77')) return new Response(null, {status: 204});
            return json({});
        });
        vi.stubGlobal('fetch', fetchMock);

        const res = await mobileMarketplaceApi.uploadDocumentAsset({
            uri: 'file:///tmp/license.pdf',
            fileName: 'license.pdf',
            mimeType: 'application/pdf',
        });
        expect(res).toEqual({mediaId: 77});

        const uploadUrlCall = fetchMock.mock.calls.find(c => String(c[0]).endsWith('/documents/upload-url'));
        expect(JSON.parse(String((uploadUrlCall?.[1] as RequestInit).body))).toMatchObject({
            originalName: 'license.pdf',
            contentType: 'application/pdf',
            size: 2048,
        });

        const signedPutCall = fetchMock.mock.calls.find(c => c[0] === signedUrl);
        const putInit = signedPutCall?.[1] as RequestInit;
        expect(putInit.method).toBe('PUT');
        expect(putInit.body).toBe(blob);
        expect(putInit.headers).toEqual({'If-None-Match': '*', 'Content-Type': 'application/pdf'});
        expect((putInit.headers as Record<string, string>).authorization).toBeUndefined();
    });

    test('handles provider profile (204 -> null), documents, listings, fleet, pilots normalization, orders, RFQs, wallet, and admin moderation', async () => {
        const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
            if (url.endsWith('/provider/me') && (!init?.method || init.method === 'GET')) {
                return new Response(null, {status: 204});
            }
            if (url.endsWith('/provider/pilots') && (!init?.method || init.method === 'GET')) {
                return json({content: [{id: 1, fullName: 'Pilot A', status: 'AVAILABLE'}]});
            }
            if (init?.method === 'DELETE') return new Response(null, {status: 204});
            return json({id: 1});
        });
        vi.stubGlobal('fetch', fetchMock);

        await expect(mobileMarketplaceApi.getMyProfile()).resolves.toBeNull();
        await mobileMarketplaceApi.upsertMyProfile({companyName: 'SkyCo'} as never);
        await mobileMarketplaceApi.addDocument({documentType: 'LICENSE', mediaId: 77} as never);
        await mobileMarketplaceApi.deleteDocument(77);
        await mobileMarketplaceApi.getDocumentDownloadUrl(77);
        await mobileMarketplaceApi.discardDocumentUpload(77);

        await mobileMarketplaceApi.listMyListings();
        await mobileMarketplaceApi.createListing({title: 'Map'} as never);
        await mobileMarketplaceApi.createListingFromTemplate({serviceOfferingId: 3});
        await mobileMarketplaceApi.updateListing(4, {title: 'Map 2'} as never);
        await mobileMarketplaceApi.deleteListing(4);
        await mobileMarketplaceApi.toggleListingPause(4);

        await mobileMarketplaceApi.getMyFleet();
        await mobileMarketplaceApi.registerUav({model: 'M350'} as never);
        await mobileMarketplaceApi.deleteUav(8);
        await mobileMarketplaceApi.registerEquipment({name: 'LiDAR'} as never);

        await expect(mobileMarketplaceApi.listMyPilots()).resolves.toEqual([{id: 1, fullName: 'Pilot A', status: 'AVAILABLE'}]);
        await mobileMarketplaceApi.createPilot({fullName: 'Pilot B'});
        await mobileMarketplaceApi.updatePilot(2, {status: 'OFF_DUTY'});
        await mobileMarketplaceApi.deletePilot(2);

        await mobileMarketplaceApi.listMyOrders();
        await mobileMarketplaceApi.respondToOrder(10, {accept: true} as never);
        await mobileMarketplaceApi.assignOrder(10, {pilotId: 2, uavId: 8});
        await mobileMarketplaceApi.startOrder(10);
        await mobileMarketplaceApi.completeOrder(10, {completionNote: 'Done'} as never);

        await mobileMarketplaceApi.listOpenRfqs();
        await mobileMarketplaceApi.submitBid(12, {quotedPriceVnd: 5_000_000} as never);
        await mobileMarketplaceApi.listMyBids();
        await mobileMarketplaceApi.getMyWallet();
        await mobileMarketplaceApi.requestPayout({amountVnd: 2_000_000} as never);
        await mobileMarketplaceApi.listMissionBids(12);
        await mobileMarketplaceApi.acceptMissionBid(12, 99);

        await mobileMarketplaceApi.adminProviders('PENDING_REVIEW');
        await mobileMarketplaceApi.adminModerateProvider(3, {status: 'VERIFIED'} as never);
        await mobileMarketplaceApi.adminListings('PENDING_REVIEW');
        await mobileMarketplaceApi.adminModerateListing(4, {status: 'APPROVED'} as never);
        await mobileMarketplaceApi.adminPayouts('PENDING');
        await mobileMarketplaceApi.adminProcessPayout(6, {action: 'APPROVE'} as never);

        const urls = fetchMock.mock.calls.map(c => String(c[0]));
        expect(urls.some(u => u.endsWith('/api/v1/marketplace/provider/listings/from-template'))).toBe(true);
        expect(urls.some(u => u.endsWith('/api/v1/marketplace/provider/orders/10/assign'))).toBe(true);
        expect(urls.some(u => u.endsWith('/api/v1/marketplace/provider/documents/77/download-url'))).toBe(true);
        expect(urls.some(u => u.endsWith('/api/v1/marketplace/provider/documents/uploads/77'))).toBe(true);
        expect(urls.some(u => u.includes('/api/v1/admin/marketplace/providers?status=PENDING_REVIEW&page=0&size=20'))).toBe(true);
        expect(urls.some(u => u.includes('/api/v1/admin/marketplace/payouts?status=PENDING&page=0&size=20'))).toBe(true);
    });

    test('listMyPilots returns array responses directly and rejects 403 moderation errors', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json([{id: 5, fullName: 'Direct', status: 'AVAILABLE'}])));
        await expect(mobileMarketplaceApi.listMyPilots()).resolves.toEqual([{id: 5, fullName: 'Direct', status: 'AVAILABLE'}]);

        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Forbidden'}, 403)));
        await expect(mobileMarketplaceApi.adminModerateProvider(1, {status: 'VERIFIED'} as never)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 403,
        );
    });

    test('uploads a listing cover to signed storage without the Bearer token, then confirms it', async () => {
        const blob = new Blob(['cover'], {type: 'image/png'});
        const signedUrl = 'https://storage.test/covers/9.png?sig=abc';
        const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
            if (url.startsWith('file://')) return {blob: async () => blob} as unknown as Response;
            if (url === signedUrl) return new Response(null, {status: 200});
            if (url.endsWith('/cover-upload-url')) return json({mediaId: 9, url: signedUrl});
            return json({url: '/api/v1/public/covers/9'});
        });
        vi.stubGlobal('fetch', fetchMock);

        // The confirmation omits the id, so the signed one is kept.
        await expect(mobileMarketplaceApi.uploadListingCover({uri: 'file:///tmp/c.png', fileName: 'c.png'} as never))
            .resolves.toEqual({mediaId: 9, url: '/api/v1/public/covers/9'});

        const call = (match: (url: string) => boolean) => fetchMock.mock.calls.find(c => match(c[0]))?.[1];
        expect(JSON.parse(String(call(u => u.endsWith('/cover-upload-url'))?.body))).toEqual({
            originalName: 'c.png', contentType: 'image/png', size: blob.size, type: 'IMAGE',
        });
        const put = call(u => u === signedUrl);
        expect(put?.method).toBe('PUT');
        expect(new Headers(put?.headers).has('authorization')).toBe(false);
        expect(call(u => u.endsWith('/cover-upload/9/confirm'))?.method).toBe('POST');
    });

    test('updates a drone and removes equipment by id', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({id: 4}));
        vi.stubGlobal('fetch', fetchMock);
        await mobileMarketplaceApi.updateUav(4, {status: 'MAINTENANCE'});
        await mobileMarketplaceApi.deleteEquipment(8);
        expect(fetchMock.mock.calls.map(c => `${c[1]?.method} ${new URL(c[0]).pathname}`)).toEqual([
            'PATCH /api/v1/marketplace/provider/fleet/uavs/4',
            'DELETE /api/v1/marketplace/provider/fleet/equipment/8',
        ]);
    });
});
