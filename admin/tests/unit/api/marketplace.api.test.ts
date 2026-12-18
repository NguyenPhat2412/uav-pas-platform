import {afterEach, describe, expect, it, vi} from 'vitest';
import {adminMarketplaceApi} from '@/api/marketplace.api';

describe('api/marketplace.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('routes KYC provider/document moderation, listing moderation, dispatch, payouts, projects, and subscriptions', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({ok: true});
            }),
        );

        await adminMarketplaceApi.listProviders({status: 'PENDING_REVIEW', keyword: '  Sky  ', page: 1, size: 10});
        await adminMarketplaceApi.moderateProvider(7, {decision: 'APPROVE', note: 'Verified docs'} as never);
        await adminMarketplaceApi.moderateProviderDocument(7, 99, {status: 'APPROVED', reviewerNote: 'Clear scan'});
        await adminMarketplaceApi.listListings({status: 'PENDING_REVIEW', keyword: '  spray  '});
        await adminMarketplaceApi.moderateListing(12, {decision: 'APPROVE'} as never);
        await adminMarketplaceApi.listDispatchQueue({page: 0, size: 15});
        await adminMarketplaceApi.dispatchManual(55, {providerId: 7, note: 'Closest team'} as never);
        await adminMarketplaceApi.dispatchAuto(55);
        await adminMarketplaceApi.getStats();
        await adminMarketplaceApi.listOrders({status: 'IN_PROGRESS', projectId: ' 3 ', providerId: ' 7 ', search: ' HN ', page: 2, size: 30});
        await adminMarketplaceApi.getOrderDetail(55);
        await adminMarketplaceApi.cancelOrder(55, 'Weather severe');
        await adminMarketplaceApi.listPayouts({status: 'PENDING', page: 0, size: 20});
        await adminMarketplaceApi.getPayoutSummary();
        await adminMarketplaceApi.createPayout({providerId: 7, amountVnd: 1_500_000, bankTransferRef: 'FT9989'});
        await adminMarketplaceApi.processPayout(81, {decision: 'APPROVE', bankReference: 'FT9988'} as never);
        await adminMarketplaceApi.mediaDownloadUrl(301);
        await adminMarketplaceApi.listCustomerProjects({keyword: '  solar ', province: ' Binh Thuan ', status: 'ACTIVE'});
        await adminMarketplaceApi.listProjectSubscriptions(3, {status: 'ACTIVE'});
        await adminMarketplaceApi.cancelProjectSubscription(3, 19);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/admin/marketplace/providers?status=PENDING_REVIEW&keyword=Sky&page=1&size=10',
            'PATCH /api/v1/admin/marketplace/providers/7/moderate',
            'PATCH /api/v1/admin/marketplace/providers/7/documents/99',
            'GET /api/v1/admin/marketplace/listings?status=PENDING_REVIEW&keyword=spray&page=0&size=20',
            'PATCH /api/v1/admin/marketplace/listings/12/moderate',
            'GET /api/v1/admin/marketplace/dispatch?page=0&size=15',
            'POST /api/v1/admin/marketplace/dispatch/55',
            'POST /api/v1/admin/marketplace/dispatch/55/auto',
            'GET /api/v1/admin/marketplace/stats',
            'GET /api/v1/missions?status=IN_PROGRESS&projectId=3&providerId=7&search=HN&page=2&size=30',
            'GET /api/v1/missions/55',
            'POST /api/v1/missions/55/cancel',
            'GET /api/v1/admin/marketplace/payouts?status=PENDING&page=0&size=20',
            'GET /api/v1/admin/marketplace/payouts/summary',
            'POST /api/v1/admin/marketplace/payouts',
            'POST /api/v1/admin/marketplace/payouts/81/process',
            'GET /api/v1/media/301/download-url',
            'GET /api/v1/projects?q=solar&province=Binh+Thuan&status=ACTIVE&page=0&size=20',
            'GET /api/v1/projects/3/subscriptions?status=ACTIVE&page=0&size=20',
            'DELETE /api/v1/projects/3/subscriptions/19',
        ]);
        expect(JSON.parse(calls[2].body!)).toEqual({status: 'APPROVED', reviewerNote: 'Clear scan'});
        expect(JSON.parse(calls[7].body!)).toEqual({});
        expect(JSON.parse(calls[11].body!)).toEqual({reason: 'Weather severe'});
    });

    it('propagates 403/409 errors on payout processing and KYC moderation', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Already processed'}, {status: 409})));
        await expect(adminMarketplaceApi.processPayout(81, {} as never)).rejects.toMatchObject({status: 409});

        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(adminMarketplaceApi.moderateProvider(7, {} as never)).rejects.toMatchObject({status: 403});
    });
});
