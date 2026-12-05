// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

const mapClickHandlers: Array<(e: {latlng: {lat: number; lng: number}}) => void> = [];
const markerClickHandlers: Array<(e: unknown) => void> = [];

const leafletMock = {
    DomEvent: {stopPropagation: vi.fn()},
    map: vi.fn(() => {
        const inst = {
            setView: vi.fn(),
            on: vi.fn((ev: string, fn: (e: {latlng: {lat: number; lng: number}}) => void) => {
                if (ev === 'click') mapClickHandlers.push(fn);
                return inst;
            }),
            remove: vi.fn(),
            invalidateSize: vi.fn(),
            fitBounds: vi.fn(),
            panTo: vi.fn(),
            getBounds: vi.fn(() => ({pad: vi.fn(() => ({contains: vi.fn(() => false)}))})),
        };
        inst.setView.mockReturnValue(inst);
        return inst;
    }),
    layerGroup: vi.fn(() => {
        const grp = {addTo: vi.fn(), clearLayers: vi.fn()};
        grp.addTo.mockReturnValue(grp);
        return grp;
    }),
    tileLayer: vi.fn(() => {
        const tl = {addTo: vi.fn(), remove: vi.fn()};
        tl.addTo.mockReturnValue(tl);
        return tl;
    }),
    circleMarker: vi.fn(() => {
        const cm = {addTo: vi.fn(), setLatLng: vi.fn()};
        cm.addTo.mockReturnValue(cm);
        return cm;
    }),
    divIcon: vi.fn(() => ({})),
    marker: vi.fn(() => {
        const el = document.createElement('div');
        const mk = {
            on: vi.fn((ev: string, fn: (e: unknown) => void) => {
                if (ev === 'click') markerClickHandlers.push(fn);
                return mk;
            }),
            addTo: vi.fn(),
            getElement: vi.fn(() => el),
        };
        mk.addTo.mockReturnValue(mk);
        return mk;
    }),
    latLngBounds: vi.fn(() => ({pad: vi.fn(() => ({}))})),
};

