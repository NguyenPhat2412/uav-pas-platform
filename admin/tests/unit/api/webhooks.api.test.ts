import {afterEach, describe, expect, it, vi} from 'vitest';
import {webhooksService} from '@/api/webhooks.api';

describe('api/webhooks.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('lists webhooks, unwraps logs page content, checks status, dispatches test, creates, toggles, and deletes', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                if (url.endsWith('/logs')) return Response.json({content: [{id: 1, deliveryStatus: 'DELIVERED'}]});
                if (url.endsWith('/status')) return Response.json({status: 'HEALTHY'});
                return Response.json({id: 3, status: 'QUEUED'});
            }),
        );

        await webhooksService.webhooks();
        const logs = await webhooksService.webhookLogs();
        const status = await webhooksService.webhookStatus();
        await webhooksService.triggerWebhookTest();
        await webhooksService.createWebhook({
            name: 'ERP Hook',
            targetUrl: 'https://erp.example.com/hook',
            secretKey: 'whsec_123',
            eventsSubscribed: 'MISSION_COMPLETED',
        });
        await webhooksService.toggleWebhook(3, false);
        await webhooksService.deleteWebhook(3);

        expect(logs).toEqual([{id: 1, deliveryStatus: 'DELIVERED'}]);
        expect(status).toEqual({status: 'HEALTHY'});
        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/webhooks/subscriptions',
            'GET /api/v1/webhooks/logs',
            'GET /api/v1/webhooks/status',
            'POST /api/v1/webhooks/test-dispatch',
            'POST /api/v1/webhooks/subscriptions',
            'PUT /api/v1/webhooks/subscriptions/3/toggle?active=false',
            'DELETE /api/v1/webhooks/subscriptions/3',
        ]);
        expect(JSON.parse(calls[3].body!)).toEqual({eventType: 'WEBHOOK_TEST'});
    });

    it('localizes private/invalid webhook URL validation 400 error', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
                Response.json(
                    {message: 'Webhook URL must target a public HTTP(S) endpoint without credentials or fragments'},
                    {status: 400},
                ),
            ),
        );

        await expect(
            webhooksService.createWebhook({
                name: 'Internal',
                targetUrl: 'http://127.0.0.1/hook',
                secretKey: 'sec',
                eventsSubscribed: '*',
            }),
        ).rejects.toMatchObject({
            status: 400,
            message: 'Địa chỉ webhook phải là HTTP(S) công khai, không chứa thông tin đăng nhập hoặc dấu #.',
        });
    });
});
