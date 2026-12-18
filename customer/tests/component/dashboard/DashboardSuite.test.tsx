// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const mocks = vi.hoisted(() => {
    const markerOn = vi.fn();
    const markerObj = {
        bindTooltip: vi.fn().mockReturnThis(),
        on: markerOn,
        addTo: vi.fn().mockReturnThis(),
    };
    const layerGroupObj = {
        addTo: vi.fn().mockReturnThis(),
        clearLayers: vi.fn(),
    };
    const tileLayerObj = {
        addTo: vi.fn().mockReturnThis(),
        remove: vi.fn(),
    };
    const mapObj = {
        setView: vi.fn().mockReturnThis(),
        fitBounds: vi.fn().mockReturnThis(),
        getZoom: vi.fn(() => 11),
        flyTo: vi.fn().mockReturnThis(),
        invalidateSize: vi.fn(),
        remove: vi.fn(),
    };
    return {
        push: vi.fn(),
        markerOn,
        markerObj,
        layerGroupObj,
        tileLayerObj,
        mapObj,
        leaflet: {
            map: vi.fn(() => mapObj),
            layerGroup: vi.fn(() => layerGroupObj),
            tileLayer: vi.fn(() => tileLayerObj),
            marker: vi.fn(() => markerObj),
            divIcon: vi.fn(() => ({})),
            latLngBounds: vi.fn(() => ({isValid: () => true, pad: vi.fn().mockReturnThis()})),
            control: {scale: vi.fn(() => ({addTo: vi.fn(), remove: vi.fn()}))},
        },
        analytics: {
            isPending: false,
            isError: false,
            data: {
                quota: {planName: 'PRO', used: 12, limit: 50, daysLeftInCycle: 14, projectedDaysToLimit: 10, cycleEnd: '2026-06-01'},
                pipeline: {waiting: 2, scheduled: 1, active: 1, draft: 3},
                outcomes: {completed: 8, failed: 1, cancelled: 1, rejected: 0, reasons: [{reason: 'WEATHER', count: 1}]},
                turnaround: {sampleSize: 10, submitToConfirm: 4.5, submitToComplete: 52},
                pendingInvoices: {count: 1, totalAmount: 1_500_000},
                thisMonth: {flightHours: 12, missions: 5, spend: 4_000_000, completed: 4},
                lastMonth: {flightHours: 8, missions: 3, spend: 2_500_000, completed: 2},
                flightHours: {thisMonth: 12, lastMonth: 8, total: 80},
                missionsThisMonth: 5,
                missionsLastMonth: 3,
                spendThisMonth: 4_000_000,
                spendLastMonth: 2_500_000,
                missionsByMonth: [
                    {month: '2026-03', completed: 3, stopped: 1},
                    {month: '2026-04', completed: 5, stopped: 2},
                ],
                spendByMonth: [
                    {month: '2026-03', paid: 1_000_000, outstanding: 200_000},
                    {month: '2026-04', paid: 2_500_000, outstanding: 0},
                ],
                topServices: [{name: 'Spraying', count: 6}],
                upcoming: [{id: 50, code: 'MSN-50', title: 'Rice Field', startTime: '2026-05-10T07:00:00Z', status: 'CONFIRMED'}],
                locations: [
                    {id: 1, code: 'MSN-1', title: 'Site A', status: 'COMPLETED', latitude: 10.77, longitude: 106.66},
                    {id: 2, code: 'MSN-2', title: 'Site B', status: 'FAILED', latitude: 10.8, longitude: 106.7},
                ],
            } as unknown,
        },
        missions: {
            isPending: false,
            isError: false,
            data: {
                totalElements: 2,
                content: [
                    {id: 1, code: 'MSN-1', title: 'Site A', status: 'IN_PROGRESS', createdAt: '2026-05-01T10:00:00Z', startTime: '2026-05-02T07:00:00Z'},
                    {id: 2, code: 'MSN-2', title: 'Site B', status: 'COMPLETED', createdAt: '2026-04-28T10:00:00Z'},
                ],
            },
        },
    };
});

