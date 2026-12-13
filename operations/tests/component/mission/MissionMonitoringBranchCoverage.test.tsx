// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {Mission} from '@/types/mission.types';
import type {UavTelemetry} from '@/types/telemetry.types';

const mockTelemetryState = {
    data: null as UavTelemetry | null,
    isPending: false,
    isError: false,
};

const mockAirspaceState = {
    data: undefined as unknown[] | undefined,
};

const mockMapConfig = {
    config: {
        defaultCenter: [21.0285, 105.8542] as [number, number],
        defaultZoom: 12,
        showScaleBar: true,
    },
    basemap: 'standard' as const,
    setBasemap: vi.fn(),
};

const mapInstances: Array<{
    setView: ReturnType<typeof vi.fn>;
    fitBounds: ReturnType<typeof vi.fn>;
    invalidateSize: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
}> = [];

const leafletMocks = {
    polygon: vi.fn(),
    circle: vi.fn(),
    circleMarker: vi.fn(),
    marker: vi.fn(),
    divIcon: vi.fn((opts: unknown) => opts),
    tileLayer: vi.fn(),
    layerGroup: vi.fn(),
    latLngBounds: vi.fn(),
};

vi.mock('leaflet/dist/leaflet.css', () => ({}));

vi.mock('leaflet', () => {
    const chainLayer = () => ({
        bindTooltip: vi.fn().mockReturnThis(),
        addTo: vi.fn().mockReturnThis(),
        getBounds: vi.fn(() => ({extend: vi.fn()})),
        remove: vi.fn(),
    });
    return {
        map: vi.fn(() => {
            const inst = {
                setView: vi.fn().mockReturnThis(),
                fitBounds: vi.fn().mockReturnThis(),
                invalidateSize: vi.fn(),
                remove: vi.fn(),
            };
            mapInstances.push(inst);
            return inst;
        }),
        layerGroup: vi.fn(() => {
            const grp = {
                addTo: vi.fn().mockReturnThis(),
                clearLayers: vi.fn(),
            };
            leafletMocks.layerGroup(grp);
            return grp;
        }),
        tileLayer: vi.fn((...args: unknown[]) => {
            leafletMocks.tileLayer(...args);
            return chainLayer();
        }),
        latLngBounds: vi.fn((pts: unknown) => {
            const b = {
                extend: vi.fn().mockReturnThis(),
                pad: vi.fn().mockReturnThis(),
            };
            leafletMocks.latLngBounds(pts, b);
            return b;
        }),
        polygon: vi.fn((...args: unknown[]) => {
            leafletMocks.polygon(...args);
            return chainLayer();
        }),
        circle: vi.fn((...args: unknown[]) => {
            leafletMocks.circle(...args);
            return chainLayer();
        }),
        circleMarker: vi.fn((...args: unknown[]) => {
            leafletMocks.circleMarker(...args);
            return chainLayer();
        }),
        marker: vi.fn((...args: unknown[]) => {
            leafletMocks.marker(...args);
            return chainLayer();
        }),
        divIcon: vi.fn((opts: unknown) => {
            leafletMocks.divIcon(opts);
            return opts;
        }),
        control: {
            scale: vi.fn(() => ({addTo: vi.fn().mockReturnThis(), remove: vi.fn()})),
        },
    };
});

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
        formatDate: (d: string) => `DATE:${d}`,
    }),
}));

vi.mock('@/hooks/useTelemetry', () => ({
    useMissionTelemetry: () => mockTelemetryState,
}));

vi.mock('@/hooks/useAirspace', () => ({
    useAirspaceZones: () => mockAirspaceState,
}));

vi.mock('@/lib/map-config', () => ({
    MAP_BASEMAPS: {
        standard: {url: 'https://tile/{z}/{x}/{y}.png', maxZoom: 19, attribution: 'OSM'},
        satellite: {url: 'https://sat/{z}/{x}/{y}.png', maxZoom: 18, attribution: 'SAT'},
    },
    syncScaleControl: vi.fn(),
    useMapConfig: () => mockMapConfig,
}));

vi.mock('@/utils/map-overlays', () => ({
    escapeHtml: (text: string) => text,
    renderAirspaceZonesLayer: vi.fn(),
}));

vi.mock('@/components/mission/Mission3DReplayAndTerrainCard', () => ({
    Mission3DReplayAndTerrainCard: ({missionId, status}: {missionId: number; status: string}) => (
        <div data-testid="replay-card">{missionId}:{status}</div>
    ),
}));

