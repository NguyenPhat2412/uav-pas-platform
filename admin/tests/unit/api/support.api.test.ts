import {afterEach, describe, expect, it, vi} from 'vitest';
import {adminSupportService} from '@/api/support.api';

describe('api/support.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('routes support summary, thread filtering/defaults, read/reply/status/delete, and quick replies', async () => {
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

        await adminSupportService.summary();
        await adminSupportService.threads();
        await adminSupportService.threads({
            status: 'OPEN',
            topic: 'BILLING',
            unreadOnly: true,
            q: '  invoice  ',
            page: 1,
            size: 10,
        });
        await adminSupportService.acknowledgeDelivered();
        await adminSupportService.thread(25);
        await adminSupportService.markRead(25);
        await adminSupportService.reply(25, {content: 'We are checking it.'} as never);
        await adminSupportService.updateStatus(25, 'RESOLVED');
        await adminSupportService.deleteThread(25);
        await adminSupportService.quickReplies();
        await adminSupportService.createQuickReply({title: 'Greeting', content: 'Hello'} as never);
        await adminSupportService.deleteQuickReply(9);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/admin/support/summary',
            'GET /api/v1/admin/support/threads?page=0&size=20',
            'GET /api/v1/admin/support/threads?status=OPEN&topic=BILLING&unreadOnly=true&q=invoice&page=1&size=10',
            'POST /api/v1/admin/support/threads/delivered',
            'GET /api/v1/admin/support/threads/25',
            'POST /api/v1/admin/support/threads/25/read',
            'POST /api/v1/admin/support/threads/25/reply',
            'PATCH /api/v1/admin/support/threads/25/status',
            'DELETE /api/v1/admin/support/threads/25',
            'GET /api/v1/admin/support/quick-replies',
            'POST /api/v1/admin/support/quick-replies',
            'DELETE /api/v1/admin/support/quick-replies/9',
        ]);
        expect(JSON.parse(calls[6].body!)).toEqual({content: 'We are checking it.'});
        expect(JSON.parse(calls[7].body!)).toEqual({status: 'RESOLVED'});
    });

    it('propagates 403/404 errors on support actions', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Thread not found'}, {status: 404})));
        await expect(adminSupportService.reply(999, {content: 'hi'} as never)).rejects.toMatchObject({status: 404});
    });
});
