import assert from 'node:assert/strict';
import {test, vi} from 'vitest';

const clientHolder = vi.hoisted(() => ({client: null}));
vi.mock('@/lib/api', async () => {
    const {API_ROUTES} = await import('@/lib/api/routes');
    return {
        API_ROUTES,
        apiClient: {
            get: (...args) => clientHolder.client.get(...args),
            post: (...args) => clientHolder.client.post(...args),
            delete: (...args) => clientHolder.client.delete?.(...args),
        },
    };
});

import {webhooksService} from '@/api/webhooks.api';

function service(client) {
    clientHolder.client = client;
    return webhooksService;
}

test('subscription and test requests match actual controller paths and queued response', async () => {
    const calls = [];
    const s = service({
        get: async url => {
            calls.push(url);
            return [];
        }, post: async (url, body) => {
            calls.push({url, body});
            return {status: 'QUEUED', message: 'queued'};
        }
    });
    await s.webhooks();
    assert.equal(calls[0], '/api/v1/webhooks/subscriptions');
    const result = await s.triggerWebhookTest();
    assert.equal(calls[1].url, '/api/v1/webhooks/test-dispatch');
    assert.equal(calls[1].body.eventType, 'WEBHOOK_TEST');
    assert.equal(result.status, 'QUEUED');
});

test('logs use page content and errors propagate without fixtures', async () => {
    const rows = [{id: 7, deliveryStatus: 'FAILED'}];
    const s = service({get: async () => ({content: rows, totalElements: 1})});
    assert.deepEqual(await s.webhookLogs(), rows);
    const failed = service({
        get: async () => {
            throw new Error('denied');
        }, post: async () => {
            throw new Error('denied');
        }
    });
    await assert.rejects(failed.webhooks(), /denied/);
    await assert.rejects(failed.webhookLogs(), /denied/);
    await assert.rejects(failed.triggerWebhookTest(), /denied/);
});
