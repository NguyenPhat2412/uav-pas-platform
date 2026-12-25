// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

let shouldFailWebGL = false;
let mockLocale: 'en' | 'vi' = 'en';

vi.mock('next/image', () => ({
    default: ({fill: _fill, unoptimized: _unoptimized, ...props}: React.ImgHTMLAttributes<HTMLImageElement> & {fill?: boolean; unoptimized?: boolean}) => {
        void _fill;
        void _unoptimized;
        // eslint-disable-next-line @next/next/no-img-element
        return <img {...props} alt={props.alt ?? ''} />;
    },
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode} & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('next/dynamic', () => ({
    default: (loader: () => Promise<React.ComponentType<Record<string, unknown>>>) => {
        return function DynamicStub(props: Record<string, unknown>) {
            const [Comp, setComp] = React.useState<React.ComponentType<Record<string, unknown>> | null>(null);
            React.useEffect(() => {
                let alive = true;
                void loader().then(resolved => {
                    if (alive) setComp(() => resolved);
                });
                return () => {
                    alive = false;
                };
            }, []);
            return Comp ? <Comp {...props} /> : null;
        };
    },
}));

vi.mock('three', async () => {
    const actual = await vi.importActual<typeof import('three')>('three');
    class FakeWebGLRenderer {
        domElement = document.createElement('canvas');
        shadowMap = {enabled: false, type: 0};
        toneMapping = 0;
        toneMappingExposure = 1;
        outputColorSpace = '';
        setPixelRatio = vi.fn();
        setSize = vi.fn();
        render = vi.fn();
        dispose = vi.fn();
        setAnimationLoop = vi.fn((cb: (() => void) | null) => {
            if (cb) {
                cb();
                cb();
            }
        });
        constructor() {
            if (shouldFailWebGL) {
                throw new Error('WebGL context unavailable');
            }
        }
    }
    return {
        ...actual,
        WebGLRenderer: FakeWebGLRenderer,
    };
});

vi.mock('three/examples/jsm/controls/OrbitControls.js', async () => {
    const actual = await vi.importActual<typeof import('three')>('three');
    class FakeOrbitControls {
        target = new actual.Vector3();
        enableDamping = false;
        dampingFactor = 0.05;
        minDistance = 0;
        maxDistance = 100;
        maxPolarAngle = Math.PI;
        update = vi.fn();
        dispose = vi.fn();
    }
    return {OrbitControls: FakeOrbitControls};
});

const leafletMarkerClicks: Array<() => void> = [];
const leafletMock = {
    map: vi.fn(() => {
        const instance = {
            setView: vi.fn(),
            remove: vi.fn(),
            invalidateSize: vi.fn(),
            fitBounds: vi.fn(),
            flyTo: vi.fn(),
            getZoom: vi.fn(() => 10),
        };
        instance.setView.mockReturnValue(instance);
        return instance;
    }),
    layerGroup: vi.fn(() => {
        const grp = {
            addTo: vi.fn(),
            clearLayers: vi.fn(),
        };
        grp.addTo.mockReturnValue(grp);
        return grp;
    }),
    tileLayer: vi.fn(() => {
        const tl = {addTo: vi.fn(), remove: vi.fn()};
        tl.addTo.mockReturnValue(tl);
        return tl;
    }),
    circle: vi.fn(() => ({addTo: vi.fn()})),
    divIcon: vi.fn(() => ({})),
    marker: vi.fn(() => {
        const mk = {
            bindTooltip: vi.fn(),
            on: vi.fn((ev: string, fn: () => void) => {
                if (ev === 'click') leafletMarkerClicks.push(fn);
                return mk;
            }),
            addTo: vi.fn(),
        };
        mk.bindTooltip.mockReturnValue(mk);
        mk.addTo.mockReturnValue(mk);
        return mk;
    }),
    latLngBounds: vi.fn(() => ({pad: vi.fn(() => ({}))})),
    control: {
        scale: vi.fn(() => ({addTo: vi.fn(), remove: vi.fn()})),
    },
};

vi.mock('leaflet', () => ({
    default: leafletMock,
    ...leafletMock,
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: mockLocale,
        t: (key: string, params?: Record<string, string | number>) => {
            if (!params) return key;
            return `${key}:${Object.values(params).join(',')}`;
        },
        formatDate: (v: string) => v || '—',
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, fullName: 'Admin Op', email: 'admin@uav.vn', role: 'ADMIN'},
        permissionsReady: true,
        can: () => true,
        hasRole: () => true,
    }),
}));

