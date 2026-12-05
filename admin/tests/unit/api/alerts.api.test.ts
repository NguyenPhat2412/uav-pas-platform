import {afterEach, describe, expect, it, vi} from 'vitest';
import {alertsService} from '@/api/alerts.api';

describe('api/alerts.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('fetches current admin alerts and forwards AbortSignal', async () => {
        const controller = new AbortController();
        const fetchMock = vi.fn(async () => Response.json({totalCritical: 2, items: []}));
        vi.stubGlobal('fetch', fetchMock);

        const res = await alertsService.current(controller.signal);
        expect(res).toEqual({totalCritical: 2, items: []});
        const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
        expect(new URL(url).pathname).toBe('/api/v1/admin/alerts');
        expect(init.method).toBe('GET');
        expect(init.signal).toBe(controller.signal);
    });

    it('rejects with ApiError on 403 and 500', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Denied'}, {status: 403})));
        await expect(alertsService.current()).rejects.toMatchObject({status: 403});

        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Server error'}, {status: 500})));
        await expect(alertsService.current()).rejects.toMatchObject({status: 500});
    });
});
