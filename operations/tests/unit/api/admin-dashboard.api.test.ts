import {describe, expect, it, vi} from 'vitest';
import {adminDashboardService} from '@/api/admin-dashboard.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/admin-dashboard.api', () => {
    it('fetches pending missions, dashboard summary, and analytics with exact routes and query params', async () => {
        const calls: Array<{url: string; method: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), method: init.method ?? 'GET'});
            return json({ok: true});
        }));

        await adminDashboardService.pendingMissions();
        await adminDashboardService.dashboard();
        await adminDashboardService.analytics(30);

        expect(calls).toEqual([
            {url: 'http://localhost:8080/api/v1/missions?status=PENDING_CONFIRMATION&size=5', method: 'GET'},
            {url: 'http://localhost:8080/api/v1/dashboard/summary', method: 'GET'},
            {url: 'http://localhost:8080/api/v1/dashboard/analytics?days=30', method: 'GET'},
        ]);
    });

    it('propagates 403 and 500 responses as ApiError', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce(json({message: 'Forbidden'}, 403))
            .mockResolvedValueOnce(json({message: 'Server error'}, 500)));

        await expect(adminDashboardService.dashboard()).rejects.toMatchObject({name: 'ApiError', status: 403});
        await expect(adminDashboardService.analytics(7)).rejects.toMatchObject({name: 'ApiError', status: 500});
    });
});
