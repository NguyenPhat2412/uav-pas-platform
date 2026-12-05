// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {fetchPublicSiteInfo, platformSettingsService} from '@/api/platform-settings.api';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('platform-settings.api', () => {
    it('platformSettingsService calls list, update, and history with limit=50', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname + u.search,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json([]);
        }));

        await platformSettingsService.list();
        await platformSettingsService.update('billing.invoice_due_days', '10');
        await platformSettingsService.history('billing.invoice_due_days');

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/settings', body: undefined},
            {method: 'PUT', path: '/api/v1/settings/billing.invoice_due_days', body: {configValue: '10'}},
            {method: 'GET', path: '/api/v1/settings/billing.invoice_due_days/history?limit=50', body: undefined},
        ]);
    });

    it('fetchPublicSiteInfo returns site info on 200 and falls back to null on error', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({settings: {}})));
        expect(await fetchPublicSiteInfo()).toEqual({settings: {}});

        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'err'}, 500)));
        expect(await fetchPublicSiteInfo()).toBeNull();
    });
});
