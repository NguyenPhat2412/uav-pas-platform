// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {WeatherAssessment} from '@/types/weather.types';

const sampleAssessment: WeatherAssessment = {
    clearance: 'CAUTION',
    safetyScore: 76,
    evaluatedTime: '2026-05-01T10:00:00Z',
    forecast: true,
    fromCache: true,
    provider: 'OPEN_METEO',
    weatherCode: 61,
    temperatureC: 28.5,
    humidityPct: 78,
    windSpeed10mMs: 5.2,
    windSpeed80mMs: 9.8,
    windSpeed120mMs: 11.4,
    windGustsMs: 13.0,
    windDirectionDeg: 145,
    effectiveMaxWindMs: 9.0,
    visibilityMeters: 6500,
    precipitationMm: 1.5,
    precipitationProbabilityPct: 60,
    kpIndex: 3.1,
    batteryDrainMultiplier: 1.12,
    reasonCodes: ['WIND_CAUTION', 'RAIN_NO_GO'],
    recommendedWindows: [
        {startTime: '2026-05-01T14:00:00Z', clearance: 'GO', safetyScore: 92, windSpeed80mMs: 4.1},
    ],
};

const mocks = vi.hoisted(() => {
    const markerEl = document.createElement('div');
    const markerOn = vi.fn();
    const mapOn = vi.fn();
    const markerObj = {
        on: markerOn.mockReturnThis(),
        addTo: vi.fn().mockReturnThis(),
        getElement: vi.fn(() => markerEl),
    };
    const circleMarkerObj = {
        addTo: vi.fn().mockReturnThis(),
        setLatLng: vi.fn().mockReturnThis(),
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
        on: mapOn.mockReturnThis(),
        getBounds: vi.fn(() => ({pad: vi.fn(() => ({contains: vi.fn(() => false)}))})),
        panTo: vi.fn(),
        invalidateSize: vi.fn(),
        remove: vi.fn(),
    };
    return {
        markerOn,
        mapOn,
        mapObj,
        leaflet: {
            map: vi.fn(() => mapObj),
            layerGroup: vi.fn(() => layerGroupObj),
            tileLayer: vi.fn(() => tileLayerObj),
            marker: vi.fn(() => markerObj),
            circleMarker: vi.fn(() => circleMarkerObj),
            divIcon: vi.fn(() => ({})),
            latLngBounds: vi.fn(() => ({pad: vi.fn().mockReturnThis()})),
            DomEvent: {stopPropagation: vi.fn()},
        },
        forecastData: null as WeatherAssessment | null,
        forecastPending: false,
        forecastError: false,
    };
});

