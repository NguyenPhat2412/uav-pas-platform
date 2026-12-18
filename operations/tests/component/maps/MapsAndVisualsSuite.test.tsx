// @vitest-environment jsdom
import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {AirspaceZone} from '@/types/airspace.types';
import type {SimulationState} from '@/types/simulation.types';
import type {SarDetection, SarFlightPlan, SarMission, SarTelemetry} from '@/types/sar.types';

vi.mock('leaflet/dist/leaflet.css', () => ({}));

const mapHandlers: Record<string, Array<(e: unknown) => void>> = {};
const circleMarkerHandlers: Array<() => void> = [];
const mockMapInstance = {
    setView: vi.fn().mockReturnThis(),
    fitBounds: vi.fn().mockReturnThis(),
    invalidateSize: vi.fn(),
    remove: vi.fn(),
    on: vi.fn((ev: string, cb: (e: unknown) => void) => {
        mapHandlers[ev] = mapHandlers[ev] ?? [];
        mapHandlers[ev].push(cb);
        return mockMapInstance;
    }),
    addControl: vi.fn(),
    removeControl: vi.fn(),
};

function makeLayerObj() {
    const obj = {
        addTo: vi.fn().mockReturnThis(),
        bindTooltip: vi.fn().mockReturnThis(),
        on: vi.fn((ev: string, cb: () => void) => {
            if (ev === 'click') circleMarkerHandlers.push(cb);
            return obj;
        }),
        remove: vi.fn(),
        clearLayers: vi.fn(),
        getBounds: vi.fn(() => ({extend: vi.fn(), pad: vi.fn().mockReturnThis()})),
    };
    return obj;
}

const mockLeaflet = {
    map: vi.fn(() => mockMapInstance),
    layerGroup: vi.fn(() => makeLayerObj()),
    tileLayer: vi.fn(() => makeLayerObj()),
    polygon: vi.fn(() => makeLayerObj()),
    polyline: vi.fn(() => makeLayerObj()),
    circle: vi.fn(() => makeLayerObj()),
    circleMarker: vi.fn(() => makeLayerObj()),
    marker: vi.fn(() => makeLayerObj()),
    divIcon: vi.fn((opts: unknown) => opts),
    latLngBounds: vi.fn(() => ({
        extend: vi.fn().mockReturnThis(),
        pad: vi.fn().mockReturnThis(),
    })),
    control: {
        scale: vi.fn(() => ({addTo: vi.fn().mockReturnThis(), remove: vi.fn()})),
    },
};

vi.mock('leaflet', () => ({
    default: mockLeaflet,
    ...mockLeaflet,
}));

vi.mock('next/image', () => ({
    default: ({
        src,
        alt,
        ...rest
    }: {
        src: string;
        alt: string;
        fill?: boolean;
        unoptimized?: boolean;
        [key: string]: unknown;
    }) => {
        const safe = {...rest};
        delete safe.fill;
        delete safe.unoptimized;
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={src} alt={alt} {...safe}/>;
    },
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
    }),
}));

vi.mock('@/services/site-info.api', () => ({
    fetchPublicSiteInfo: vi.fn().mockResolvedValue({}),
}));

const mockToast = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: mockToast,
}));

const mockSarPlanOptions: {
    onSuccess?: (p: SarFlightPlan) => void;
    onError?: (e: unknown) => void;
} = {};
const mockGenerateMutate = vi.fn();

vi.mock('@/hooks/useSar', () => ({
    useSarFlightPlan: (
        _mission: SarMission,
        opts?: {onSuccess?: (p: SarFlightPlan) => void; onError?: (e: unknown) => void},
    ) => {
        mockSarPlanOptions.onSuccess = opts?.onSuccess;
        mockSarPlanOptions.onError = opts?.onError;
        return {
            mutate: mockGenerateMutate,
            isPending: false,
        };
    },
}));

// Mock WebGLRenderer & OrbitControls while keeping real Three.js math/scene/geometry
const mockAnimationLoopCallbacks: Array<() => void> = [];
let shouldThrowWebGL = false;

vi.mock('three', async importOriginal => {
    const actual = await importOriginal<typeof import('three')>();
    class MockWebGLRenderer {
        domElement: HTMLCanvasElement;
        shadowMap = {enabled: false, type: 0};
        toneMapping = 0;
        toneMappingExposure = 1;
        outputColorSpace = '';
        setPixelRatio = vi.fn();
        setSize = vi.fn();
        render = vi.fn();
        dispose = vi.fn();
        setAnimationLoop = vi.fn((cb: (() => void) | null) => {
            if (cb) mockAnimationLoopCallbacks.push(cb);
        });
        constructor() {
            if (shouldThrowWebGL) throw new Error('WebGL unavailable');
            this.domElement = document.createElement('canvas');
        }
    }
    return {
        ...actual,
        WebGLRenderer: MockWebGLRenderer,
    };
});

