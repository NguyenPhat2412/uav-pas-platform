import {afterEach, describe, expect, it, vi} from 'vitest';
import {quotasService} from '@/api/quotas.api';

describe('api/quotas.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('fetches plans, paginated quotas, and updates user quota limits', async () => {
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

        await quotasService.billingPlans();
        await quotasService.billingQuotas();
        await quotasService.billingQuotas(3);
        await quotasService.updateQuota(18, {planCode: 'PRO', flightHoursLimit: 120});

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/billing/plans',
            'GET /api/v1/billing/admin/quotas?page=0&size=20',
            'GET /api/v1/billing/admin/quotas?page=3&size=20',
            'PUT /api/v1/billing/admin/quotas/18',
        ]);
        expect(JSON.parse(calls[3].body!)).toEqual({planCode: 'PRO', flightHoursLimit: 120});
    });

    it('propagates 403 and 404 errors on quota update', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'User not found'}, {status: 404})));
        await expect(quotasService.updateQuota(999, {planCode: 'PRO', flightHoursLimit: 10})).rejects.toMatchObject({
            status: 404,
            code: 'USER_NOT_FOUND',
        });
    });
});
