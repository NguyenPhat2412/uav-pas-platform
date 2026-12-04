import {describe, expect, it, vi} from 'vitest';
import {fetchPublicSiteInfo, platformSettingsService} from '@/api/platform-settings.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/platform-settings.api', () => {
    it('routes list, URL-encoded update/history, and swallows public site-info errors as null', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({ok: true});
        }));

        await platformSettingsService.list();
        await platformSettingsService.update('map.default/zoom', '14');
        await platformSettingsService.history('map.default/zoom');
        await expect(fetchPublicSiteInfo()).resolves.toEqual({ok: true});

        expect(calls).toEqual([
            {url: 'http://localhost:8080/api/v1/settings', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/settings/map.default%2Fzoom', method: 'PUT', body: {configValue: '14'}},
            {url: 'http://localhost:8080/api/v1/settings/map.default%2Fzoom/history?limit=50', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/public/site-info', method: 'GET', body: undefined},
        ]);

        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Down'}, 503)));
        await expect(fetchPublicSiteInfo()).resolves.toBeNull();
    });
});
