import {afterEach, describe, expect, it, vi} from 'vitest';
import {dashboardService} from '@/api/dashboard.api';

describe('api/dashboard.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('fetches dashboard summary and customer analytics with signal', async () => {
        const calls: Array<{url: string; method: string; signal?: AbortSignal | null}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({url, method: init.method ?? 'GET', signal: init.signal});
                return Response.json({totalMissions: 12});
            }),
        );

        const controller = new AbortController();
        await dashboardService.getSummary();
        await dashboardService.getCustomerAnalytics(controller.signal);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
            'GET /api/v1/dashboard/summary',
            'GET /api/v1/dashboard/customer-analytics',
        ]);
        expect(calls[1].signal).toBe(controller.signal);
    });

    it('propagates 500 server error', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Down'}, {status: 500})));
        await expect(dashboardService.getSummary()).rejects.toMatchObject({status: 500});
    });
});
