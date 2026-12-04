import {describe, expect, test} from 'vitest';
import {dashboardKeys} from '@/shared/hooks/dashboard-query-keys';

describe('shared/hooks/dashboard-query-keys', () => {
    test('builds scoped dashboard keys across admin, operations, and customer portals', () => {
        expect(dashboardKeys.adminSummary(3)).toEqual(['session', 3, 'admin-dashboard']);
        expect(dashboardKeys.adminAnalytics(3, 30)).toEqual(['session', 3, 'admin-dashboard', 'analytics', 30]);
        expect(dashboardKeys.pendingMissions(3)).toEqual(['session', 3, 'admin-pending-missions']);
        expect(dashboardKeys.operationsSummary(3)).toEqual(['session', 3, 'dashboard', 'summary']);
        expect(dashboardKeys.missionBoard(3)).toEqual(['session', 3, 'dashboard', 'missions']);
        expect(dashboardKeys.customerAnalytics(3)).toEqual(['session', 3, 'customer', 'analytics']);
    });
});