vi.mock('leaflet', () => ({default: leafletMock, ...leafletMock}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode} & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: React.ReactNode}) => <div data-testid="admin-page">{children}</div>,
}));
vi.mock('@/components/layout/OperationsPage', () => ({
    OperationsPage: ({children}: {children: React.ReactNode}) => <div data-testid="ops-page">{children}</div>,
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: React.ReactNode}) => <div data-testid="customer-page">{children}</div>,
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'en',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.values(params).join(',')}` : key,
        formatDate: (v: string | Date) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v)),
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, fullName: 'Admin', email: 'admin@uav.vn', role: 'ADMIN'},
        permissionsReady: true,
        can: () => true,
        hasRole: () => true,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {success: vi.fn(), error: vi.fn(), info: vi.fn()},
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(async () => true),
}));

import {WeatherIcon} from '@/components/weather/WeatherIcon';
import {WeatherBackdrop} from '@/components/weather/WeatherBackdrop';
import {ClearanceBadge, PreflightWeatherCard} from '@/components/weather/PreflightWeatherCard';
import {HomeWeatherWidget} from '@/components/weather/HomeWeatherWidget';
import {FlightWeatherWorkspace} from '@/components/weather/FlightWeatherWorkspace';
import {WeatherProviderSettingsSection} from '@/components/weather/WeatherProviderSettingsSection';
import {AdminWeatherPage, CustomerWeatherPage, OperationsWeatherPage} from '@/components/weather/WeatherPortalPages';
import type {WeatherAssessment} from '@/types/weather.types';
import type {WeatherCondition} from '@/utils/conditions';
import type {SkyEffect} from '@/utils/sky-theme';
import {toast} from '@/providers/ToastContext';
import {confirmDialog} from '@/providers/ConfirmContext';

function jsonResp(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {'Content-Type': 'application/json'},
    });
}

function renderWithQuery(ui: React.ReactElement) {
    const qc = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: 0}, mutations: {retry: false}},
    });
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const SAMPLE_ASSESSMENT: WeatherAssessment = {
    clearance: 'GO',
    safetyScore: 91,
    provider: 'OPEN_METEO',
    fromCache: true,
    forecast: true,
    evaluatedTime: '2026-06-15T10:00:00Z',
    weatherCode: 1,
    temperatureC: 28.4,
    humidityPct: 65,
    windSpeed10mMs: 3.2,
    windSpeed80mMs: 5.1,
    windSpeed120mMs: 6.4,
    windGustsMs: 7.0,
    windDirectionDeg: 135,
    effectiveMaxWindMs: 12,
    visibilityMeters: 10000,
    precipitationMm: 0,
    precipitationProbabilityPct: 10,
    kpIndex: 2.3,
    batteryDrainMultiplier: 1.08,
    reasonCodes: ['WIND_MODERATE'],
    recommendedWindows: [
        {startTime: '2026-06-15T09:00:00', clearance: 'GO', windSpeed80mMs: 4.5, safetyScore: 95},
        {startTime: '2026-06-15T13:30:00', clearance: 'CAUTION', windSpeed80mMs: 8.5, safetyScore: 76},
    ],
};

beforeEach(() => {
    mapClickHandlers.length = 0;
    markerClickHandlers.length = 0;
    document.cookie = 'XSRF-TOKEN=test-xsrf';
    class MockResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    global.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('WeatherIcon & WeatherBackdrop', () => {
    it('renders all weather icon conditions for day, night and dark surfaces', () => {
        const conditions: WeatherCondition[] = [
            'clear', 'partly', 'cloudy', 'fog', 'drizzle', 'rain', 'showers', 'thunder', 'snow', 'unknown',
        ];
        const {container} = render(
            <div>
                {conditions.map(c => (
                    <React.Fragment key={c}>
                        <WeatherIcon condition={c} />
                        <WeatherIcon condition={c} night onDark animated={false} size={20} />
                        <WeatherIcon condition={c} night onDark={false} />
                    </React.Fragment>
                ))}
            </div>,
        );
        expect(container.querySelectorAll('svg').length).toBe(conditions.length * 3);
    });

    it('renders all WeatherBackdrop sky effects in light and dark modes', () => {
        const effects: SkyEffect[] = ['none', 'sun', 'stars', 'clouds', 'fog', 'drizzle', 'rain', 'showers', 'snow', 'storm'];
        const {container} = render(
            <div>
                {effects.map(effect => (
                    <React.Fragment key={effect}>
                        <WeatherBackdrop effect={effect} dark={false} />
                        <WeatherBackdrop effect={effect} dark={true} />
                    </React.Fragment>
                ))}
            </div>,
        );
        expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(10);
    });
});

describe('PreflightWeatherCard & ClearanceBadge', () => {
    it('renders pending, error, empty, GO with windows, NO_GO reasons and UNAVAILABLE states', () => {
        const onSelectWindow = vi.fn();
        const {rerender} = render(<PreflightWeatherCard isPending />);
        expect(screen.getByText('common.loading')).toBeTruthy();

        rerender(<PreflightWeatherCard isError />);
        expect(screen.getByText('weather.preflight.loadError')).toBeTruthy();

        rerender(<PreflightWeatherCard emptyMessage="Pick a spot" />);
        expect(screen.getByText('Pick a spot')).toBeTruthy();

        rerender(<PreflightWeatherCard assessment={SAMPLE_ASSESSMENT} onSelectWindow={onSelectWindow} />);
        expect(screen.getAllByText('weather.preflight.clearance.GO').length).toBeGreaterThan(0);
        expect(screen.getByText('weather.preflight.reasons.WIND_MODERATE')).toBeTruthy();
        const useBtns = screen.getAllByRole('button', {name: 'weather.preflight.useWindow'});
        fireEvent.click(useBtns[0]);
        expect(onSelectWindow).toHaveBeenCalledWith('2026-06-15T09:00:00');

        rerender(
            <PreflightWeatherCard
                assessment={{
                    ...SAMPLE_ASSESSMENT,
                    clearance: 'NO_GO',
                    forecast: false,
                    evaluatedTime: '2020-01-01T10:00:00Z',
                    windSpeed80mMs: 18,
                    windDirectionDeg: null,
                    visibilityMeters: null,
                    reasonCodes: ['WIND_LIMIT_EXCEEDED'],
                    recommendedWindows: [],
                }}
            />,
        );
        expect(screen.getByText('weather.preflight.noWindows')).toBeTruthy();
        expect(screen.getByText('weather.preflight.reasons.WIND_LIMIT_EXCEEDED')).toBeTruthy();

        rerender(
            <PreflightWeatherCard
                assessment={{
                    ...SAMPLE_ASSESSMENT,
                    clearance: 'UNAVAILABLE',
                    reasonCodes: ['PROVIDER_TIMEOUT'],
                }}
            />,
        );
        expect(screen.getByText('weather.preflight.reasons.PROVIDER_TIMEOUT')).toBeTruthy();
        render(<ClearanceBadge clearance="CAUTION" />);
        expect(screen.getByText('weather.preflight.clearance.CAUTION')).toBeTruthy();
    });
});

describe('HomeWeatherWidget', () => {
    it('loads forecast timeline, steps through days, selects slots and renders error state', async () => {
        vi.spyOn(global, 'fetch').mockImplementation(async input => {
            const url = String(input);
            if (url.includes('/weather/forecast')) {
                return jsonResp({...SAMPLE_ASSESSMENT, evaluatedTime: '2026-06-15T22:00:00Z', weatherCode: 0});
            }
            return jsonResp({defaultCenter: [21.0285, 105.8542], defaultZoom: 12});
        });

        renderWithQuery(<HomeWeatherWidget detailsHref="/admin/weather" />);

        await waitFor(() => {
            expect(screen.getAllByText('28°').length).toBeGreaterThan(0);
        });

        // Navigate days: yesterday, tomorrow, next day, prev day, today
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.yesterday'}));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.tomorrowDay'}));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.nextDay'}));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.prevDay'}));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.today'}));

        // Click a slot button twice to select and unselect
        const slotBtns = screen.getAllByRole('listitem').map(li => li.querySelector('button')!).filter(Boolean);
        expect(slotBtns.length).toBe(4);
        fireEvent.click(slotBtns[0]);
        fireEvent.click(slotBtns[0]);

        // Error fallback
        cleanup();
        vi.spyOn(global, 'fetch').mockImplementation(async input => {
            const url = String(input);
            if (url.includes('/weather/forecast')) return jsonResp({message: 'fail'}, 500);
            return jsonResp({});
        });
        renderWithQuery(<HomeWeatherWidget detailsHref="/admin/weather" />);
        await waitFor(() => {
            expect(screen.getByText('weather.preflight.loadError')).toBeTruthy();
        });
    });
});

describe('FlightWeatherWorkspace, WeatherPointMap & WeatherPortalPages', () => {
    it('exercises day/hour/custom selectors, presets, stations, map clicks, window selection and geolocation', async () => {
        vi.spyOn(global, 'fetch').mockImplementation(async input => {
            const url = String(input);
            if (url.includes('/weather/stations')) {
                return jsonResp([
                    {stationId: 1, code: 'HN-01', name: 'Hanoi Base', latitude: 21.03, longitude: 105.85, clearance: 'GO'},
                ]);
            }
            if (url.includes('/weather/forecast')) {
                return jsonResp(SAMPLE_ASSESSMENT);
            }
            return jsonResp({defaultCenter: [21.0285, 105.8542], defaultZoom: 11});
        });

        renderWithQuery(<FlightWeatherWorkspace showStations />);

        await waitFor(() => {
            expect(screen.getByText('HN-01 · Hanoi Base')).toBeTruthy();
            expect(markerClickHandlers.length).toBeGreaterThan(0);
        });

        // Click a station row & preset row
        fireEvent.click(screen.getByRole('button', {name: /HN-01 · Hanoi Base/}));
        fireEvent.click(screen.getByRole('button', {name: /weather\.workspace\.presets\.danang/}));

        // Map click & marker click
        act(() => {
            mapClickHandlers[0]({latlng: {lat: 16.5, lng: 107.5}});
            markerClickHandlers[0]({});
        });

        // Day controls: prev, next, yesterday, tomorrow, today, date input
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.nextDay'}));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.prevDay'}));
        fireEvent.click(screen.getAllByRole('button', {name: /weather\.workspace\.yesterday/})[0]);
        fireEvent.click(screen.getAllByRole('button', {name: /weather\.workspace\.tomorrowDay/})[0]);
        fireEvent.click(screen.getAllByRole('button', {name: /weather\.workspace\.today/})[0]);

        const dateInput = screen.getByLabelText('weather.workspace.pickDate');
        fireEvent.change(dateInput, {target: {value: (dateInput as HTMLInputElement).max}});

        // Hour slot & custom datetime-local
        fireEvent.click(screen.getAllByRole('button', {name: /^\d{2}:00$/})[0]);
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.times.custom'}));
        const customInput = screen.getByLabelText('weather.workspace.times.custom');
        fireEvent.change(customInput, {target: {value: `${(dateInput as HTMLInputElement).value}T14:30`}});
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.nextDay'}));
        fireEvent.click(screen.getByRole('button', {name: 'weather.workspace.times.now'}));

        // Recommended window buttons (slot match + custom fallback)
        const useWindowBtns = screen.getAllByRole('button', {name: 'weather.preflight.useWindow'});
        fireEvent.click(useWindowBtns[0]);
        fireEvent.click(useWindowBtns[1]);

        // Geolocation: unsupported, success, error
        const origGeo = navigator.geolocation;
        Object.defineProperty(navigator, 'geolocation', {configurable: true, value: undefined});
        fireEvent.click(screen.getByRole('button', {name: /weather\.workspace\.myLocation/}));
        expect(screen.getByText('weather.workspace.locateUnsupported')).toBeTruthy();

        Object.defineProperty(navigator, 'geolocation', {
            configurable: true,
            value: {
                getCurrentPosition: (ok: PositionCallback) => ok({coords: {latitude: 21.1, longitude: 105.9}} as GeolocationPosition),
            },
        });
        fireEvent.click(screen.getByRole('button', {name: /weather\.workspace\.myLocation/}));

        Object.defineProperty(navigator, 'geolocation', {
            configurable: true,
            value: {
                getCurrentPosition: (_ok: PositionCallback, err: PositionErrorCallback) => err({code: 1} as GeolocationPositionError),
            },
        });
        fireEvent.click(screen.getByRole('button', {name: /weather\.workspace\.myLocation/}));
        expect(screen.getByText('weather.workspace.locateDenied')).toBeTruthy();
        Object.defineProperty(navigator, 'geolocation', {configurable: true, value: origGeo});
    });

    it('renders AdminWeatherPage, OperationsWeatherPage and CustomerWeatherPage wrappers', () => {
        vi.spyOn(global, 'fetch').mockResolvedValue(jsonResp(SAMPLE_ASSESSMENT));
        renderWithQuery(
            <>
                <AdminWeatherPage />
                <OperationsWeatherPage />
                <CustomerWeatherPage />
            </>,
        );
        expect(screen.getByTestId('admin-page')).toBeTruthy();
        expect(screen.getByTestId('ops-page')).toBeTruthy();
        expect(screen.getByTestId('customer-page')).toBeTruthy();
    });
});

describe('WeatherProviderSettingsSection', () => {
    it('loads settings, updates provider configuration and removes API key', async () => {
        let settings = {
            provider: 'OPENWEATHERMAP',
            cacheTtlMinutes: 15,
            enforcePreflightBlock: true,
            apiKeyConfigured: true,
            updatedBy: 'Admin Op',
            updatedAt: '2026-06-01T10:00:00Z',
        };
        const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (_input, init) => {
            if ((init?.method ?? 'GET').toUpperCase() === 'PUT') {
                const body = JSON.parse(String(init?.body ?? '{}'));
                settings = {...settings, ...body, apiKeyConfigured: !body.removeApiKey};
                return jsonResp(settings);
            }
            return jsonResp(settings);
        });

        renderWithQuery(<WeatherProviderSettingsSection />);

        await waitFor(() => {
            expect(screen.getByText('weather.provider.title')).toBeTruthy();
        });

        // Change provider, cache TTL, API key, toggle switch and save
        const select = screen.getByRole('combobox');
        fireEvent.change(select, {target: {value: 'OPEN_METEO'}});
        const ttl = screen.getByRole('spinbutton');
        fireEvent.change(ttl, {target: {value: '30'}});
        const apiKeyInput = screen.getByPlaceholderText('weather.provider.apiKeyKeep');
        fireEvent.change(apiKeyInput, {target: {value: 'new-secret-key'}});
        fireEvent.click(screen.getByRole('switch', {name: 'weather.provider.block'}));

        fireEvent.click(screen.getByRole('button', {name: /weather\.provider\.save/}));
        await waitFor(() => {
            expect(toast.success).toHaveBeenCalledWith('weather.provider.saved');
        });

        // Remove key
        const removeBtn = screen.queryByRole('button', {name: 'weather.provider.removeKey'});
        if (removeBtn) {
            fireEvent.click(removeBtn);
            await waitFor(() => {
                expect(confirmDialog).toHaveBeenCalled();
                expect(fetchMock.mock.calls.filter(([, i]) => i?.method === 'PUT').length).toBeGreaterThanOrEqual(2);
            });
        }
    });
});
