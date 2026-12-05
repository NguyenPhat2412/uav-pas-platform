// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {adminDashboardService} from '@/api/admin-dashboard.api';

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('adminDashboardService', () => {
    it('fetches pendingMissions, dashboard summary, and analytics(days)', async () => {
        const paths: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const u = new URL(String(input));
            paths.push(u.pathname + u.search);
            return json({});
        }));

        await adminDashboardService.pendingMissions();
        await adminDashboardService.dashboard();
        await adminDashboardService.analytics(30);

        expect(paths).toEqual([
            '/api/v1/missions?status=PENDING_CONFIRMATION&size=5',
            '/api/v1/dashboard/summary',
            '/api/v1/dashboard/analytics?days=30',
        ]);
    });
});