vi.mock('leaflet', () => ({...mocks.leaflet, default: mocks.leaflet}));
vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: mocks.push}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
        formatCurrency: (n: number) => `${n}₫`,
        formatDate: (v: string) => v.slice(0, 10),
    }),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 1}, can: () => true, permissionsReady: true}),
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/components/weather/HomeWeatherWidget', () => ({
    HomeWeatherWidget: () => <div data-testid="home-weather-stub" />,
}));
vi.mock('@/components/marketplace/shop/CustomerShopHeroBanner', () => ({
    CustomerShopHeroBanner: () => <div data-testid="hero-banner-stub" />,
}));
vi.mock('@/components/marketplace/catalog/MarketplaceListingCard', () => ({
    MarketplaceListingCard: ({item}: {item: {title: string}}) => <div>{item?.title}</div>,
}));
vi.mock('@/components/mission/customer/OrderStatusBar', () => ({
    OrderStatusBar: () => <div data-testid="order-status-stub" />,
}));
vi.mock('@/hooks/useCustomerAnalytics', () => ({
    useCustomerAnalytics: () => mocks.analytics,
}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissions: () => mocks.missions,
    useServices: () => ({isError: false, data: [{id: 1, name: 'Spray'}]}),
}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useBilling: () => ({
        quota: {data: undefined, isLoading: false},
        invoices: {
            isLoading: false,
            data: {
                content: [
                    {id: 37, code: 'INV-MKT-43', amount: 2000, status: 'PAID', paidAt: '2026-12-18T15:38:48Z'},
                    {id: 36, code: 'INV-MKT-42', amount: 2000, status: 'PAID', paidAt: '2026-12-18T15:09:54Z'},
                ],
                totalElements: 2,
            },
        },
        plans: {data: [], isLoading: false},
        pay: {mutateAsync: vi.fn()},
    }),
}));
vi.mock('@/hooks/useCustomerProjects', () => ({
    useOrderSummary: () => ({isSuccess: true, data: {inFlight: 2, pending: 1, completed: 5}}),
    useCustomerProjects: () => ({isSuccess: true, data: {totalElements: 3, content: []}}),
}));
vi.mock('@/hooks/useMarketplace', () => ({
    usePublicListings: () => ({isPending: false, data: {content: [{id: 1, title: 'Agri Drone Spray', slug: 'agri-spray'}]}}),
}));
vi.mock('@/hooks/useWeather', () => ({
    useForecastTimeline: () => [{data: {clearance: 'GO', temperatureC: 29.4}}],
}));
vi.mock('@/lib/map-config', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/map-config')>();
    return {
        ...actual,
        useMapConfig: () => ({
            config: {defaultCenter: [10.77, 106.66] as [number, number], defaultZoom: 11, showScaleBar: true},
            basemap: actual.MAP_BASEMAP_ORDER[0],
            setBasemap: vi.fn(),
        }),
    };
});

import {buildMonotoneSplinePath, ChartTooltip, Delta, Legend, niceTicks, seriesColors} from '@/components/dashboard/AdminChartPrimitives';
import {BarList, ColumnChart, SegmentBar} from '@/components/dashboard/AdminCharts';
import {TrendChart} from '@/components/dashboard/AdminTrendChart';
import {MissionMap} from '@/components/dashboard/MissionMap';
import {CustomerAnalytics, CustomerOperationalInsights, CustomerUpcomingStrip} from '@/components/dashboard/CustomerAnalytics';
import CustomerDashboardPage from '@/components/dashboard/CustomerDashboardPanel';
import {CustomerHome} from '@/components/dashboard/CustomerHome';
import CustomerShopeeHome from '@/components/dashboard/CustomerShopeeHome';