import {UavModelViewer} from '@/components/visuals/UavModelViewer';
import {UavPanel} from '@/components/uav/UavPanel';
import {UavLifecyclePanel} from '@/components/uav/UavLifecyclePanel';
import {UavHealthAnalyticsSection} from '@/components/uav/UavHealthAnalyticsSection';
import {AdminFleetMapPanel} from '@/components/uav/AdminFleetMapPanel';
import {FleetMap} from '@/components/uav/FleetMap';
import {Mission3DReplayAndTerrainCard} from '@/components/mission/Mission3DReplayAndTerrainCard';
import {MissionInspectionReportCard} from '@/components/mission/MissionInspectionReportCard';
import {ApiError} from '@/lib/api';

function makeQueryClient() {
    return new QueryClient({
        defaultOptions: {
            queries: {retry: false, gcTime: 0},
            mutations: {retry: false},
        },
    });
}

function renderWithQuery(ui: React.ReactElement) {
    const qc = makeQueryClient();
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

function jsonResp(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {'Content-Type': 'application/json'},
    });
}

const SAMPLE_UAVS = [
    {
        id: 101,
        model: 'Matrice 350 RTK',
        serialNumber: 'UAV-350-001',
        manufacturer: 'DJI',
        status: 'AVAILABLE',
        stationId: 1,
        stationName: 'Hanoi Hub',
    },
    {
        id: 102,
        model: 'Hexa SAR-600',
        serialNumber: 'UAV-600-002',
        manufacturer: 'AeroVN',
        status: 'MAINTENANCE',
        stationId: 2,
        stationName: 'Danang Base',
    },
];

const SAMPLE_STATIONS = [
    {id: 1, code: 'HN-01', name: 'Hanoi Hub', status: 'ACTIVE', latitude: 21.0285, longitude: 105.8542},
    {id: 2, code: 'DN-02', name: 'Danang Base', status: 'ACTIVE', latitude: 16.0544, longitude: 108.2022},
];

const SAMPLE_HEALTH = {
    averageHealthScore: 84.5,
    optimalCount: 5,
    attentionCount: 2,
    criticalCount: 1,
    profiles: [
        {
            uavId: 101,
            model: 'Matrice 350 RTK',
            serialNumber: 'UAV-350-001',
            airframeClass: 'QUADCOPTER_RTK',
            healthScore: 92,
            healthTier: 'OPTIMAL',
            batteryStateOfHealthPct: 95,
            motorHealthPct: 96,
            totalFlightHours: 42.5,
            completedMissionsCount: 18,
            estimatedBatteryCycles: 34,
            predictedRemainingHours: 120,
            recommendation: 'Nominal condition.',
        },
        {
            uavId: 102,
            model: 'Hexa SAR-600',
            serialNumber: 'UAV-600-002',
            airframeClass: 'HEXACOPTER_SAR',
            healthScore: 72,
            healthTier: 'ATTENTION',
            batteryStateOfHealthPct: 79,
            motorHealthPct: 80,
            totalFlightHours: 110,
            completedMissionsCount: 44,
            estimatedBatteryCycles: 120,
            predictedRemainingHours: 15,
            recommendation: 'Schedule bearing lubrication.',
        },
        {
            uavId: 103,
            model: 'VTOL LongRange',
            serialNumber: 'UAV-VTOL-003',
            airframeClass: 'VTOL_FIXED_WING',
            healthScore: 55,
            healthTier: 'CRITICAL',
            batteryStateOfHealthPct: 62,
            motorHealthPct: 68,
            totalFlightHours: 230,
            completedMissionsCount: 90,
            estimatedBatteryCycles: 280,
            predictedRemainingHours: 2,
            recommendation: 'Immediate pack replacement.',
        },
    ],
};

