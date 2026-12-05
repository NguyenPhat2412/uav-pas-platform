import {describe, expect, it, vi} from 'vitest';
import {dashboardService} from '@/api/dashboard.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/dashboard.api', () => {
    it('fetches dashboard summary and customer analytics and propagates 401/500 errors', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(json({totalMissions: 5}))
            .mockResolvedValueOnce(json({spentVnd: 1000}))
            .mockResolvedValueOnce(json({message: 'Unauthorized'}, 401));
        vi.stubGlobal('fetch', fetchMock);

        await expect(dashboardService.getSummary()).resolves.toEqual({totalMissions: 5});
        await expect(dashboardService.getCustomerAnalytics()).resolves.toEqual({spentVnd: 1000});
        expect(String(fetchMock.mock.calls[0][0])).toBe('http://localhost:8080/api/v1/dashboard/summary');
        expect(String(fetchMock.mock.calls[1][0])).toBe('http://localhost:8080/api/v1/dashboard/customer-analytics');

        await expect(dashboardService.getSummary()).rejects.toMatchObject({status: 401});
    });
});
