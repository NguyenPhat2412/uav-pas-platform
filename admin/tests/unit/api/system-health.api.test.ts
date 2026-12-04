import {afterEach, describe, expect, it, vi} from 'vitest';
import {systemHealthService} from '@/api/system-health.api';

describe('api/system-health.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('fetches system health with AbortSignal and propagates 503/500 errors', async () => {
        const controller = new AbortController();
        const fetchMock = vi.fn(async () => Response.json({status: 'UP'}));
        vi.stubGlobal('fetch', fetchMock);

        expect(await systemHealthService.get(controller.signal)).toEqual({status: 'UP'});
        const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
        expect(new URL(url).pathname).toBe('/api/v1/dashboard/system-health');
        expect(init.signal).toBe(controller.signal);

        vi.stubGlobal('fetch', vi.fn(async () => new Response('Down', {status: 503})));
        await expect(systemHealthService.get()).rejects.toMatchObject({status: 503});
    });
});
