// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Dashboard} from '@/components/dashboard/overview/AdminDashboard';
import {AdminHome} from '@/components/dashboard/overview/AdminHome';
import {AdminMonitoringCard} from '@/components/dashboard/overview/AdminMonitoringCard';
import {AdminAnalytics} from '@/components/dashboard/analytics/AdminAnalytics';
import {MissionMap} from '@/components/dashboard/overview/MissionMap';

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: vi.fn(), replace: vi.fn()}),
    usePathname: () => '/admin/dashboard',
}));
vi.mock('next/dynamic', () => ({
    default: () => {
        return function DynamicStub(props: {points: Array<{code: string; latitude: number; longitude: number; color: string; label: string}>; ariaLabel: string; selectedCode?: string | null; onSelect?: (code: string) => void}) {
            return <MissionMap {...props} />;
        };
    },
}));
vi.mock('leaflet', () => {
    const makeLayer = () => ({
        addTo: vi.fn().mockReturnThis(),
        remove: vi.fn(),
        clearLayers: vi.fn(),
    });
    const makeMarker = () => {
        const handlers: Record<string, () => void> = {};
        return {
            bindTooltip: vi.fn().mockReturnThis(),
            on: vi.fn((ev: string, fn: () => void) => {
                handlers[ev] = fn;
                return this;
            }),
            addTo: vi.fn().mockReturnThis(),
            _fire: (ev: string) => handlers[ev]?.(),
        };
    };
    const api = {
        map: vi.fn(() => ({
            setView: vi.fn().mockReturnThis(),
            invalidateSize: vi.fn(),
            remove: vi.fn(),
            fitBounds: vi.fn(),
            flyTo: vi.fn(),
            getZoom: vi.fn(() => 10),
        })),
        layerGroup: vi.fn(() => makeLayer()),
        tileLayer: vi.fn(() => makeLayer()),
        marker: vi.fn(() => makeMarker()),
        divIcon: vi.fn((opts: unknown) => opts),
        latLngBounds: vi.fn(() => ({pad: vi.fn().mockReturnThis()})),
        control: {scale: vi.fn(() => ({addTo: vi.fn().mockReturnThis(), remove: vi.fn()}))},
    };
    return {default: api, ...api};
});
vi.mock('@/components/weather/HomeWeatherWidget', () => ({
    HomeWeatherWidget: () => <div data-testid="home-weather-widget" />,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, username: 'admin1', role: 'ROLE_ADMIN'},
        isAuthenticated: true,
        permissionsReady: true,
        can: () => true,
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatDate: (v: string) => v,
        formatNumber: (v: number) => String(v),
    }),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const ANALYTICS_DATA = {
    from: '2026-01-01',
    to: '2026-01-30',
    current: {completedMissions: 45, successRate: 92, flightHours: 120, revenue: 50_000_000, newUsers: 12},
    previous: {completedMissions: 38, successRate: 88, flightHours: 100, revenue: 40_000_000, newUsers: 10},
    daily: [
        {date: '2026-01-01', completed: 5, failed: 1},
        {date: '2026-01-02', completed: 8, failed: 0},
        {date: '2026-01-03', completed: 12, failed: 2},
        {date: '2026-01-04', completed: 6, failed: 0},
    ],
    statusBreakdown: {COMPLETED: 45, IN_PROGRESS: 5, FAILED: 3, PENDING_CONFIRMATION: 2},
    flightHoursByStation: [{name: 'Station Can Tho', value: 80}, {name: '—', value: 40}],
    fleet: {AVAILABLE: 7, IN_USE: 2, MAINTENANCE: 1},
    revenueByMonth: [
        {month: '2025-11', paid: 30_000_000, outstanding: 5_000_000},
        {month: '2025-12', paid: 45_000_000, outstanding: 2_000_000},
        {month: '2026-01', paid: 50_000_000, outstanding: 3_000_000},
    ],
    quotaWarnings: [
        {userId: 9, username: 'farm1', planName: 'PRO', used: 9, limit: 10, percent: 90},
    ],
    webhooks: [{name: 'ERP Hook', success: 95, failed: 5}],
    missionLocations: [
        {code: 'MSN-1', status: 'IN_PROGRESS', latitude: 10.76, longitude: 106.66},
        {code: 'MSN-2', status: 'COMPLETED', latitude: 10.82, longitude: 106.71},
    ],
    alerts: [],
};

const PAYMENT_STATS = {
    from: '2026-01-01',
    to: '2026-01-30',
    period: {
        collected: 50_000_000, issued: 60_000_000, issuedCount: 20, collectionRate: 83,
        avgDaysToPay: 4, refunded: 1_000_000, payingCustomers: 14, averageInvoice: 3_000_000,
    },
    previous: {collected: 40_000_000, collectionRate: 78, avgDaysToPay: 6},
    outstanding: {pendingAmount: 9_000_000, pendingCount: 4, overdueAmount: 2_000_000, overdueCount: 1},
    review: {pendingCount: 2, pendingAmount: 1_500_000, refundedCount: 1, refundedAmount: 1_000_000, mismatchCount: 0, unmatchedCount: 1},
    monthly: [
        {month: '2025-12', issued: 45_000_000, collected: 40_000_000, refunded: 0},
        {month: '2026-01', issued: 60_000_000, collected: 50_000_000, refunded: 1_000_000},
    ],
    byGateway: [{key: 'VIETQR', count: 15, amount: 45_000_000}],
    bySource: [{key: 'SUBSCRIPTION', count: 10, amount: 30_000_000}],
    byPlan: [{key: 'PRO', count: 12, amount: 36_000_000}],
    byStatus: [{key: 'PAID', count: 16, amount: 50_000_000}, {key: 'PENDING', count: 4, amount: 10_000_000}],
    aging: [{key: '0_7', count: 3, amount: 7_000_000}],
    topCustomers: [{userId: 9, name: 'Farm Alpha', paidCount: 6, paid: 18_000_000, outstanding: 2_000_000}],
};