vi.mock('three/examples/jsm/controls/OrbitControls.js', () => ({
    OrbitControls: class MockOrbitControls {
        target = {
            x: 0,
            y: 0,
            z: 0,
            set(x: number, y: number, z: number) {
                this.x = x;
                this.y = y;
                this.z = z;
                return this;
            },
        };
        enableDamping = false;
        dampingFactor = 0;
        minDistance = 0;
        maxDistance = 0;
        maxPolarAngle = 0;
        update = vi.fn();
        dispose = vi.fn();
    },
}));

import {SimulationMap} from '@/components/simulation/SimulationMap';
import {SarTacticalMap} from '@/components/sar/SarTacticalMap';
import {UavModelViewer} from '@/components/visuals/UavModelViewer';

class MockResizeObserver {
    cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
    }
    observe = vi.fn((target: Element) => {
        this.cb([{target} as ResizeObserverEntry], this as unknown as ResizeObserver);
    });
    disconnect = vi.fn();
    unobserve = vi.fn();
}

beforeEach(() => {
    vi.clearAllMocks();
    shouldThrowWebGL = false;
    mockAnimationLoopCallbacks.length = 0;
    circleMarkerHandlers.length = 0;
    for (const k of Object.keys(mapHandlers)) delete mapHandlers[k];
    vi.stubGlobal('ResizeObserver', MockResizeObserver);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function renderWithQuery(ui: React.ReactElement) {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
    const res = render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
    return {
        ...res,
        rerender: (nextUi: React.ReactElement) =>
            res.rerender(<QueryClientProvider client={qc}>{nextUi}</QueryClientProvider>),
    };
}

describe('SimulationMap', () => {
    it('initializes Leaflet map, renders airspace zones, drafts, active flight with GPS degraded, and handles clicks & toolbar', async () => {
        const onPick = vi.fn();
        const airspaceZones: AirspaceZone[] = [
            {
                id: 1,
                code: 'VVNB-P1',
                name: 'Nội Bài Prohibited',
                zoneType: 'PROHIBITED',
                geometryType: 'POLYGON',
                centerLat: 21.22,
                centerLng: 105.8,
                radiusMeters: null,
                vertices: [
                    [21.21, 105.79],
                    [21.23, 105.79],
                    [21.23, 105.81],
                ],
                maxAltitudeAglM: 0,
            } as AirspaceZone,
            {
                id: 2,
                code: 'HN-R2',
                name: 'Restricted Circle',
                zoneType: 'RESTRICTED',
                geometryType: 'CIRCLE',
                centerLat: 21.03,
                centerLng: 105.85,
                radiusMeters: 500,
                vertices: null,
                maxAltitudeAglM: 120,
            } as AirspaceZone,
            {
                id: 3,
                code: 'HN-C3',
                name: 'Controlled Circle',
                zoneType: 'CONTROLLED',
                geometryType: 'CIRCLE',
                centerLat: 21.05,
                centerLng: 105.86,
                radiusMeters: 300,
                vertices: null,
                maxAltitudeAglM: null,
            } as AirspaceZone,
        ];

        const {rerender, unmount} = renderWithQuery(
            <SimulationMap
                state={null}
                draftRoute={[[21.028, 105.854]]}
                draftArea={[
                    [21.02, 105.85],
                    [21.03, 105.85],
                    [21.03, 105.86],
                ]}
                drawMode="waypoints"
                airspaceZones={airspaceZones}
                airspaceBadgeLabel="3 vùng bay dân dụng"
                onPick={onPick}
            />,
        );

        await waitFor(() => {
            expect(mockLeaflet.map).toHaveBeenCalledTimes(1);
            expect(mockLeaflet.polygon).toHaveBeenCalled();
            expect(mockLeaflet.circle).toHaveBeenCalled();
            expect(mockLeaflet.polyline).toHaveBeenCalled();
        });

        expect(screen.getByText('3 vùng bay dân dụng')).toBeTruthy();

        // Simulate map click while drawMode='waypoints'
        act(() => {
            mapHandlers.click?.forEach(cb => cb({latlng: {lat: 21.028123456, lng: 105.854987654}}));
        });
        expect(onPick).toHaveBeenCalledWith([21.0281235, 105.8549877]);

        // Now render with active SimulationState including track & gpsDegraded
        const activeState = {
            uavId: 7,
            startedAt: '2026-01-01T00:00:00Z',
            home: [21.028, 105.854],
            latitude: 21.029,
            longitude: 105.855,
            headingDeg: 90,
            gpsDegraded: true,
            nextWaypoint: 1,
            waypoints: [
                [21.028, 105.854],
                [21.030, 105.856],
            ],
            track: [
                [21.028, 105.854],
                [21.029, 105.855],
            ],
            settings: {geofenceRadiusMeters: 1000},
        } as unknown as SimulationState;

        rerender(
            <SimulationMap
                state={activeState}
                draftRoute={[]}
                draftArea={[]}
                drawMode="none"
                airspaceZones={airspaceZones}
                onPick={onPick}
            />,
        );

        await waitFor(() => {
            expect(mockMapInstance.fitBounds).toHaveBeenCalled();
        });

        // Clicking map when drawMode='none' should not call onPick again
        act(() => {
            mapHandlers.click?.forEach(cb => cb({latlng: {lat: 21.1, lng: 105.9}}));
        });
        expect(onPick).toHaveBeenCalledTimes(1);

        // Reset view button from MapLayerToolbar
        const buttons = screen.getAllByRole('button');
        fireEvent.click(buttons[buttons.length - 1]);
        expect(mockMapInstance.setView).toHaveBeenCalledWith([21.028, 105.854], 15);

        unmount();
        expect(mockMapInstance.remove).toHaveBeenCalled();
    });
});

describe('SarTacticalMap', () => {
    it('renders search area, drift radius, LKP, home, detections, telemetry, and generates/clears flight plan', async () => {
        const onSelect = vi.fn();
        const mission: SarMission = {
            id: 1,
            missionCode: 'SAR-2026-01',
            lkpLatitude: 21.0285,
            lkpLongitude: 105.8542,
            driftRadiusMeters: 250,
            stationLatitude: 21.025,
            stationLongitude: 105.85,
            stationName: 'Trạm Hà Nội',
            uavSerialNumber: 'UAV-SAR-01',
            searchAreaPolygon: JSON.stringify([
                [21.02, 105.84],
                [21.04, 105.84],
                [21.04, 105.87],
                [21.02, 105.87],
            ]),
        } as unknown as SarMission;

        const detections: SarDetection[] = [
            {id: 10, label: 'person', confidence: 0.92, latitude: 21.029, longitude: 105.855, verified: false} as SarDetection,
            {id: 11, label: 'boat', confidence: 0.78, latitude: 21.031, longitude: 105.856, verified: true} as SarDetection,
            {id: 12, label: 'debris', confidence: 0.65, latitude: 21.032, longitude: 105.857, verified: false} as SarDetection,
        ];

        const telemetry: SarTelemetry = {
            latitude: 21.03,
            longitude: 105.855,
            headingDeg: 135,
            stale: false,
        } as SarTelemetry;

        const {rerender, unmount} = renderWithQuery(
            <SarTacticalMap
                mission={mission}
                detections={detections}
                telemetry={telemetry}
                selectedId={10}
                onSelect={onSelect}
            />,
        );

        await waitFor(() => {
            expect(mockLeaflet.map).toHaveBeenCalled();
            expect(mockLeaflet.polygon).toHaveBeenCalled();
            expect(mockLeaflet.circle).toHaveBeenCalled();
            expect(mockLeaflet.circleMarker).toHaveBeenCalledTimes(3);
            expect(mockMapInstance.fitBounds).toHaveBeenCalled();
        });

        expect(screen.getByText('opsShared.sar.map.inside')).toBeTruthy();

        // Trigger detection marker click
        act(() => {
            circleMarkerHandlers[0]?.();
        });
        expect(onSelect).toHaveBeenCalledWith(10);

        // Generate flight plan -> trigger onError then onSuccess
        fireEvent.click(screen.getByRole('button', {name: /opsShared\.sar\.map\.generatePlan/}));
        expect(mockGenerateMutate).toHaveBeenCalledTimes(1);

        act(() => {
            mockSarPlanOptions.onError?.(new Error('Plan boom'));
        });
        expect(mockToast.error).toHaveBeenCalledWith('Plan boom');

        act(() => {
            mockSarPlanOptions.onSuccess?.({
                waypoints: [
                    {lat: 21.025, lng: 105.85},
                    {lat: 21.03, lng: 105.855},
                    {lat: 21.035, lng: 105.86},
                ],
                totalDistanceMeters: 1500,
                estimatedFlightMinutes: 12,
                sweepWidthMeters: 40,
            } as SarFlightPlan);
        });
        expect(mockToast.success).toHaveBeenCalled();
        expect(screen.getByRole('button', {name: /opsShared\.sar\.map\.clearPlan/})).toBeTruthy();

        // Clear plan
        fireEvent.click(screen.getByRole('button', {name: /opsShared\.sar\.map\.clearPlan/}));
        expect(screen.getByRole('button', {name: /opsShared\.sar\.map\.generatePlan/})).toBeTruthy();

        // Outside geofence + stale telemetry
        rerender(
            <SarTacticalMap
                mission={mission}
                detections={detections}
                telemetry={{latitude: 22.0, longitude: 106.0, headingDeg: 0, stale: false} as SarTelemetry}
                selectedId={null}
                onSelect={onSelect}
            />,
        );
        expect(screen.getByText('opsShared.sar.map.outside')).toBeTruthy();

        rerender(
            <SarTacticalMap
                mission={{...mission, driftRadiusMeters: 0, stationLatitude: null, stationLongitude: null} as unknown as SarMission}
                detections={[]}
                telemetry={{latitude: 21.03, longitude: 105.855, headingDeg: 0, stale: true} as SarTelemetry}
                selectedId={null}
                onSelect={onSelect}
            />,
        );

        unmount();
        expect(mockMapInstance.remove).toHaveBeenCalled();
    });
});

describe('UavModelViewer WebGL & Controls', () => {
    it('mounts Three.js WebGL scene, runs animation frames, handles keyboard rotation, tabs, zoom, airframe switch, and modal expand', () => {
        Object.defineProperty(HTMLElement.prototype, 'clientWidth', {configurable: true, value: 480});
        Object.defineProperty(HTMLElement.prototype, 'clientHeight', {configurable: true, value: 260});

        const {unmount} = render(
            <UavModelViewer
                serial="UAV-M350-01"
                model="Matrice 350 RTK"
                status="IN_USE"
                attitude={{pitchDeg: -5, rollDeg: 2, headingDeg: 180, gimbalPitchDeg: -45}}
                altitudeM={85.5}
                speedMps={12.4}
                batteryPct={20}
            />,
        );

        expect(screen.getByText('ALT 85.5m')).toBeTruthy();
        expect(screen.getByText('SPD 12.4m/s')).toBeTruthy();
        expect(screen.getByText('BAT 20%')).toBeTruthy();

        // Run animation loop several frames to cover lerp & convergence
        expect(mockAnimationLoopCallbacks.length).toBeGreaterThan(0);
        act(() => {
            for (let i = 0; i < 40; i++) {
                mockAnimationLoopCallbacks[mockAnimationLoopCallbacks.length - 1]?.();
            }
        });

        // Keyboard rotation on canvas container
        const stage = screen.getByRole('img', {name: /UAV-M350-01/});
        fireEvent.keyDown(stage, {key: 'ArrowLeft'});
        fireEvent.keyDown(stage, {key: 'ArrowRight', shiftKey: true});
        fireEvent.keyDown(stage, {key: 'ArrowUp'});
        fireEvent.keyDown(stage, {key: 'ArrowDown'});
        fireEvent.keyDown(stage, {key: 'Enter'});

        // Toolbar toggles: Rotor Spin, Wireframe, Zoom In/Out, Presets, Airframes, Reset
        fireEvent.click(screen.getByRole('button', {name: 'Rotor Spin'}));
        fireEvent.click(screen.getByRole('button', {name: 'Wireframe Mesh'}));
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.zoomIn'}));
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.zoomOut'}));
        fireEvent.click(screen.getByRole('button', {name: 'Top'}));
        fireEvent.click(screen.getByRole('button', {name: 'Front'}));
        fireEvent.click(screen.getByRole('button', {name: 'Side'}));
        fireEvent.click(screen.getByRole('button', {name: /3D \(3\/4\)/}));
        fireEvent.click(screen.getByRole('button', {name: '6-Rotor SAR'}));
        fireEvent.click(screen.getByRole('button', {name: 'VTOL Wing'}));
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.reset'}));

        // Tabs: 2D CAD Blueprint & 2D Sheet Turnaround
        fireEvent.click(screen.getByRole('button', {name: /2D CAD/}));
        expect(screen.getByAltText('2D CAD Blueprint UAV-M350-01')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: '2D Sheet'}));
        expect(screen.getByAltText('2D Turnaround UAV-M350-01')).toBeTruthy();

        // Expand dialog modal & close
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.expand'}));
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.close'}));
        expect(screen.queryByRole('dialog')).toBeNull();

        unmount();
    });

    it('falls back to isometric image when WebGLRenderer constructor throws', async () => {
        shouldThrowWebGL = true;
        render(<UavModelViewer serial="UAV-FALLBACK" status="AVAILABLE" compact/>);
        await waitFor(() => {
            expect(screen.getByAltText(/UAV-FALLBACK/)).toBeTruthy();
        });
    });
});
