// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {dashboardService} from '@/api/dashboard.api';

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('dashboardService', () => {
    it('fetches dashboard summary and customer analytics', async () => {
        const paths: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            paths.push(new URL(String(input)).pathname);
            return json({});
        }));

        await dashboardService.getSummary();
        await dashboardService.getCustomerAnalytics();

        expect(paths).toEqual(['/api/v1/dashboard/summary', '/api/v1/dashboard/customer-analytics']);
    });
});