describe('Dashboard & Analytics Components Suite', () => {
    let qc: QueryClient;
    const renderQ = (ui: ReactNode) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        localStorage.setItem('uav_admin_recent_pages', JSON.stringify(['/admin/users', '/admin/invoices']));
        class ResizeObserverMock {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
        vi.stubGlobal('ResizeObserver', ResizeObserverMock);

        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('/statistics')) return json(PAYMENT_STATS);
            if (path.includes('/analytics')) return json(ANALYTICS_DATA);
            if (path.includes('/system-health')) {
                return json({
                    status: 'UP',
                    components: [{key: 'db', status: 'UP', latencyMs: 12}],
                });
            }
            if (path.includes('/telemetry')) {
                return json([{uavId: 1, stale: false, ageSeconds: 3, batteryPct: 20}]);
            }
            if (path.includes('/sar')) {
                return json([{id: 1, sarStatus: 'TARGET_LOCATED'}]);
            }
            if (path.includes('/alerts')) {
                return json({
                    critical: 1, warning: 1,
                    items: [{id: 'al-1', severity: 'CRITICAL', title: 'Alert', message: 'Low bat', href: '/admin/alerts', category: 'SYSTEM'}],
                });
            }
            if (path.includes('/dashboard/summary') || path.includes('/dashboard/overview')) {
                return json({
                    totalUsers: 50, activeUsers: 42, totalMissions: 120, activeMissions: 6,
                    totalUavs: 10, availableUavs: 7, maintenanceUavs: 1,
                });
            }
            if (path.includes('/audit')) {
                return json({content: [{id: 1, action: 'LOGIN', entityType: 'USER', actorUsername: 'admin1', createdAt: '2026-01-01T00:00:00Z'}], totalElements: 1});
            }
            if (path.includes('/missions')) {
                return json({content: [{id: 1, code: 'M-1', title: 'Pending Mission', startTime: '2026-03-01T10:00:00Z'}], totalElements: 1});
            }
            if (path.includes('/map-config')) {
                return json({defaultCenter: [10.76, 106.66], defaultZoom: 11, showScaleBar: true});
            }
            return json({});
        }));
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('AdminHome & AdminMonitoringCard render live signals, pending missions, alerts, and recent pages', async () => {
        renderQ(
            <div>
                <AdminHome />
                <AdminMonitoringCard fleet={{totalUavs: 10, availableUavs: 7, maintenanceUavs: 1}} summaryLoaded />
            </div>,
        );

        await waitFor(() => expect(screen.getByText('Pending Mission')).toBeTruthy());
        await waitFor(() => expect(screen.getByText('admin.health.component.db')).toBeTruthy());
        await waitFor(() => expect(screen.getByText('adminCommerce.payments.title')).toBeTruthy());
        expect(screen.getByTestId('home-weather-widget')).toBeTruthy();
        expect(screen.getByText('admin.dashboard.status.lowBattery')).toBeTruthy();
    });

    it('AdminAnalytics, AdminPaymentStatistics, AdminAnalyticsMapSection, MissionMap, and all AdminCharts modes render and interact', async () => {
        renderQ(<AdminAnalytics />);

        await waitFor(() => expect(screen.getAllByText('MSN-1').length).toBeGreaterThan(0));
        await waitFor(() => expect(screen.getByText('Farm Alpha')).toBeTruthy());

        // Switch range 7d / 90d
        fireEvent.click(screen.getByRole('button', {name: 'admin.analytics.days:count=7'}));
        fireEvent.click(screen.getByRole('button', {name: 'admin.analytics.days:count=30'}));

        // Switch TrendChart view modes: area & matrix (exercises AdminTrendChart & AdminTrendMatrix)
        fireEvent.click(screen.getByRole('button', {name: 'admin.analytics.viewArea'}));
        fireEvent.click(screen.getByRole('button', {name: 'admin.analytics.viewMatrix'}));
        fireEvent.click(screen.getByRole('button', {name: 'admin.analytics.viewBars'}));

        // Filter map points & select a mission marker in aside + reset map view
        fireEvent.click(screen.getByRole('button', {name: /admin\.analytics\.status\.active/}));
        fireEvent.click(screen.getByRole('button', {name: /Tất cả/}));
        fireEvent.click(screen.getByRole('button', {name: /MSN-2/}));
        const resetBtn = screen.queryByRole('button', {name: 'planner.controls.resetView'});
        if (resetBtn) fireEvent.click(resetBtn);
    });

    it('Dashboard renders overview page cleanly', async () => {
        renderQ(<Dashboard />);
        await waitFor(() => expect(screen.getByText('admin.dashboard.cards.users')).toBeTruthy());
    });
});