const SAMPLE_REPLAY = {
    missionId: 501,
    missionCode: 'MSN-501',
    uavSerialNumber: 'UAV-350-001',
    uavModel: 'Matrice 350 RTK',
    airframeClass: 'QUADCOPTER_RTK' as const,
    totalDistanceMeters: 1450,
    maxAltitudeMeters: 85,
    minClearanceMeters: 42,
    terrainClearanceSafe: true,
    samples: [
        {
            timestamp: '2026-01-01T08:00:00Z',
            latitude: 21.0285,
            longitude: 105.8542,
            altitudeAglMeters: 45,
            terrainElevationMeters: 12,
            clearanceMeters: 45,
            groundSpeedMs: 8.2,
            pitchDeg: -4.5,
            rollDeg: 1.2,
            headingDeg: 90,
            gimbalPitchDeg: -45,
            batteryPct: 92,
            distanceFromStartMeters: 0,
        },
        {
            timestamp: '2026-01-01T08:01:00Z',
            latitude: 21.03,
            longitude: 105.86,
            altitudeAglMeters: 85,
            terrainElevationMeters: 18,
            clearanceMeters: 85,
            groundSpeedMs: 12.4,
            pitchDeg: -7.0,
            rollDeg: -2.1,
            headingDeg: 105,
            gimbalPitchDeg: -60,
            batteryPct: 78,
            distanceFromStartMeters: 720,
        },
        {
            timestamp: '2026-01-01T08:02:00Z',
            latitude: 21.032,
            longitude: 105.866,
            altitudeAglMeters: 60,
            terrainElevationMeters: 15,
            clearanceMeters: 60,
            groundSpeedMs: 6.0,
            pitchDeg: -2.0,
            rollDeg: 0.4,
            headingDeg: 180,
            gimbalPitchDeg: -30,
            batteryPct: 68,
            distanceFromStartMeters: 1450,
        },
    ],
};

const SAMPLE_INSPECTION_REPORT = {
    missionId: 501,
    missionCode: 'MSN-501',
    title: 'Solar Grid Survey',
    missionType: 'INSPECTION',
    status: 'COMPLETED',
    certificateCode: 'CERT-2026-501',
    locationName: 'Bac Ninh Solar Park',
    uavModel: 'Matrice 350 RTK',
    uavSerialNumber: 'UAV-350-001',
    airframeClass: 'QUADCOPTER_RTK',
    operatorName: 'Pilot Minh',
    stationName: 'Hanoi Hub',
    permitReference: 'CAAV-9981',
    permitStatus: 'VERIFIED',
    preflightPassed: true,
    totalDistanceMeters: 1450,
    maxAltitudeMeters: 85,
    waypointCount: 14,
    mediaCount: 2,
    customerRating: 5,
    deliverablePins: [
        {
            mediaId: 901,
            fileName: 'ortho_tile_01.tif',
            latitude: 21.0285,
            longitude: 105.8542,
            altitudeMeters: 65,
            phaseLabel: 'CRUISE',
            waypointIndex: 3,
            uploadedAt: '2026-01-01T09:00:00Z',
        },
        {
            mediaId: 902,
            fileName: 'thermal_panel_02.jpg',
            latitude: 21.0295,
            longitude: 105.8562,
            altitudeMeters: 52,
            phaseLabel: 'INSPECT',
            waypointIndex: 7,
            uploadedAt: '2026-01-01T09:05:00Z',
        },
    ],
};

