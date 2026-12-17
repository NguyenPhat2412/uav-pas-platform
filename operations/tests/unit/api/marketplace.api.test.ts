import {describe, expect, it, vi} from 'vitest';
import {marketplaceApi} from '@/api/marketplace.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/marketplace.api', () => {
    it('unwraps both array and PageResponse shapes, plus ProviderFleetSummary.uavs for listProviderUavs', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce(new Response(null, {status: 204})) // getMyProfile -> null
            .mockResolvedValueOnce(json({content: [{id: 1}]})) // listDocuments
            .mockResolvedValueOnce(json([{id: 2}])) // listMyListings
            .mockResolvedValueOnce(json({uavs: [{id: 3}]})) // listProviderUavs from fleet summary
            .mockResolvedValueOnce(json({content: [{id: 4}]})) // listProviderUavs from page
            .mockResolvedValueOnce(json(null)) // listPilots empty
            .mockResolvedValueOnce(json({content: [{id: 5}]}))); // listMyOrders

        expect(await marketplaceApi.getMyProfile()).toBeNull();
        expect(await marketplaceApi.listDocuments()).toEqual([{id: 1}]);
        expect(await marketplaceApi.listMyListings()).toEqual([{id: 2}]);
        expect(await marketplaceApi.listProviderUavs()).toEqual([{id: 3}]);
        expect(await marketplaceApi.listProviderUavs()).toEqual([{id: 4}]);
        expect(await marketplaceApi.listPilots()).toEqual([]);
        expect(await marketplaceApi.listMyOrders()).toEqual([{id: 5}]);
    });

    it('routes all provider profile, listing, fleet, pilot, order, document, and wallet endpoints', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({
                url,
                method: init.method ?? 'GET',
                body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
            });
            if (url.endsWith('/provider/documents/upload-url')) return json({mediaId: 50, url: 'https://r2.test/kyc/50'});
            if (url === 'https://r2.test/kyc/50') return new Response(null, {status: 200});
            if (url.endsWith('/provider/listings/cover-upload-url')) return json({mediaId: 60, url: 'https://r2.test/covers/60', operation: 'upload', expiresInSeconds: 300});
            if (url === 'https://r2.test/covers/60') return new Response(null, {status: 200});
            if (url.endsWith('/provider/listings/cover-upload/60/confirm')) return json({mediaId: 60, url: '/api/v1/public/marketplace/covers/60', operation: 'public', expiresInSeconds: 0});
            if (init.method === 'DELETE' || url.includes('/upload-confirm/')) return new Response(null, {status: 204});
            return json({ok: true});
        }));

        await marketplaceApi.upsertMyProfile({displayName: 'Đội Bay A'} as never);
        await marketplaceApi.addDocument({documentType: 'BUSINESS_LICENSE', mediaId: 50} as never);
        await marketplaceApi.deleteDocument(1);
        await marketplaceApi.uploadDocumentFile(new File(['x'], 'id.png', {type: 'image/png'}));
        await marketplaceApi.discardDocumentUpload(50);
        await marketplaceApi.getDocumentDownloadUrl(1);
        await marketplaceApi.listServiceTemplates();
        await marketplaceApi.createListing({title: 'Bay A'} as never);
        await marketplaceApi.createListingFromTemplate({categoryServiceId: 2} as never);
        await marketplaceApi.updateListing(3, {title: 'Bay B'} as never);
        await marketplaceApi.toggleListingPause(3);
        await marketplaceApi.deleteListing(3);
        const coverRes = await marketplaceApi.uploadListingCover(new File(['img'], 'cover.webp', {type: 'image/webp'}));
        expect(coverRes.url).toBe('/api/v1/public/marketplace/covers/60');
        expect(coverRes.operation).toBe('public');
        await marketplaceApi.getMyFleet();
        await marketplaceApi.registerUav({model: 'M350'} as never);
        await marketplaceApi.updateUav(4, {status: 'MAINTENANCE'} as never);
        await marketplaceApi.deleteUav(4);
        await marketplaceApi.registerEquipment({name: 'Pin'} as never);
        await marketplaceApi.deleteEquipment(5);
        await marketplaceApi.createPilot({fullName: 'An'} as never);
        await marketplaceApi.updatePilot(6, {status: 'IN_FLIGHT'} as never);
        await marketplaceApi.deletePilot(6);
        await marketplaceApi.respondToOrder(7, {accept: true} as never);
        await marketplaceApi.assignOrderResources(7, {uavId: 4, pilotId: 6} as never);
        await marketplaceApi.startOrder(7);
        await marketplaceApi.completeOrder(7, {completionNote: 'Done'} as never);
        await marketplaceApi.getMyWallet();

        const summary = calls.map(c => `${c.method} ${c.url.replace('http://localhost:8080', '')}`);
        expect(summary).toContain('PUT /api/v1/marketplace/provider/me');
        expect(summary).toContain('POST /api/v1/marketplace/provider/documents');
        expect(summary).toContain('DELETE /api/v1/marketplace/provider/documents/1');
        expect(summary).toContain('PUT https://r2.test/kyc/50');
        expect(summary).toContain('POST /api/v1/marketplace/provider/documents/upload-confirm/50');
        expect(summary).toContain('DELETE /api/v1/marketplace/provider/documents/uploads/50');
        expect(summary).toContain('GET /api/v1/marketplace/provider/documents/1/download-url');
        expect(summary).toContain('POST /api/v1/marketplace/provider/listings/from-template');
        expect(summary).toContain('POST /api/v1/marketplace/provider/listings/cover-upload-url');
        expect(summary).toContain('PUT https://r2.test/covers/60');
        expect(summary).toContain('POST /api/v1/marketplace/provider/listings/cover-upload/60/confirm');
        expect(summary).toContain('PATCH /api/v1/marketplace/provider/listings/3/pause');
        expect(summary).toContain('POST /api/v1/marketplace/provider/orders/7/respond');
        expect(summary).toContain('POST /api/v1/marketplace/provider/orders/7/assign');
        expect(summary).toContain('POST /api/v1/marketplace/provider/orders/7/start');
        expect(summary).toContain('POST /api/v1/marketplace/provider/orders/7/complete');
        expect(summary).toContain('GET /api/v1/marketplace/provider/wallet');
    });

    it('propagates 409 slot conflicts on order assignment', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({code: 'UAV_TIME_CONFLICT', message: 'Conflict'}, 409)));
        await expect(marketplaceApi.assignOrderResources(7, {uavId: 4} as never)).rejects.toMatchObject({
            status: 409,
            code: 'UAV_TIME_CONFLICT',
        });
    });
});
