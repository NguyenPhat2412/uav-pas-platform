import {afterEach, describe, expect, it, vi} from 'vitest';
import {fetchPublicSiteInfo, platformSettingsService} from '@/api/platform-settings.api';

describe('api/platform-settings.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('lists, updates, and fetches history for encoded setting keys', async () => {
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

        await platformSettingsService.list();
        await platformSettingsService.update('billing/rate', '250000');
        await platformSettingsService.history('billing/rate');

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/settings',
            'PUT /api/v1/settings/billing%2Frate',
            'GET /api/v1/settings/billing%2Frate/history?limit=50',
        ]);
        expect(JSON.parse(calls[1].body!)).toEqual({configValue: '250000'});
    });

    it('fetchPublicSiteInfo returns response on 200 and falls back to null on failure', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn()
                .mockResolvedValueOnce(Response.json({siteName: 'UAV PAS'}))
                .mockResolvedValueOnce(new Response('err', {status: 503})),
        );

        expect(await fetchPublicSiteInfo()).toEqual({siteName: 'UAV PAS'});
        expect(await fetchPublicSiteInfo()).toBeNull();
    });
});
