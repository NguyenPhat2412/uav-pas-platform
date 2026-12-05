// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {publicSupportService} from '@/api/support.api';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('publicSupportService', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-sup';
    });

    it('calls discovery, createThread, getThread (with markRead flag), markRead, and sendMessage', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname + u.search,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({visitorToken: 'tok-1'});
        }));

        await publicSupportService.discovery();
        await publicSupportService.createThread({
            fullName: 'An', contactInfo: '0909123456', topic: 'GENERAL_SUPPORT', message: 'Xin chào',
        });
        await publicSupportService.getThread('tok-1');
        await publicSupportService.getThread('tok-1', true);
        await publicSupportService.markRead('tok-1');
        await publicSupportService.sendMessage('tok-1', 'Cần hỗ trợ hóa đơn');

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/public/discovery', body: undefined},
            {
                method: 'POST',
                path: '/api/v1/public/support/threads',
                body: {fullName: 'An', contactInfo: '0909123456', topic: 'GENERAL_SUPPORT', message: 'Xin chào'},
            },
            {method: 'GET', path: '/api/v1/public/support/threads/tok-1?markRead=false', body: undefined},
            {method: 'GET', path: '/api/v1/public/support/threads/tok-1?markRead=true', body: undefined},
            {method: 'POST', path: '/api/v1/public/support/threads/tok-1/read', body: {}},
            {method: 'POST', path: '/api/v1/public/support/threads/tok-1/messages', body: {content: 'Cần hỗ trợ hóa đơn'}},
        ]);
    });
});
