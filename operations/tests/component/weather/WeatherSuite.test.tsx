// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {FlightWeatherWorkspace} from '@/components/weather/FlightWeatherWorkspace';
import {HomeWeatherWidget} from '@/components/weather/HomeWeatherWidget';
import {WeatherBackdrop} from '@/components/weather/WeatherBackdrop';
import {WeatherIcon} from '@/components/weather/WeatherIcon';
import {StationWeatherCell} from '@/components/weather/StationWeatherCell';
import {PreflightWeatherCard} from '@/components/weather/PreflightWeatherCard';
import {AdminWeatherPage, CustomerWeatherPage, OperationsWeatherPage} from '@/components/weather/WeatherPortalPages';
import {useForecastAssessment, useForecastMany, useForecastTimeline, useStationsWeather} from '@/hooks/useWeather';

let mapClickCb: ((ev: { latlng: { lat: number; lng: number } }) => void) | undefined;
let markerClickCb: ((ev: unknown) => void) | undefined;

vi.mock('leaflet/dist/leaflet.css', () => ({}));
vi.mock('leaflet', () => {
    const mapObj = {
        setView: vi.fn().mockReturnThis(),
        on: vi.fn((ev: string, cb: (e: { latlng: { lat: number; lng: number } }) => void) => {
            if (ev === 'click') mapClickCb = cb;
            return mapObj;
        }),
        remove: vi.fn(),
        invalidateSize: vi.fn(),
        getBounds: () => ({pad: () => ({contains: () => false})}),
        panTo: vi.fn(),
        fitBounds: vi.fn(),
    };
    return {
        map: vi.fn(() => mapObj),
        layerGroup: vi.fn(() => ({addTo: vi.fn().mockReturnThis(), clearLayers: vi.fn()})),
        circleMarker: vi.fn(() => ({addTo: vi.fn().mockReturnThis(), setLatLng: vi.fn()})),
        tileLayer: vi.fn(() => ({addTo: vi.fn().mockReturnThis(), remove: vi.fn()})),
        divIcon: vi.fn(() => ({})),
        latLngBounds: vi.fn(() => ({pad: vi.fn().mockReturnThis()})),
        DomEvent: {stopPropagation: vi.fn()},
        marker: vi.fn(() => {
            const el = document.createElement('div');
            const m = {
                on: vi.fn((ev: string, cb: (e: unknown) => void) => {
                    if (ev === 'click') markerClickCb = cb;
                    return m;
                }),
                addTo: vi.fn().mockReturnThis(),
                getElement: () => el,
            };
            return m;
        }),
    };
});

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode } & Record<string, unknown>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({permissionsReady: true, can: () => true}),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string) => k,
        formatDate: () => '10/05',
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/lib/map-config', () => ({
    MAP_BASEMAPS: {streets: {url: 'https://tile/{z}/{x}/{y}.png', maxZoom: 18, attribution: 'OSM'}},
    useMapConfig: () => ({
        config: {defaultCenter: [21.0285, 105.8048]},
        basemap: 'streets',
    }),
}));

vi.mock('@/hooks/useWeather', () => ({
    useStationsWeather: vi.fn(),
    useForecastMany: vi.fn(),
    useForecastAssessment: vi.fn(),
    useForecastTimeline: vi.fn(),
}));

vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: { children: ReactNode }) => <div data-testid="admin-page">{children}</div>,
}));
vi.mock('@/components/layout/OperationsPage', () => ({
    OperationsPage: ({children}: { children: ReactNode }) => <div data-testid="ops-page">{children}</div>,
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: { children: ReactNode }) => <div data-testid="cust-page">{children}</div>,
}));

class MockResizeObserver {
    cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
}

const sampleAssessment = {
    clearance: 'CAUTION' as const,
    safetyScore: 76,
    evaluatedTime: '2026-05-10T10:00:00+07:00',
    forecast: true,
    provider: 'OPEN_METEO',
    fromCache: true,
    weatherCode: 61,
    temperatureC: 28.5,
    humidityPct: 80,
    windSpeed10mMs: 5.2,
    windSpeed80mMs: 9.8,
    windSpeed120mMs: 11.1,
    windGustsMs: 12.4,
    effectiveMaxWindMs: 9.0,
    windDirectionDeg: 135,
    visibilityMeters: 6500,
    precipitationMm: 1.5,
    precipitationProbabilityPct: 60,
    kpIndex: 3.2,
    batteryDrainMultiplier: 1.15,
    reasonCodes: ['WIND_LIMIT_EXCEEDED', 'RAIN_MODERATE'],
    recommendedWindows: [
        {startTime: '2026-05-10T15:00:00', clearance: 'GO' as const, windSpeed80mMs: 4.1, safetyScore: 95},
        {startTime: '2026-05-11T08:30:00', clearance: 'GO' as const, windSpeed80mMs: 3.5, safetyScore: 97},
    ],
};

