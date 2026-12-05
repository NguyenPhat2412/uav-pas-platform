import {afterEach, describe, expect, it, vi} from 'vitest';
import {adminDashboardService} from '@/api/admin-dashboard.api';

describe('api/admin-dashboard.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('requests pending missions, summary, analytics days, and encoded payment statistics date range', async () => {
        const calls: Array<{url: string; method: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({url, method: init.method ?? 'GET'});
                return Response.json({});
            }),
        );

        await adminDashboardService.pendingMissions();
        await adminDashboardService.dashboard();
        await adminDashboardService.analytics(30);
        await adminDashboardService.paymentStatistics('2026-11-01', '2026-11-30');

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/missions?status=PENDING_CONFIRMATION&size=5',
            'GET /api/v1/dashboard/summary',
            'GET /api/v1/dashboard/analytics?days=30',
            'GET /api/v1/billing/admin/statistics?from=2026-11-01&to=2026-11-30',
        ]);
    });

    it('propagates 403 and 500 responses from dashboard endpoints', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(adminDashboardService.paymentStatistics('2026-01-01', '2026-01-31')).rejects.toMatchObject({
            status: 403,
        });

        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Crash'}, {status: 500})));
        await expect(adminDashboardService.dashboard()).rejects.toMatchObject({status: 500});
    });
});