vi.mock('@/components/shared/MapLayerToolbar', () => ({
    MapLayerToolbar: ({onBasemapChange, onResetView}: {
        onBasemapChange: (b: string) => void;
        onResetView?: () => void;
    }) => (
        <div data-testid="map-toolbar">
            <button type="button" onClick={() => onBasemapChange('satellite')}>switch-basemap</button>
            <button type="button" onClick={() => onResetView?.()}>reset-view</button>
        </div>
    ),
}));

import {MissionMonitoring} from '@/components/mission/customer/MissionMonitoring';

function makeMission(overrides: Partial<Mission> = {}): Mission {
    return {
        id: 10,
        code: 'MS-010',
        title: 'Monitor Mission',
        missionType: 'AREA_INSPECTION',
        status: 'IN_PROGRESS',
        uavId: 7,
        latitude: 21.03,
        longitude: 105.85,
        locationName: 'Hà Nội',
        flightPlan: null,
        ...overrides,
    } as Mission;
}

function makeFix(overrides: Partial<UavTelemetry> = {}): UavTelemetry {
    return {
        uavId: 7,
        missionId: 10,
        latitude: 21.031,
        longitude: 105.851,
        altitudeAglMeters: 65,
        groundSpeedMs: 12.4,
        batteryPct: 82,
        rtkStatus: 'FIX',
        satellites: 18,
        headingDeg: 90,
        ageSeconds: 2,
        stale: false,
        recordedAt: '2026-06-01T10:00:00Z',
        ...overrides,
    } as UavTelemetry;
}