describe('WeatherSuite', () => {
    beforeEach(() => {
        mapClickCb = undefined;
        markerClickCb = undefined;
        vi.stubGlobal('ResizeObserver', MockResizeObserver);
        vi.mocked(useStationsWeather).mockReturnValue({
            data: [{stationId: 1, code: 'ST-HN', name: 'Trạm Hà Nội', latitude: 21.03, longitude: 105.85}],
        } as never);
        vi.mocked(useForecastMany).mockImplementation((pts: unknown[]) =>
            pts.map(() => ({data: sampleAssessment})) as never,
        );
        vi.mocked(useForecastAssessment).mockReturnValue({
            data: sampleAssessment,
            isPending: false,
            isError: false,
        } as never);
        vi.mocked(useForecastTimeline).mockReturnValue([
            {data: sampleAssessment, isPending: false},
            {data: {...sampleAssessment, clearance: 'GO', weatherCode: 0}, isPending: false},
            {data: {...sampleAssessment, clearance: 'NO_GO', weatherCode: 95}, isPending: false},
            {data: undefined, isPending: true},
            {data: {...sampleAssessment, clearance: 'UNAVAILABLE'}, isPending: false},
        ] as never);
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it('renders FlightWeatherWorkspace + WeatherPointMap + PreflightWeatherCard and interacts with days, hours, geolocation, map pick, and windows', async () => {
        const getCurrentPosition = vi.fn((ok: PositionCallback) =>
            ok({coords: {latitude: 16.0, longitude: 108.0}} as GeolocationPosition),
        );
        Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {getCurrentPosition}});

        render(<FlightWeatherWorkspace showStations/>);
        await waitFor(() => expect(mapClickCb).toBeTypeOf('function'));

        // Step next/prev day, quick day chips, date input, hour slots, custom time
        fireEvent.click(screen.getByRole('button', {name: /weather\.workspace\.nextDay/}));
        fireEvent.click(screen.getByRole('button', {name: /weather\.workspace\.prevDay/}));
        fireEvent.click(screen.getAllByRole('button', {name: 'weather.workspace.yesterday'})[0]);
        fireEvent.click(screen.getAllByRole('button', {name: 'weather.workspace.tomorrowDay'})[0]);
        fireEvent.click(screen.getAllByRole('button', {name: 'weather.workspace.today'})[0]);

        fireEvent.click(screen.getByRole('button', {name: '10:00'}));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.times.custom'}));
        const dtInput = screen.getByLabelText('weather.workspace.times.custom');
        fireEvent.change(dtInput, {target: {value: '2026-05-11T10:30'}});
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.times.now'}));

        // Geolocation success & denied
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.myLocation'}));
        expect(getCurrentPosition).toHaveBeenCalled();

        getCurrentPosition.mockImplementationOnce((_ok, err) => err?.({} as GeolocationPositionError));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.myLocation'}));
        expect(screen.getByRole('alert')).toBeTruthy();

        // Pick a preset & station & click map & click marker
        fireEvent.click(screen.getByRole('button', {name: /ST-HN/}));
        mapClickCb?.({latlng: {lat: 10.8, lng: 106.7}});
        markerClickCb?.({});

        // Select recommended flight window (both :00 slot and :30 custom slot)
        const useBtns = screen.getAllByRole('button', {name: 'weather.preflight.useWindow'});
        fireEvent.click(useBtns[0]);
        fireEvent.click(useBtns[1]);
    });

    it('renders HomeWeatherWidget across populated, day switching, slot select, loading, and error states', () => {
        const {rerender} = render(<HomeWeatherWidget detailsHref="/operations/weather"/>);
        expect(screen.getAllByText('29°').length).toBeGreaterThan(0);

        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.nextDay'}));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.prevDay'}));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.yesterday'}));

        // Select & deselect a timeline slot
        const slots = screen.getAllByRole('listitem');
        fireEvent.click(slots[0].querySelector('button')!);
        fireEvent.click(slots[0].querySelector('button')!);

        // Loading state
        vi.mocked(useForecastTimeline).mockReturnValue([{data: undefined, isPending: true}] as never);
        rerender(<HomeWeatherWidget detailsHref="/operations/weather"/>);
        expect(screen.getByRole('status')).toBeTruthy();

        // Error state
        vi.mocked(useForecastTimeline).mockReturnValue([{data: undefined, isPending: false}] as never);
        rerender(<HomeWeatherWidget detailsHref="/operations/weather"/>);
        expect(screen.getByRole('alert')).toBeTruthy();
    });

    it('renders all WeatherBackdrop effects, WeatherIcon conditions, StationWeatherCell, PreflightWeatherCard edge cases, and WeatherPortalPages', () => {
        const effects = ['none', 'sun', 'stars', 'clouds', 'fog', 'drizzle', 'rain', 'showers', 'snow', 'storm'] as const;
        const conditions = ['clear', 'partly', 'cloudy', 'fog', 'drizzle', 'rain', 'showers', 'snow', 'thunder', 'unknown'] as const;
        render(
            <div>
                {effects.map(e => <WeatherBackdrop key={e} effect={e} dark={e === 'stars' || e === 'storm'}/>)}
                {conditions.map(c => <WeatherIcon key={c} condition={c} night={c === 'clear'} onDark={c === 'thunder'} size={24}/>)}
                <StationWeatherCell loading/>
                <StationWeatherCell/>
                <StationWeatherCell summary={{stationId: 1, code: 'S1', name: 'N', latitude: 0, longitude: 0, assessment: sampleAssessment} as never}/>
                <PreflightWeatherCard isPending/>
                <PreflightWeatherCard isError/>
                <PreflightWeatherCard assessment={{...sampleAssessment, clearance: 'UNAVAILABLE', recommendedWindows: []}}/>
                <AdminWeatherPage/>
                <OperationsWeatherPage/>
                <CustomerWeatherPage/>
            </div>,
        );
        expect(screen.getByTestId('admin-page')).toBeTruthy();
        expect(screen.getByTestId('ops-page')).toBeTruthy();
        expect(screen.getByTestId('cust-page')).toBeTruthy();
    });
});