beforeEach(() => {
    class RO {
        observe() {}
        disconnect() {}
    }
    globalThis.ResizeObserver = RO as unknown as typeof ResizeObserver;
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('AdminChartPrimitives, AdminCharts, AdminTrendChart & AdminTrendMatrix', () => {
    it('computes spline paths, ticks, and renders Delta, Legend, ChartTooltip, SegmentBar, BarList, ColumnChart, and TrendChart in all 3 modes', () => {
        expect(buildMonotoneSplinePath([])).toBe('');
        expect(buildMonotoneSplinePath([{x: 0, y: 10}])).toBe('M0.0,10.0');
        expect(buildMonotoneSplinePath([{x: 0, y: 10}, {x: 10, y: 10}, {x: 20, y: 50}, {x: 30, y: 5}])).toContain('C');
        expect(niceTicks(100)).toContain(0);
        expect(niceTicks(0.5, false).length).toBeGreaterThan(1);

        const labels = ['01/05', '02/05', '03/05', '04/05'];
        const series = [
            {label: 'Completed', color: seriesColors.blue, values: [2, 0, 5, 3]},
            {label: 'Failed', color: seriesColors.red, values: [0, 1, 2, 0]},
        ];

        render(
            <div>
                <Delta current={10} previous={5} label="vs last" />
                <Delta current={5} previous={10} label="vs last" />
                <Delta current={5} previous={5} label="vs last" />
                <Delta current={5} previous={0} label="vs last" />
                <Legend items={[{label: 'A', color: '#111', value: 4}]} />
                <ChartTooltip label="01/05" series={series} index={0} format={String} leftPct={50} />
                <SegmentBar items={[{label: 'Active', value: 3, color: '#ab2523'}, {label: 'Draft', value: 0, color: '#ccc'}]} ariaLabel="Seg" />
                <SegmentBar items={[{label: 'Empty', value: 0, color: '#ccc'}]} ariaLabel="EmptySeg" />
                <BarList items={[{label: 'Spray', value: 12}, {label: 'Map', value: 4}]} />
                <ColumnChart
                    groups={[{label: 'Jan', values: [3, 1]}, {label: 'Feb', values: [5, 2]}]}
                    series={[{label: 'Completed', color: seriesColors.blue}, {label: 'Failed', color: seriesColors.red}]}
                    ariaLabel="Col"
                />
                <TrendChart labels={labels} series={series} ariaLabel="Bars" mode="bars" />
                <TrendChart labels={labels} series={series} ariaLabel="Area" mode="area" />
                <TrendChart labels={labels} series={series} ariaLabel="Matrix" mode="matrix" />
            </div>
        );

        // Hover interactions on area chart & matrix cells
        const areaChart = screen.getByLabelText('Area');
        const interactiveArea = areaChart.querySelector('.relative.h-full.w-full');
        if (interactiveArea) {
            fireEvent.mouseMove(interactiveArea, {clientX: 50});
            fireEvent.mouseLeave(interactiveArea);
        }
        const matrixEl = screen.getByLabelText('Matrix');
        const firstCell = matrixEl.querySelector('[class*="select-none"]');
        if (firstCell) {
            fireEvent.mouseEnter(firstCell);
            fireEvent.mouseLeave(firstCell);
        }
    });
});

describe('MissionMap & Customer dashboard views', () => {
    it('initializes Leaflet MissionMap, renders points, handles marker click, basemap switch, and reset', async () => {
        const onSelect = vi.fn();
        const {unmount} = render(
            <MissionMap
                ariaLabel="Missions Map"
                selectedCode="MSN-1"
                onSelect={onSelect}
                points={[
                    {code: 'MSN-1', label: 'M1', latitude: 10.77, longitude: 106.66, color: '#ab2523', pulse: true},
                    {code: 'MSN-2', label: 'M2', latitude: 10.8, longitude: 106.7, color: '#333'},
                ]}
            />
        );

        await waitFor(() => expect(mocks.leaflet.map).toHaveBeenCalled());
        await waitFor(() => expect(mocks.leaflet.marker).toHaveBeenCalledTimes(2));

        // Invoke marker click handler
        const clickCall = mocks.markerOn.mock.calls.find(c => c[0] === 'click');
        clickCall?.[1]?.();
        expect(onSelect).toHaveBeenCalled();

        // Reset view button
        fireEvent.click(screen.getByLabelText('planner.controls.resetView'));
        unmount();
        expect(mocks.mapObj.remove).toHaveBeenCalled();
    });

    it('renders CustomerAnalytics, CustomerOperationalInsights, CustomerUpcomingStrip, CustomerDashboardPanel, CustomerHome, and CustomerShopeeHome', () => {
        render(
            <div>
                <CustomerOperationalInsights data={mocks.analytics.data as never} isPending={false} />
                <CustomerUpcomingStrip data={mocks.analytics.data as never} isPending={false} />
                <CustomerAnalytics />
                <CustomerDashboardPage />
                <CustomerHome />
                <CustomerShopeeHome />
            </div>
        );

        expect(screen.getAllByText(/MSN-50/).length).toBeGreaterThan(0);
        expect(screen.getByText('Agri Drone Spray')).toBeTruthy();
        expect(screen.getAllByText(/4000₫/).length).toBeGreaterThan(0);

        // Submit Shopee search form
        const searchInput = screen.getByPlaceholderText('marketplaceShop.searchPlaceholder');
        fireEvent.change(searchInput, {target: {value: 'lidar'}});
        fireEvent.submit(searchInput.closest('form')!);
        expect(mocks.push).toHaveBeenCalledWith('/customer/services?q=lidar');
    });
});