beforeEach(() => {
    shouldFailWebGL = false;
    mockLocale = 'en';
    leafletMarkerClicks.length = 0;
    document.cookie = 'XSRF-TOKEN=test-xsrf';
    window.history.replaceState(null, '', '/');

    class MockResizeObserver {
        callback: ResizeObserverCallback;
        constructor(cb: ResizeObserverCallback) {
            this.callback = cb;
        }
        observe(target: Element) {
            Object.defineProperty(target, 'clientWidth', {configurable: true, value: 480});
            Object.defineProperty(target, 'clientHeight', {configurable: true, value: 260});
            this.callback([], this as unknown as ResizeObserver);
        }
        unobserve() {}
        disconnect() {}
    }
    global.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
    if (!HTMLDialogElement.prototype.showModal) {
        HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
            this.open = true;
        };
    }
    if (!HTMLDialogElement.prototype.close) {
        HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
            this.open = false;
        };
    }
    window.print = vi.fn();
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('UavModelViewer', () => {
    it('renders 3D stage, exercises camera presets, airframes, HUD telemetry, keyboard rotation, 2D tabs and expand dialog', () => {
        render(
            <UavModelViewer
                serial="UAV-350-001"
                model="Matrice 350 RTK"
                status="IN_USE"
                altitudeM={72.4}
                speedMps={11.5}
                batteryPct={20}
                attitude={{pitchDeg: -5.2, rollDeg: 1.4, headingDeg: 145, gimbalPitchDeg: -50}}
            />,
        );

        expect(screen.getByText(/3D WEBGL · UAV-350-001/)).toBeTruthy();
        expect(screen.getByText('ALT 72.4m')).toBeTruthy();
        expect(screen.getByText('SPD 11.5m/s')).toBeTruthy();
        expect(screen.getByText('BAT 20%')).toBeTruthy();

        const stage = screen.getByRole('img', {name: /3D UAV-350-001/i});
        fireEvent.keyDown(stage, {key: 'ArrowLeft'});
        fireEvent.keyDown(stage, {key: 'ArrowRight', shiftKey: true});
        fireEvent.keyDown(stage, {key: 'ArrowUp'});
        fireEvent.keyDown(stage, {key: 'ArrowDown'});
        fireEvent.keyDown(stage, {key: 'Enter'});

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

        fireEvent.click(screen.getByRole('button', {name: /2D CAD/}));
        expect(screen.getByAltText('2D CAD Blueprint UAV-350-001')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: '2D Sheet'}));
        expect(screen.getByAltText('2D Turnaround UAV-350-001')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /console\.viewer\.expand/}));
        const dialog = screen.getByRole('dialog');
        expect(dialog).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.close'}));
        expect(screen.queryByRole('dialog')).toBeNull();

        // Backdrop click close
        fireEvent.click(screen.getByRole('button', {name: /console\.viewer\.expand/}));
        fireEvent.click(screen.getByRole('dialog'));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('falls back to static blueprint image when WebGLRenderer throws and hides expand in compact mode', async () => {
        shouldFailWebGL = true;
        render(<UavModelViewer compact serial="UAV-FALLBACK" status="AVAILABLE" />);
        await waitFor(() => {
            expect(screen.getByAltText(/3D UAV-FALLBACK/)).toBeTruthy();
        });
        expect(screen.queryByRole('button', {name: /console\.viewer\.expand/})).toBeNull();
    });
});