describe('MissionMonitoring branch coverage', () => {
    const resizeCallbacks: Array<() => void> = [];
    const OriginalResizeObserver = globalThis.ResizeObserver;

    beforeEach(() => {
        vi.clearAllMocks();
        mapInstances.length = 0;
        resizeCallbacks.length = 0;
        mockTelemetryState.data = null;
        mockTelemetryState.isPending = false;
        mockTelemetryState.isError = false;
        mockAirspaceState.data = undefined;

        class MockResizeObserver {
            cb: () => void;
            constructor(cb: () => void) {
                this.cb = cb;
                resizeCallbacks.push(cb);
            }
            observe = vi.fn();
            disconnect = vi.fn();
        }
        globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        globalThis.ResizeObserver = OriginalResizeObserver;
    });

    it('covers notice states: noUav, beforeFlight, loading, loadError, waiting, noTrack, stale, and other-mission fix', () => {
        // 1. noUav + no location -> noLocation fallback
        const {rerender} = render(
            <MissionMonitoring mission={makeMission({uavId: null, status: 'DRAFT', latitude: null, longitude: null})} />,
        );
        expect(screen.getByRole('status').textContent).toBe('missionMonitor.noUav');
        expect(screen.getByText('missionMonitor.noLocation')).toBeTruthy();

        // 2. beforeFlight (CONFIRMED, not live, not COMPLETED/FAILED)
        rerender(<MissionMonitoring mission={makeMission({status: 'CONFIRMED'})} />);
        expect(screen.getByRole('status').textContent).toBe('missionMonitor.beforeFlight');
        expect(screen.getByText('missionMonitor.phase.planned')).toBeTruthy();

        // 3. loading (isPending)
        mockTelemetryState.isPending = true;
        rerender(<MissionMonitoring mission={makeMission({status: 'IN_PROGRESS'})} />);
        expect(screen.getByRole('status').textContent).toBe('missionMonitor.loading');

        // 4. loadError
        mockTelemetryState.isPending = false;
        mockTelemetryState.isError = true;
        rerender(<MissionMonitoring mission={makeMission({status: 'READY'})} />);
        expect(screen.getByRole('status').textContent).toBe('missionMonitor.loadError');

        // 5. waiting (live + no ownFix because missionId mismatches)
        mockTelemetryState.isError = false;
        mockTelemetryState.data = makeFix({missionId: 999});
        rerender(<MissionMonitoring mission={makeMission({status: 'IN_PROGRESS'})} />);
        expect(screen.getByRole('status').textContent).toBe('missionMonitor.waiting');
        expect(screen.getByText('missionMonitor.phase.live')).toBeTruthy();

        // 6. noTrack (COMPLETED + no fix)
        mockTelemetryState.data = null;
        rerender(<MissionMonitoring mission={makeMission({status: 'COMPLETED'})} />);
        expect(screen.getByRole('status').textContent).toBe('missionMonitor.noTrack');
        expect(screen.getByText('missionMonitor.phase.ended')).toBeTruthy();

        // 7. FAILED + stale fix with null numeric fields
        mockTelemetryState.data = makeFix({
            missionId: null as unknown as number,
            altitudeAglMeters: null as unknown as number,
            groundSpeedMs: null as unknown as number,
            batteryPct: null as unknown as number,
            rtkStatus: null as unknown as string,
            satellites: null as unknown as number,
            headingDeg: null as unknown as number,
            stale: true,
            ageSeconds: 45,
        });
        rerender(<MissionMonitoring mission={makeMission({status: 'FAILED', latitude: null, longitude: null})} />);
        expect(screen.queryByRole('status')).toBeNull();
        expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(4);

        // 8. live + stale fix + low battery (<=25)
        mockTelemetryState.data = makeFix({stale: true, batteryPct: 20, ageSeconds: 30});
        rerender(<MissionMonitoring mission={makeMission({status: 'IN_PROGRESS'})} />);
        expect(screen.getByRole('status').textContent).toContain('missionMonitor.stale');
    });

    it('renders live telemetry stats, polygon flight plan with takeoff, ResizeObserver, resetView, and circle flight plan', async () => {
        mockTelemetryState.data = makeFix({stale: false, batteryPct: 80, satellites: 14, headingDeg: 180});
        const polygonPlan = {
            areaType: 'POLYGON' as const,
            centerLatitude: 21.03,
            centerLongitude: 105.85,
            vertices: [[21.02, 105.84], [21.04, 105.84], [21.04, 105.86]] as [number, number][],
            areaSquareMeters: 25000,
            altitudeAglMeters: 60,
            targetGsdCm: 2.5,
            forwardOverlap: 80,
            sideOverlap: 70,
            sensors: ['RGB', 'THERMAL'],
            takeoffLatitude: 21.025,
            takeoffLongitude: 105.845,
            radiusMeters: null,
        };

        const {rerender, unmount} = render(
            <MissionMonitoring mission={makeMission({status: 'IN_PROGRESS', flightPlan: polygonPlan as never})} />,
        );

        expect(screen.getByText('missionMonitor.live')).toBeTruthy();
        expect(screen.getByText(/DATE:2026-06-01/)).toBeTruthy();
        expect(screen.getByText('2.5 ha')).toBeTruthy();
        expect(screen.getByText('flightSpec.sensor.RGB.name, flightSpec.sensor.THERMAL.name')).toBeTruthy();
        expect(screen.getByText(/missionMonitor\.planned/)).toBeTruthy();
        expect(screen.getByText(/missionMonitor\.satellites/)).toBeTruthy();

        await waitFor(() => expect(mapInstances.length).toBe(1));
        expect(leafletMocks.polygon).toHaveBeenCalled();
        expect(leafletMocks.marker).toHaveBeenCalled();

        // Trigger ResizeObserver callback
        act(() => {
            resizeCallbacks.forEach(cb => cb());
        });
        expect(mapInstances[0].invalidateSize).toHaveBeenCalled();

        // Trigger MapLayerToolbar reset-view
        fireEvent.click(screen.getByText('reset-view'));
        expect(mapInstances[0].setView).toHaveBeenCalledWith([21.03, 105.85], 15);

        // Switch to CIRCLE flight plan without areaSquareMeters & without takeoff
        const circlePlan = {
            ...polygonPlan,
            areaType: 'CIRCLE' as const,
            vertices: [[21.03, 105.85]] as [number, number][],
            radiusMeters: 300,
            areaSquareMeters: 0,
            takeoffLatitude: null,
            takeoffLongitude: null,
        };
        rerender(<MissionMonitoring mission={makeMission({status: 'READY', flightPlan: circlePlan as never})} />);
        await waitFor(() => expect(leafletMocks.circle).toHaveBeenCalled());
        expect(screen.getByText('missionMonitor.areaType.CIRCLE')).toBeTruthy();

        // Switch to fallback circleMarker (no plan) + no fix
        mockTelemetryState.data = null;
        rerender(<MissionMonitoring mission={makeMission({status: 'IN_PROGRESS', flightPlan: null})} />);
        await waitFor(() => expect(leafletMocks.circleMarker).toHaveBeenCalled());

        unmount();
        expect(mapInstances[0].remove).toHaveBeenCalled();
    });
});
