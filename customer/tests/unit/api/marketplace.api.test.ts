// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {marketplaceApi} from '@/api/marketplace.api';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('marketplaceApi', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-mkt';
    });

    it('builds public listing query strings for search, missionType vs category, price=0, and pagination', async () => {
        const paths: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const u = new URL(String(input));
            paths.push(u.pathname + u.search);
            return json({content: []});
        }));

        await marketplaceApi.listPublicListings();
        await marketplaceApi.listPublicListings({
            q: '  lidar  ',
            listingType: 'SERVICE',
            missionType: 'AREA_INSPECTION',
            pricingModel: 'PER_HECTARE',
            province: ' Hà Nội ',
            maxPriceVnd: 0,
            categoryServiceId: 4,
            sortBy: 'PRICE_ASC',
            page: 2,
            size: 24,
        });
        await marketplaceApi.listPublicListings({category: ' AGRICULTURE ', maxPriceVnd: '', categoryServiceId: ''});
        await marketplaceApi.getPublicListingBySlug('khao-sat-1');
        await marketplaceApi.getPublicProviderBySlug('sky-survey');

        expect(paths).toEqual([
            '/api/v1/public/marketplace/listings?page=0&size=12',
            '/api/v1/public/marketplace/listings?keyword=lidar&q=lidar&listingType=SERVICE&missionType=AREA_INSPECTION&category=AREA_INSPECTION&pricingModel=PER_HECTARE&province=H%C3%A0+N%E1%BB%99i&maxPriceVnd=0&categoryServiceId=4&sortBy=PRICE_ASC&page=2&size=24',
            '/api/v1/public/marketplace/listings?category=AGRICULTURE&page=0&size=12',
            '/api/v1/public/marketplace/listings/khao-sat-1',
            '/api/v1/public/marketplace/providers/sky-survey',
        ]);
    });

    it('getMyProfile maps 204 undefined to null and wires provider CRUD, fleet, orders, RFQ, and wallet endpoints', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({method: init.method ?? 'GET', path: u.pathname});
            if (u.pathname.endsWith('/provider/me') && (init.method ?? 'GET') === 'GET') {
                return new Response(null, {status: 204});
            }
            if (u.pathname.endsWith('/cover-upload-url')) return json({mediaId: 12, url: 'https://r2.test/cover'});
            if (u.pathname.endsWith('/cover-upload/12/confirm')) return json({mediaId: 12, url: '/api/v1/public/marketplace/covers/12'});
            if (u.pathname.endsWith('/upload-url')) return json({mediaId: 5, url: 'https://r2.test/kyc'});
            if (u.host === 'r2.test') return new Response(null, {status: 200});
            return json({});
        }));

        expect(await marketplaceApi.getMyProfile()).toBeNull();
        await marketplaceApi.upsertMyProfile({displayName: 'Sky', province: 'HN', providerType: 'INDIVIDUAL', serviceRadiusKm: 100});
        await marketplaceApi.addDocument({documentType: 'PILOT_CERTIFICATE', title: 'Cert', mediaAssetId: 5});
        await marketplaceApi.deleteDocument(9);
        await marketplaceApi.uploadDocumentFile(new File(['x'], 'doc.pdf', {type: 'application/pdf'}));
        await marketplaceApi.discardDocumentUpload(5);
        await marketplaceApi.getDocumentDownloadUrl(9);
        await marketplaceApi.listMyListings();
        const cover = await marketplaceApi.uploadListingCover(new File(['img'], 'cover.jpg', {type: 'image/jpeg'}));
        expect(cover).toEqual({mediaId: 12, url: '/api/v1/public/marketplace/covers/12'});
        await marketplaceApi.createListing({title: 'A', listingType: 'SERVICE', missionType: 'AREA_INSPECTION', pricingModel: 'PER_HOUR', basePriceVnd: 1000000, province: 'HN'});
        await marketplaceApi.updateListing(3, {title: 'B', listingType: 'SERVICE', missionType: 'AREA_INSPECTION', pricingModel: 'PER_HOUR', basePriceVnd: 1200000, province: 'HN'});
        await marketplaceApi.toggleListingPause(3);
        await marketplaceApi.getMyFleet();
        await marketplaceApi.registerUav({model: 'M30T', serialNumber: 'SN1', manufacturer: 'DJI'});
        await marketplaceApi.registerEquipment({name: 'Pin', type: 'BATTERY', quantity: 2});
        await marketplaceApi.listMyOrders();
        await marketplaceApi.respondToOrder(10, {accept: true});
        await marketplaceApi.startOrder(10);
        await marketplaceApi.completeOrder(10, {completionNote: 'Done', equipmentCondition: 'OK'});
        await marketplaceApi.listOpenRfqs();
        await marketplaceApi.submitBid(10, {proposedPriceVnd: 2000000, message: 'Ready'});
        await marketplaceApi.listMyBids();
        await marketplaceApi.getMyWallet();
        await marketplaceApi.requestPayout({amountVnd: 500000, bankName: 'VCB', bankAccountNumber: '012345', bankAccountHolder: 'A'});
        await marketplaceApi.listMissionBids(10);
        await marketplaceApi.acceptMissionBid(10, 22);

        expect(calls).toContainEqual({method: 'DELETE', path: '/api/v1/marketplace/provider/documents/uploads/5'});
        expect(calls).toContainEqual({method: 'PATCH', path: '/api/v1/marketplace/provider/listings/3/pause'});
        expect(calls).toContainEqual({method: 'POST', path: '/api/v1/marketplace/provider/payouts'});
        expect(calls).toContainEqual({method: 'POST', path: '/api/v1/marketplace/rfq/missions/10/bids/22/accept'});
    });
});