vi.mock('leaflet', () => ({...mocks.leaflet, default: mocks.leaflet}));
vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
        formatDate: (v: Date | string) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 16)),
    }),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 1, role: 'ROLE_ADMIN'}, can: () => true, permissionsReady: true}),
}));
vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: ReactNode}) => <div data-testid="admin-page">{children}</div>,
}));
vi.mock('@/components/layout/OperationsPage', () => ({
    OperationsPage: ({children}: {children: ReactNode}) => <div data-testid="ops-page">{children}</div>,
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <div data-testid="cust-guard">{children}</div>,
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
vi.mock('@/hooks/useWeather', () => ({
    useForecastAssessment: () => ({
        data: mocks.forecastData,
        isPending: mocks.forecastPending,
        isError: mocks.forecastError,
    }),
    useForecastMany: (queries: unknown[]) => queries.map(() => ({data: sampleAssessment, isPending: false})),
    useForecastTimeline: (_pt: unknown, times: unknown[]) => times.map(() => ({data: sampleAssessment, isPending: false})),
    useStationsWeather: () => ({
        isPending: false,
        data: [
            {stationId: 1, code: 'ST-01', name: 'Station HCM', latitude: 10.77, longitude: 106.66, assessment: sampleAssessment},
        ],
    }),
}));

import {FlightWeatherWorkspace} from '@/components/weather/FlightWeatherWorkspace';
import {HomeWeatherWidget} from '@/components/weather/HomeWeatherWidget';
import {MissionWeatherAdvisor} from '@/components/weather/MissionWeatherAdvisor';
import {PreflightWeatherCard} from '@/components/weather/PreflightWeatherCard';
import {WeatherBackdrop} from '@/components/weather/WeatherBackdrop';
import {WeatherIcon} from '@/components/weather/WeatherIcon';
import {AdminWeatherPage, CustomerWeatherPage, OperationsWeatherPage} from '@/components/weather/WeatherPortalPages';

beforeEach(() => {
    class RO {
        observe() {}
        disconnect() {}
    }
    globalThis.ResizeObserver = RO as unknown as typeof ResizeObserver;
    mocks.forecastData = sampleAssessment;
    mocks.forecastPending = false;
    mocks.forecastError = false;
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('WeatherBackdrop, WeatherIcon, PreflightWeatherCard & MissionWeatherAdvisor', () => {
    it('renders all WeatherBackdrop sky effects and WeatherIcon conditions (day and night)', () => {
        const effects = ['sun', 'stars', 'clouds', 'fog', 'drizzle', 'rain', 'storm', 'snow'] as const;
        const conditions = ['clear', 'partly', 'cloudy', 'fog', 'drizzle', 'rain', 'showers', 'thunder', 'snow', 'unknown'] as const;
        render(
            <div>
                {effects.map(effect => <WeatherBackdrop key={effect} effect={effect} dark={effect === 'stars' || effect === 'storm'} />)}
                {conditions.map(c => (
                    <span key={c}>
                        <WeatherIcon condition={c} night={false} />
                        <WeatherIcon condition={c} night={true} />
                    </span>
                ))}
            </div>
        );
        expect(document.querySelectorAll('svg').length).toBeGreaterThan(10);
    });

    it('renders PreflightWeatherCard across empty, loading, error, UNAVAILABLE, and full CAUTION states + MissionWeatherAdvisor', () => {
        const onChange = vi.fn();
        render(
            <div>
                <PreflightWeatherCard assessment={null} isPending />
                <PreflightWeatherCard assessment={null} isError />
                <PreflightWeatherCard assessment={null} emptyMessage="Pick site" />
                <PreflightWeatherCard assessment={{...sampleAssessment, clearance: 'UNAVAILABLE', reasonCodes: ['OUT_OF_RANGE']}} />
                <MissionWeatherAdvisor
                    form={{latitude: 10.77, longitude: 106.66, startTime: '2026-05-01T10:00', expectedEndTime: '2026-05-01T12:00', requestedDate: '2026-05-01', serviceId: 1}}
                    onChange={onChange}
                />
            </div>
        );

        expect(screen.getByText('Pick site')).toBeTruthy();
        const selectBtn = screen.getByRole('button', {name: 'weather.preflight.useWindow'});
        fireEvent.click(selectBtn);
        expect(onChange).toHaveBeenCalledTimes(1);
    });
});

describe('HomeWeatherWidget, FlightWeatherWorkspace, WeatherPointMap & WeatherPortalPages', () => {
    it('navigates days and hour slots in HomeWeatherWidget', () => {
        render(<HomeWeatherWidget detailsHref="/customer/weather" />);
        const buttons = screen.getAllByRole('button');
        // Click prev/next day & quick day buttons & hour slots
        for (const btn of buttons.slice(0, 6)) {
            if (!(btn as HTMLButtonElement).disabled) fireEvent.click(btn);
        }
        expect(screen.getByRole('link')).toBeTruthy();
    });

    it('exercises FlightWeatherWorkspace with stations, presets, geolocation, date/hour selection, and WeatherPointMap clicks', async () => {
        const getCurrentPosition = vi.fn((ok: PositionCallback) =>
            ok({coords: {latitude: 16.05, longitude: 108.2}} as GeolocationPosition)
        );
        Object.defineProperty(navigator, 'geolocation', {
            configurable: true,
            value: {getCurrentPosition},
        });

        render(<FlightWeatherWorkspace showStations />);
        await waitFor(() => expect(mocks.leaflet.map).toHaveBeenCalled());

        // Trigger map click & marker click
        const mapClick = mocks.mapOn.mock.calls.find(c => c[0] === 'click');
        mapClick?.[1]?.({latlng: {lat: 11.0, lng: 107.0}});
        const markerClick = mocks.markerOn.mock.calls.find(c => c[0] === 'click');
        markerClick?.[1]?.({});

        // Click station & preset buttons + geolocation + day/hour controls
        fireEvent.click(screen.getByText(/Station HCM/));
        fireEvent.click(screen.getByText('weather.workspace.presets.hanoi'));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.prevDay'}));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.nextDay'}));
        fireEvent.click(screen.getAllByText('weather.workspace.tomorrowDay')[0]);
        fireEvent.click(screen.getByText('weather.workspace.times.custom'));
        fireEvent.click(screen.getByRole('button', {name: 'weather.preflight.useWindow'}));
        fireEvent.click(screen.getByRole('button', {name: /myLocation/i}));
        expect(getCurrentPosition).toHaveBeenCalled();

        // Trigger geolocation error branch too
        getCurrentPosition.mockImplementationOnce((_ok, err) => err?.({} as GeolocationPositionError));
        fireEvent.click(screen.getByRole('button', {name: /myLocation/i}));

        // Change date & datetime inputs if present
        const dateInputs = document.querySelectorAll('input[type="date"], input[type="datetime-local"]');
        dateInputs.forEach(inp => {
            fireEvent.change(inp, {target: {value: inp.getAttribute('type') === 'date' ? '2026-05-02' : '2026-05-02T10:00'}});
        });
    });

    it('renders WeatherPortalPages wrappers', () => {
        render(
            <div>
                <AdminWeatherPage />
                <OperationsWeatherPage />
                <CustomerWeatherPage />
            </div>
        );
        expect(screen.getByTestId('admin-page')).toBeTruthy();
        expect(screen.getByTestId('ops-page')).toBeTruthy();
        expect(screen.getByTestId('cust-guard')).toBeTruthy();
    });
});
