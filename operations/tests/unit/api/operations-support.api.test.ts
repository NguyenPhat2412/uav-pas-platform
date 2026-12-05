import {describe, expect, it, vi} from 'vitest';
import {operationsSupportService} from '@/api/operations-support.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/operations-support.api', () => {
    it('routes summary, threads, acknowledgeDelivered, thread detail, markRead, reply, and quickReplies', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({ok: true});
        }));

        await operationsSupportService.summary();
        await operationsSupportService.threads(25);
        await operationsSupportService.acknowledgeDelivered();
        await operationsSupportService.thread(9);
        await operationsSupportService.markRead(9);
        await operationsSupportService.reply(9, {content: 'Đã hỗ trợ', status: 'IN_PROGRESS'});
        await operationsSupportService.quickReplies();

        expect(calls).toEqual([
            {url: 'http://localhost:8080/api/v1/admin/support/summary', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/admin/support/threads?page=0&size=25', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/admin/support/threads/delivered', method: 'POST', body: {}},
            {url: 'http://localhost:8080/api/v1/admin/support/threads/9', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/admin/support/threads/9/read', method: 'POST', body: {}},
            {url: 'http://localhost:8080/api/v1/admin/support/threads/9/reply', method: 'POST', body: {content: 'Đã hỗ trợ', status: 'IN_PROGRESS'}},
            {url: 'http://localhost:8080/api/v1/admin/support/quick-replies', method: 'GET', body: undefined},
        ]);
    });

    it('propagates 500 errors on reply', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Internal error'}, 500)));
        await expect(operationsSupportService.reply(9, {content: 'Hi'})).rejects.toMatchObject({status: 500});
    });
});
