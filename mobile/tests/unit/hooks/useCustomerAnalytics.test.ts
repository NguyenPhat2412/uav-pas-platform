import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {dashboardService} from '@/api/dashboard.api';
import {useCustomerAnalytics, useDashboardSummary} from '@/hooks/useCustomerAnalytics';
import {useAuth} from '@/providers/AuthContext';
import type {CustomerAnalytics, DashboardSummary} from '@/shared/types/dashboard.types';
import {cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/dashboard.api', () => ({
    dashboardService: {
        customerAnalytics: vi.fn(),
        summary: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useCustomerAnalytics & useDashboardSummary', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useCustomerAnalytics requires permissionsReady and MISSION_VIEW', async () => {
        const analytics = {totalMissions: 12} as unknown as CustomerAnalytics;
        vi.mocked(dashboardService.customerAnalytics).mockResolvedValue(analytics);

        vi.mocked(useAuth).mockReturnValue({
            user: {id: 2},
            permissionsReady: false,
            can: () => true,
        } as unknown as ReturnType<typeof useAuth>);
        const blocked = await renderHook(() => useCustomerAnalytics());
        expect(blocked.result.current.fetchStatus).toBe('idle');

        vi.mocked(useAuth).mockReturnValue({
            user: {id: 2},
            permissionsReady: true,
            can: (p: string) => p === 'MISSION_VIEW',
        } as unknown as ReturnType<typeof useAuth>);
        const allowed = await renderHook(() => useCustomerAnalytics());
        await waitFor(() => {
            expect(allowed.result.current.data).toEqual(analytics);
        });
    });

    test('useDashboardSummary requires permissionsReady and DASHBOARD_VIEW', async () => {
        const summary = {activeUavs: 8} as unknown as DashboardSummary;
        vi.mocked(dashboardService.summary).mockResolvedValue(summary);

        vi.mocked(useAuth).mockReturnValue({
            user: {id: 2},
            permissionsReady: true,
            can: (p: string) => p === 'DASHBOARD_VIEW',
        } as unknown as ReturnType<typeof useAuth>);

        const {result} = await renderHook(() => useDashboardSummary());
        await waitFor(() => {
            expect(result.current.data).toEqual(summary);
        });
        expect(dashboardService.summary).toHaveBeenCalledTimes(1);
    });
});