describe('UavPanel, UavHealthAnalyticsSection & UavLifecyclePanel', () => {
    it('loads fleet table, creates UAV, opens detail drawer, switches tabs and runs lifecycle actions', async () => {
        const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
            const method = (init?.method ?? 'GET').toUpperCase();
            if (url.includes('/health-analytics')) return jsonResp(SAMPLE_HEALTH);
            if (url.includes('/history')) {
                return jsonResp({
                    content: [
                        {
                            id: 1,
                            fromStatus: 'AVAILABLE',
                            toStatus: 'MAINTENANCE',
                            reason: 'Motor inspection',
                            changedBy: 'Tech A',
                            createdAt: '2026-01-01T10:00:00Z',
                        },
                    ],
                    totalElements: 1,
                    totalPages: 1,
                    number: 0,
                    size: 20,
                });
            }
            if (url.includes('/maintenance') && method === 'POST') {
                return jsonResp({...SAMPLE_UAVS[0], status: 'MAINTENANCE'});
            }
            if (url.includes('/station/') && method === 'PUT') {
                return jsonResp({...SAMPLE_UAVS[0], stationId: 2, stationName: 'Danang Base'});
            }
            if (url.includes('/stations')) {
                return jsonResp({content: SAMPLE_STATIONS, totalElements: 2, totalPages: 1, number: 0, size: 100});
            }
            if (url.match(/\/uavs\/\d+$/) && method === 'GET') {
                return jsonResp(SAMPLE_UAVS[0]);
            }
            if (url.includes('/uavs') && method === 'POST') {
                return jsonResp({
                    id: 109,
                    model: 'Mavic 3E',
                    serialNumber: 'UAV-M3E-009',
                    manufacturer: 'DJI',
                    status: 'AVAILABLE',
                }, 201);
            }
            if (url.includes('/uavs')) {
                return jsonResp({content: SAMPLE_UAVS, totalElements: 2, totalPages: 1, number: 0, size: 100});
            }
            return jsonResp({});
        });

        renderWithQuery(<UavPanel />);

        await waitFor(() => {
            expect(screen.getAllByText('Matrice 350 RTK').length).toBeGreaterThan(0);
        });

        // Create UAV form
        fireEvent.click(screen.getByRole('button', {name: /opsAssets\.uav\.add/}));
        fireEvent.change(document.getElementById('uav-model')!, {target: {value: 'Mavic 3E'}});
        fireEvent.change(document.getElementById('uav-serial')!, {target: {value: 'UAV-M3E-009'}});
        fireEvent.change(document.getElementById('uav-maker')!, {target: {value: 'DJI'}});
        fireEvent.change(document.getElementById('uav-registration')!, {target: {value: 'VN-01'}});
        fireEvent.change(document.getElementById('uav-weight')!, {target: {value: '9.2'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uav.create'}));

        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([u, init]) => String(u).includes('/uavs') && (init?.method ?? 'GET') === 'POST')).toBe(true);
        });

        // Click detail button in merged UAV table to open detail drawer
        const inspectBtns = screen.getAllByRole('button', {name: 'opsAssets.uav.openDetail'});
        fireEvent.click(inspectBtns[0]);

        await waitFor(() => {
            expect(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.maintenance'})).toBeTruthy();
        });

        expect(screen.queryByRole('button', {name: 'opsAssets.uav.close3d'})).toBeNull();

        // An existing UAV without registration is flagged and can be completed in place
        expect(screen.getByText('opsAssets.uav.registrationMissing')).toBeTruthy();
        fireEvent.change(document.getElementById('uav-edit-registration')!, {target: {value: 'VN-UAV-7'}});
        fireEvent.change(document.getElementById('uav-edit-weight')!, {target: {value: '9.2'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uav.saveRegistration'}));
        await waitFor(() => {
            const put = fetchMock.mock.calls.find(([u, init]) => /\/uavs\/\d+$/.test(String(u)) && init?.method === 'PUT');
            expect(JSON.parse(String(put?.[1]?.body))).toMatchObject({registrationNumber: 'VN-UAV-7', maxTakeoffWeightKg: 9.2});
        });

        // Switch to maintenance tab and submit maintenance reason
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.maintenance'}));
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.enterMaintenance'}));
        fireEvent.change(screen.getByLabelText(/opsAssets\.uavLifecycle\.label\.maintenance/), {
            target: {value: 'Scheduled ESC check'},
        });
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.submit.maintenance'}));

        await waitFor(() => {
            expect(screen.getByText('opsAssets.uavLifecycle.success.maintenance')).toBeTruthy();
        });

        // Switch to assignment tab and assign station
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.assignment'}));
        fireEvent.change(screen.getByLabelText(/opsAssets\.uavLifecycle\.targetStation/), {target: {value: '2'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.confirmStation'}));

        await waitFor(() => {
            expect(screen.getByText('opsAssets.uavLifecycle.success.station')).toBeTruthy();
        });

        // Activity tab
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.activity'}));
        await waitFor(() => {
            expect(screen.getByText(/Tech A/)).toBeTruthy();
        });
    });

    it('covers UavLifecyclePanel error codes, stale reload retry, recover & permission branches', async () => {
        const onBusy = vi.fn();
        let refreshResult = false;
        const onRefresh = vi.fn(async () => refreshResult);

        vi.spyOn(global, 'fetch').mockImplementation(async () => {
            return jsonResp({code: 'UAV_HAS_ACTIVE_MISSION', message: 'UAV_HAS_ACTIVE_MISSION'}, 409);
        });

        const {rerender} = renderWithQuery(
            <UavLifecyclePanel
                uav={{
                    id: 102,
                    model: 'Hexa SAR-600',
                    serialNumber: 'UAV-600-002',
                    manufacturer: 'AeroVN',
                    status: 'MAINTENANCE',
                    stationId: 1,
                    stationName: 'Hanoi Hub',
                }}
                mode="maintenance"
                stations={SAMPLE_STATIONS}
                canReadStations={true}
                onRefresh={onRefresh}
                onBusy={onBusy}
            />,
        );

        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.completeMaintenance'}));
        fireEvent.change(screen.getByLabelText(/opsAssets\.uavLifecycle\.label\.complete/), {
            target: {value: 'Passed bench test'},
        });
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.submit.complete'}));

        await waitFor(() => {
            expect(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.reloadStatus'})).toBeTruthy();
        });

        // Click reload status when onRefresh succeeds
        refreshResult = true;
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.reloadStatus'}));
        await waitFor(() => {
            expect(screen.queryByRole('button', {name: 'opsAssets.uavLifecycle.reloadStatus'})).toBeNull();
        });

        // Assignment mode without read stations permission and non-available UAV
        rerender(
            <QueryClientProvider client={makeQueryClient()}>
                <UavLifecyclePanel
                    uav={{
                        id: 103,
                        model: 'Active Drone',
                        serialNumber: 'UAV-ACT-003',
                        manufacturer: 'DJI',
                        status: 'IN_USE',
                        stationId: 1,
                        stationName: 'Hanoi Hub',
                    }}
                    mode="assignment"
                    stations={SAMPLE_STATIONS}
                    canReadStations={false}
                    onRefresh={onRefresh}
                    onBusy={onBusy}
                />
            </QueryClientProvider>,
        );
        expect(screen.getByText('opsAssets.uavLifecycle.busyNote')).toBeTruthy();
        expect(screen.getByText('opsAssets.uavLifecycle.needStationRead')).toBeTruthy();

        // Also exercise Vietnamese locale in UavHealthAnalyticsSection and error state returning null
        mockLocale = 'vi';
        vi.spyOn(global, 'fetch').mockRejectedValueOnce(new ApiError(500, 'Err', 'Down', '/health-analytics'));
        const {container} = renderWithQuery(<UavHealthAnalyticsSection />);
        await waitFor(() => {
            expect(container.innerHTML).toBe('');
        });
    });
});

describe('AdminFleetMapPanel, FleetMap, Mission3DReplayAndTerrainCard & MissionInspectionReportCard', () => {
    it('renders AdminFleetMapPanel with FleetMap, filters UAVs, selects active mission UAV and shows replay + inspection cards', async () => {
        vi.spyOn(global, 'fetch').mockImplementation(async input => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
            if (url.includes('fleet-map')) {
                return jsonResp({
                    generatedAt: '2026-01-01T10:00:00Z',
                    stations: [
                        {id: 1, name: 'Hanoi Hub', latitude: 21.0285, longitude: 105.8542, uavCount: 2},
                    ],
                    uavs: [
                        {
                            id: 101,
                            model: 'Matrice 350 RTK',
                            serialNumber: 'UAV-350-001',
                            manufacturer: 'DJI',
                            status: 'IN_USE',
                            stationName: 'Hanoi Hub',
                            positionSource: 'TELEMETRY',
                            latitude: 21.0285,
                            longitude: 105.8542,
                            lastMaintenanceAt: '2025-12-20T08:00:00Z',
                            activeMission: {
                                id: 501,
                                code: 'MSN-501',
                                title: 'Solar Grid Survey',
                                status: 'IN_PROGRESS',
                                locationName: 'Bac Ninh Solar Park',
                                startTime: '2026-01-01T08:00:00Z',
                            },
                        },
                        {
                            id: 102,
                            model: 'Hexa SAR-600',
                            serialNumber: 'UAV-600-002',
                            manufacturer: 'AeroVN',
                            status: 'AVAILABLE',
                            stationName: 'Hanoi Hub',
                            positionSource: 'STATION',
                            latitude: 21.0285,
                            longitude: 105.8542,
                            lastMaintenanceAt: null,
                            activeMission: null,
                        },
                        {
                            id: 103,
                            model: 'Unlocated VTOL',
                            serialNumber: 'UAV-003',
                            manufacturer: 'AeroVN',
                            status: 'INACTIVE',
                            stationName: null,
                            positionSource: 'NONE',
                            latitude: null,
                            longitude: null,
                            lastMaintenanceAt: null,
                            activeMission: null,
                        },
                    ],
                });
            }
            if (url.includes('/history')) {
                return jsonResp({
                    content: [
                        {
                            id: 1,
                            fromStatus: 'AVAILABLE',
                            toStatus: 'IN_USE',
                            reason: 'Mission dispatch',
                            changedBy: 'Ops Lead',
                            createdAt: '2026-01-01T07:50:00Z',
                        },
                    ],
                    totalElements: 25,
                    totalPages: 2,
                    number: 0,
                    size: 20,
                });
            }
            if (url.includes('telemetry-replay') || url.includes('replay')) {
                return jsonResp(SAMPLE_REPLAY);
            }
            if (url.includes('inspection-report')) {
                return jsonResp(SAMPLE_INSPECTION_REPORT);
            }
            return jsonResp({});
        });

        renderWithQuery(<AdminFleetMapPanel />);

        await waitFor(() => {
            expect(screen.getByText('Matrice 350 RTK')).toBeTruthy();
        });

        // No redundant manual refresh button
        expect(screen.queryByRole('button', {name: 'admin.fleetMap.refresh'})).toBeNull();

        // Search filter (no match then match)
        const searchInput = screen.getByPlaceholderText('admin.fleetMap.search');
        fireEvent.change(searchInput, {target: {value: 'NONEXISTENT'}});
        expect(screen.getByText('admin.fleetMap.emptyFilter')).toBeTruthy();
        fireEvent.change(searchInput, {target: {value: ''}});

        // Select UAV 101 to open detail section + Mission3DReplayAndTerrainCard + MissionInspectionReportCard
        fireEvent.click(screen.getByRole('button', {name: /Matrice 350 RTK/}));

        await waitFor(() => {
            expect(screen.getByText('CERT-2026-501')).toBeTruthy();
            expect(screen.getByText(/3D Flight Attitude HUD/)).toBeTruthy();
        });

        // Close detail
        fireEvent.click(screen.getByRole('button', {name: 'admin.fleetMap.closeDetail'}));
        expect(screen.queryByText('CERT-2026-501')).toBeNull();
    });

    it('exercises FleetMap toolbar resetView, station radius toggle and marker click callback', async () => {
        const onSelect = vi.fn();
        renderWithQuery(
            <FleetMap
                uavs={[
                    {
                        id: 101,
                        model: 'M350',
                        serialNumber: 'SN-1',
                        manufacturer: 'DJI',
                        status: 'AVAILABLE',
                        stationId: 1,
                        stationName: 'HN',
                        positionSource: 'STATION',
                        latitude: 21.0285,
                        longitude: 105.8542,
                        lastMaintenanceAt: null,
                        activeMission: null,
                    },
                    {
                        id: 102,
                        model: 'M350-B',
                        serialNumber: 'SN-2',
                        manufacturer: 'DJI',
                        status: 'IN_USE',
                        stationId: 1,
                        stationName: 'HN',
                        positionSource: 'TELEMETRY',
                        latitude: 21.0285,
                        longitude: 105.8542,
                        lastMaintenanceAt: null,
                        activeMission: null,
                    },
                ]}
                stations={[{id: 1, name: 'HN', latitude: 21.0285, longitude: 105.8542, uavCount: 2}]}
                selectedId={101}
                onSelect={onSelect}
                labels={{
                    aria: 'Fleet Map',
                    uav: u => u.serialNumber,
                    station: s => s.name,
                }}
            />,
        );

        await waitFor(() => {
            expect(leafletMarkerClicks.length).toBeGreaterThan(0);
        });

        act(() => {
            leafletMarkerClicks[0]();
        });
        expect(onSelect).toHaveBeenCalledWith(101);

        // Toggle station radius & reset view via MapLayerToolbar buttons
        const buttons = screen.getAllByRole('button');
        for (const btn of buttons) {
            fireEvent.click(btn);
        }
    });

    it('exercises Mission3DReplayAndTerrainCard playback, speed, scrubber, reset and low-clearance branch', async () => {
        vi.useFakeTimers({shouldAdvanceTime: true});
        vi.spyOn(global, 'fetch').mockResolvedValue(
            jsonResp({...SAMPLE_REPLAY, terrainClearanceSafe: false, minClearanceMeters: 11}),
        );

        renderWithQuery(
            <Mission3DReplayAndTerrainCard
                missionId={501}
                missionCode="MSN-501"
                uavSerial="UAV-350-001"
                uavModel="Matrice 350 RTK"
                status="IN_PROGRESS"
            />,
        );

        await waitFor(() => {
            expect(screen.getByText(/Low Clearance/)).toBeTruthy();
        });

        // Switch speed 1x -> 2x
        fireEvent.click(screen.getByRole('button', {name: '1x'}));
        expect(screen.getByRole('button', {name: '2x'})).toBeTruthy();

        // Start playback and let timer advance through frames and wrap back to 0
        fireEvent.click(screen.getByRole('button', {name: /Replay 3D/}));
        expect(screen.getByRole('button', {name: /Pause/})).toBeTruthy();

        await act(async () => {
            vi.advanceTimersByTime(1200);
        });

        // Scrub range slider & Reset
        const slider = screen.getByLabelText('3D telemetry timeline scrubber');
        fireEvent.change(slider, {target: {value: '1'}});
        expect(screen.getByText(/Frame 2\/3/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /Reset/}));
        expect(screen.getByText(/Frame 1\/3/)).toBeTruthy();

        vi.useRealTimers();
    });

    it('exercises MissionInspectionReportCard slider, pin selection, download callback, print and partial/empty states', async () => {
        const onDownload = vi.fn();
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(jsonResp(SAMPLE_INSPECTION_REPORT));

        renderWithQuery(
            <MissionInspectionReportCard
                missionId={501}
                onDownloadMedia={onDownload}
                downloadingMediaId={null}
            />,
        );

        await waitFor(() => {
            expect(screen.getByText('COMPLIANT · CERTIFIED')).toBeTruthy();
        });

        // Print button
        fireEvent.click(screen.getByRole('button', {name: /Print \/ PDF Certificate/}));
        expect(window.print).toHaveBeenCalled();

        // Comparison slider
        const slider = screen.getByLabelText('Before and after comparison slider');
        fireEvent.change(slider, {target: {value: '75'}});
        expect(screen.getByText('75%')).toBeTruthy();

        // Select second pin & download
        fireEvent.click(screen.getByText('thermal_panel_02.jpg'));
        const downloadButtons = screen.getAllByRole('button', {name: /Download/});
        fireEvent.click(downloadButtons[1]);
        expect(onDownload).toHaveBeenCalledWith(902);

        // Render partial/empty pins in Vietnamese locale
        cleanup();
        mockLocale = 'vi';
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(
            jsonResp({
                ...SAMPLE_INSPECTION_REPORT,
                status: 'IN_PROGRESS',
                preflightPassed: false,
                deliverablePins: [],
                mediaCount: 0,
                customerRating: null,
            }),
        );
        renderWithQuery(<MissionInspectionReportCard missionId={502} />);
        await waitFor(() => {
            expect(screen.getByText('ĐANG BAY / ĐẠT MỘT PHẦN')).toBeTruthy();
            expect(screen.getByText(/Chưa có tệp bàn giao gắn tọa độ/)).toBeTruthy();
        });
    });
});
