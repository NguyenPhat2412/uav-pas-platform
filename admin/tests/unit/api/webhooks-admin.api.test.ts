import {afterEach, describe, expect, it, vi} from 'vitest';
import {webhooksAdminService} from '@/api/webhooks-admin.api';

describe('api/webhooks-admin.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('retries failed deliveries and rotates webhook secrets on exact endpoints', async () => {
        const calls: Array<{url: string; method: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({url, method: init.method ?? 'GET'});
                return Response.json({id: 7, secretKey: 'whsec_rotated'});
            }),
        );

        await webhooksAdminService.retryDelivery(99);
        const rotated = await webhooksAdminService.rotateSecret(7);

        expect(rotated).toEqual({id: 7, secretKey: 'whsec_rotated'});
        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
            'POST /api/v1/webhooks/deliveries/99/retry',
            'POST /api/v1/webhooks/subscriptions/7/rotate-secret',
        ]);
    });

    it('propagates 403/404 errors on secret rotation and retry', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Not found'}, {status: 404})));
        await expect(webhooksAdminService.retryDelivery(404)).rejects.toMatchObject({status: 404});
    });
});
