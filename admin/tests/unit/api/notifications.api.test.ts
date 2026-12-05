import {afterEach, describe, expect, it, vi} from 'vitest';
import {notificationsService} from '@/api/notifications.api';

describe('api/notifications.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('covers notification pagination, markRead/markAllRead, send, module policies, tests, and user preferences', async () => {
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

        await notificationsService.page(1, 25);
        await notificationsService.recent();
        await notificationsService.unreadCount();
        await notificationsService.markRead(44);
        await notificationsService.markAllRead();
        await notificationsService.send({title: 'Notice', content: 'Body', targetRole: 'ROLE_OPERATOR'} as never);
        await notificationsService.listModules();
        await notificationsService.updateModule('BILLING', {enabled: true, emailEnabled: true} as never);
        await notificationsService.testModule('SAR');
        await notificationsService.listPreferences();
        await notificationsService.updatePreference('MISSION', {inAppEnabled: true} as never);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/notifications?page=1&size=25',
            'GET /api/v1/notifications?size=50',
            'GET /api/v1/notifications/unread-count',
            'PATCH /api/v1/notifications/44/read',
            'POST /api/v1/notifications/read-all',
            'POST /api/v1/notifications',
            'GET /api/v1/notifications/modules',
            'PUT /api/v1/notifications/modules/BILLING',
            'POST /api/v1/notifications/modules/SAR/test',
            'GET /api/v1/notifications/preferences',
            'PUT /api/v1/notifications/preferences/MISSION',
        ]);
        expect(JSON.parse(calls[5].body!)).toMatchObject({title: 'Notice'});
    });

    it('propagates 403 when updating module policy without permission', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(notificationsService.updateModule('SYSTEM', {} as never)).rejects.toMatchObject({status: 403});
    });
});
