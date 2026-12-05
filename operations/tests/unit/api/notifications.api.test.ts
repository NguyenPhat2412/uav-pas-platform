import {describe, expect, it, vi} from 'vitest';
import {notificationsService} from '@/api/notifications.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/notifications.api', () => {
    it('routes page, recent, unreadCount, markRead, markAllRead, send, module policies, and user preferences', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({ok: true});
        }));

        await notificationsService.page(1, 20);
        await notificationsService.recent(15);
        await notificationsService.unreadCount();
        await notificationsService.markRead(42);
        await notificationsService.markAllRead();
        await notificationsService.send({title: 'Alert', content: 'Check'} as never);
        await notificationsService.listModules();
        await notificationsService.updateModule('SAR', {enabled: true} as never);
        await notificationsService.testModule('SAR');
        await notificationsService.listPreferences();
        await notificationsService.updatePreference('MISSION', {muted: true} as never);

        expect(calls.map(c => `${c.method} ${c.url.replace('http://localhost:8080', '')}`)).toEqual([
            'GET /api/v1/notifications?page=1&size=20',
            'GET /api/v1/notifications?size=15',
            'GET /api/v1/notifications/unread-count',
            'PATCH /api/v1/notifications/42/read',
            'POST /api/v1/notifications/read-all',
            'POST /api/v1/notifications',
            'GET /api/v1/notifications/modules',
            'PUT /api/v1/notifications/modules/SAR',
            'POST /api/v1/notifications/modules/SAR/test',
            'GET /api/v1/notifications/preferences',
            'PUT /api/v1/notifications/preferences/MISSION',
        ]);
    });

    it('propagates 403 when updating restricted module policy', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Forbidden'}, 403)));
        await expect(notificationsService.updateModule('SAR', {} as never)).rejects.toMatchObject({status: 403});
    });
});
