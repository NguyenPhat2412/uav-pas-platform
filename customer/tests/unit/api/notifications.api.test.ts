// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {notificationsService} from '@/api/notifications.api';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('notificationsService', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-notif';
    });

    it('calls pagination, unreadCount, markRead/markAllRead, send, modules, and preferences routes', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({method: init.method ?? 'GET', path: u.pathname + u.search});
            return json({});
        }));

        await notificationsService.page(1, 20);
        await notificationsService.recent();
        await notificationsService.unreadCount();
        await notificationsService.markRead(42);
        await notificationsService.markAllRead();
        await notificationsService.send({userId: 5, title: 'T', content: 'C', type: 'SYSTEM'});
        await notificationsService.listModules();
        await notificationsService.updateModule('SAR', {enabled: true} as never);
        await notificationsService.testModule('SAR');
        await notificationsService.listPreferences();
        await notificationsService.updatePreference('MISSION', {inAppEnabled: true} as never);

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/notifications?page=1&size=20'},
            {method: 'GET', path: '/api/v1/notifications?size=50'},
            {method: 'GET', path: '/api/v1/notifications/unread-count'},
            {method: 'PATCH', path: '/api/v1/notifications/42/read'},
            {method: 'POST', path: '/api/v1/notifications/read-all'},
            {method: 'POST', path: '/api/v1/notifications'},
            {method: 'GET', path: '/api/v1/notifications/modules'},
            {method: 'PUT', path: '/api/v1/notifications/modules/SAR'},
            {method: 'POST', path: '/api/v1/notifications/modules/SAR/test'},
            {method: 'GET', path: '/api/v1/notifications/preferences'},
            {method: 'PUT', path: '/api/v1/notifications/preferences/MISSION'},
        ]);
    });
});
