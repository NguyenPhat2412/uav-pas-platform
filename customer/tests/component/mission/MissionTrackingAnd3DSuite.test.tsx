// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const h = vi.hoisted(() => ({
    locale: 'vi' as 'vi' | 'en',
    telemetry: {
        data: null as Record<string, unknown> | null,
        isPending: false,
        isError: false,
    },
    replay: {
        data: null as Record<string, unknown> | null,
        isLoading: false,
        isError: false,
    },
    orderTracking: {
        data: null as Record<string, unknown> | null,
        isSuccess: false,
    },
    orderSummary: {
        data: null as Record<string, number> | null,
        isSuccess: false,
    },
    realtimeSync: {
        wsConnected: false,
    },
    inspectionReport: {
        data: null as Record<string, unknown> | null,
        isLoading: false,
        isError: false,
    },
    airspaceZones: [] as Record<string, unknown>[],
    setBasemap: vi.fn(),
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode } & Record<string, unknown>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('leaflet/dist/leaflet.css', () => ({}));

vi.mock('leaflet', () => {
    const chain = () => {
        const obj = {
            addTo: vi.fn(() => obj),
            bindTooltip: vi.fn(() => obj),
            bindPopup: vi.fn(() => obj),
            on: vi.fn(() => obj),
            remove: vi.fn(),
            clearLayers: vi.fn(),
            getBounds: vi.fn(() => ({extend: vi.fn(), pad: vi.fn(() => ({}))})),
        };
        return obj;
    };
    const makeMap = () => {
        const m = {
            setView: vi.fn(() => m),
            fitBounds: vi.fn(() => m),
            invalidateSize: vi.fn(),
            remove: vi.fn(),
            on: vi.fn(),
        };
        return m;
    };
    return {
        default: {
            map: vi.fn(() => makeMap()),
            layerGroup: vi.fn(() => chain()),
            tileLayer: vi.fn(() => chain()),
            polygon: vi.fn(() => chain()),
            polyline: vi.fn(() => chain()),
            circle: vi.fn(() => chain()),
            circleMarker: vi.fn(() => chain()),
            marker: vi.fn(() => chain()),
            divIcon: vi.fn((opts: unknown) => opts),
            latLngBounds: vi.fn(() => ({
                extend: vi.fn(),
                pad: vi.fn(() => ({})),
            })),
            control: {scale: vi.fn(() => ({addTo: vi.fn(), remove: vi.fn()}))},
        },
        map: vi.fn(() => makeMap()),
        layerGroup: vi.fn(() => chain()),
        tileLayer: vi.fn(() => chain()),
        polygon: vi.fn(() => chain()),
        polyline: vi.fn(() => chain()),
        circle: vi.fn(() => chain()),
        circleMarker: vi.fn(() => chain()),
        marker: vi.fn(() => chain()),
        divIcon: vi.fn((opts: unknown) => opts),
        latLngBounds: vi.fn(() => ({
            extend: vi.fn(),
            pad: vi.fn(() => ({})),
        })),
        control: {scale: vi.fn(() => ({addTo: vi.fn(), remove: vi.fn()}))},
    };
});

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: h.locale,
        t: (key: string, params?: Record<string, unknown>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
        formatDate: (v: string) => `DATE(${v})`,
    }),
}));

vi.mock('@/lib/map-config', async importOriginal => {
    const actual = await importOriginal<typeof import('@/lib/map-config')>();
    return {
        ...actual,
        useMapConfig: () => ({
            config: {defaultCenter: [10.77, 106.66] as [number, number], defaultZoom: 11, showScaleBar: true},
            basemap: actual.MAP_BASEMAP_ORDER[0],
            setBasemap: h.setBasemap,
        }),
        syncScaleControl: vi.fn(),
    };
});

vi.mock('@/hooks/useTelemetry', () => ({
    useMissionTelemetry: () => h.telemetry,
    useMissionTelemetryReplay: () => h.replay,
}));

vi.mock('@/hooks/useCustomerProjects', () => ({
    useOrderTracking: () => h.orderTracking,
    useOrderSummary: () => h.orderSummary,
    useOrderRealtimeSync: () => h.realtimeSync,
}));

vi.mock('@/lib/realtime-ws', () => ({
    getRealtimeStatus: () => (h.realtimeSync.wsConnected ? 'connected' : 'disconnected'),
    subscribeRealtimeStatus: () => () => {},
}));

vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissionInspectionReport: () => h.inspectionReport,
}));

vi.mock('@/hooks/useAirspace', () => ({
    useAirspaceZones: () => ({data: h.airspaceZones}),
}));

vi.mock('@/components/visuals/UavModelViewer', () => ({
    UavModelViewer: ({serial, model}: { serial?: string; model?: string }) => (
        <div data-testid="uav-model-viewer-stub">{serial}|{model}</div>
    ),
}));

import {MissionMonitoring} from '@/components/mission/customer/MissionMonitoring';
import {OrderTrackingPathMap} from '@/components/mission/customer/OrderTrackingPathMap';
import {Mission3DReplayAndTerrainCard} from '@/components/mission/Mission3DReplayAndTerrainCard';
import {
    isFlightFinishedAwaitingHandover,
    OrderDeliveryTrackingCard,
} from '@/components/mission/customer/OrderDeliveryTrackingCard';
import {OrderStatusBar} from '@/components/mission/customer/OrderStatusBar';
import {MissionInspectionReportCard} from '@/components/mission/MissionInspectionReportCard';
import {MissionPermitUpsertForm} from '@/components/mission/MissionPermitUpsertForm';
import type {Mission} from '@/types/mission.types';

const baseMission = (over: Partial<Mission> = {}): Mission => ({
    id: 42,
    code: 'MSN-042',
    title: 'Solar Farm Inspection',
    missionType: 'SURVEY',
    status: 'IN_FLIGHT',
    priority: 'NORMAL',
    locationName: 'Ninh Thuan Solar',
    latitude: 11.56,
    longitude: 108.98,
    uavId: 7,
    reviewed: false,
    flightPlan: {
        areaType: 'POLYGON',
        centerLatitude: 11.56,
        centerLongitude: 108.98,
        vertices: [[11.55, 108.97], [11.57, 108.97], [11.57, 108.99]],
        takeoffLatitude: 11.555,
        takeoffLongitude: 108.975,
        altitudeAglMeters: 85,
        targetGsdCm: 2.5,
        forwardOverlap: 80,
        sideOverlap: 70,
        areaSquareMeters: 45000,
        sensors: ['RGB', 'THERMAL'],
    },
    ...over,
} as Mission);

const sampleReplay = {
    airframeClass: 'QUADCOPTER_RTK',
    uavSerialNumber: 'UAV-77',
    uavModel: 'Matrice 350 RTK',
    totalDistanceMeters: 1850,
    terrainClearanceSafe: true,
    minClearanceMeters: 42,
    maxAltitudeMeters: 95,
    samples: [
        {
            recordedAt: '2026-06-01T08:00:00Z',
            distanceFromStartMeters: 0,
            terrainElevationMeters: 12,
            altitudeAglMeters: 60,
            clearanceMeters: 60,
            groundSpeedMs: 8.2,
            batteryPct: 92,
            pitchDeg: 2,
            rollDeg: -1,
            headingDeg: 90,
            gimbalPitchDeg: -45,
        },
        {
            recordedAt: '2026-06-01T08:01:00Z',
            distanceFromStartMeters: 900,
            terrainElevationMeters: 20,
            altitudeAglMeters: 75,
            clearanceMeters: 55,
            groundSpeedMs: 9.4,
            batteryPct: 81,
            pitchDeg: 4,
            rollDeg: 2,
            headingDeg: 180,
            gimbalPitchDeg: -60,
        },
        {
            recordedAt: '2026-06-01T08:02:00Z',
            distanceFromStartMeters: 1850,
            terrainElevationMeters: 18,
            altitudeAglMeters: 45,
            clearanceMeters: 42,
            groundSpeedMs: 6.1,
            batteryPct: 68,
            pitchDeg: -1,
            rollDeg: 0,
            headingDeg: 270,
            gimbalPitchDeg: -90,
        },
    ],
};

beforeEach(() => {
    h.locale = 'vi';
    h.telemetry = {data: null, isPending: false, isError: false};
    h.replay = {data: null, isLoading: false, isError: false};
    h.orderTracking = {data: null, isSuccess: false};
    h.orderSummary = {data: null, isSuccess: false};
    h.realtimeSync = {wsConnected: false};
    h.inspectionReport = {data: null, isLoading: false, isError: false};
    h.airspaceZones = [];
    h.setBasemap.mockReset();

    vi.stubGlobal(
        'ResizeObserver',
        class {
            cb: ResizeObserverCallback;
            constructor(cb: ResizeObserverCallback) {
                this.cb = cb;
            }
            observe() {
                this.cb([], this as unknown as ResizeObserver);
            }
            disconnect() {}
            unobserve() {}
        },
    );
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('MissionMonitoring', () => {
    it('renders live telemetry, polygon flight plan, simulated track and map toolbar actions', async () => {
        h.telemetry = {
            isPending: false,
            isError: false,
            data: {
                missionId: 42,
                latitude: 11.562,
                longitude: 108.982,
                altitudeAglMeters: 84,
                groundSpeedMs: 7.5,
                batteryPct: 22,
                rtkStatus: 'RTK_FIXED',
                satellites: 18,
                ageSeconds: 4,
                stale: false,
                headingDeg: 120,
                recordedAt: '2026-06-01T08:05:00Z',
            },
        };
        h.orderTracking = {
            isSuccess: true,
            data: {
                activeSimulation: true,
                waypoints: [[11.55, 108.97], [11.57, 108.99]],
                track: [[11.55, 108.97], [11.562, 108.982]],
                position: {latitude: 11.562, longitude: 108.982, headingDeg: 120},
            },
        };
        h.replay = {data: sampleReplay, isLoading: false, isError: false};

        render(<MissionMonitoring mission={baseMission()}/>);

        expect(screen.getByText('missionMonitor.live')).toBeTruthy();
        expect(screen.getByText('84 m')).toBeTruthy();
        expect(screen.getByText('22%')).toBeTruthy();
        expect(screen.getByText('RTK_FIXED')).toBeTruthy();
        expect(screen.getByText('missionMonitor.planTitle')).toBeTruthy();

        await waitFor(() => {
            expect(screen.getByRole('application')).toBeTruthy();
        });

        // Reset view button inside MapLayerToolbar
        const buttons = screen.getAllByRole('button');
        buttons.forEach(btn => fireEvent.click(btn));
    });

    it('covers notice variants: noUav, beforeFlight, loading, error, waiting, stale, noLocation, circle and point plans', async () => {
        // noUav + noLocation
        const {rerender} = render(
            <MissionMonitoring
                mission={baseMission({uavId: null, latitude: null, longitude: null, flightPlan: null})}
            />,
        );
        expect(screen.getByText('missionMonitor.noUav')).toBeTruthy();
        expect(screen.getByText('missionMonitor.noLocation')).toBeTruthy();

        // beforeFlight + CIRCLE plan
        rerender(
            <MissionMonitoring
                mission={baseMission({
                    status: 'SCHEDULED',
                    flightPlan: {
                        areaType: 'CIRCLE',
                        centerLatitude: 11.56,
                        centerLongitude: 108.98,
                        vertices: [[11.56, 108.98]],
                        radiusMeters: 250,
                        altitudeAglMeters: 60,
                        targetGsdCm: 3,
                        forwardOverlap: 75,
                        sideOverlap: 65,
                        sensors: ['RGB'],
                    } as Mission['flightPlan'],
                })}
            />,
        );
        expect(screen.getByText('missionMonitor.beforeFlight')).toBeTruthy();

        // loading
        h.telemetry = {data: null, isPending: true, isError: false};
        rerender(<MissionMonitoring mission={baseMission({flightPlan: null})}/>);
        expect(screen.getByText('missionMonitor.loading')).toBeTruthy();

        // error
        h.telemetry = {data: null, isPending: false, isError: true};
        rerender(<MissionMonitoring mission={baseMission({flightPlan: null})}/>);
        expect(screen.getByText('missionMonitor.loadError')).toBeTruthy();

        // ended with noTrack
        h.telemetry = {data: null, isPending: false, isError: false};
        rerender(<MissionMonitoring mission={baseMission({status: 'COMPLETED', flightPlan: null})}/>);
        expect(screen.getByText('missionMonitor.noTrack')).toBeTruthy();

        // live waiting (fix belongs to another mission)
        h.telemetry = {data: {missionId: 999, latitude: 11, longitude: 108, ageSeconds: 2, stale: false, recordedAt: '2026-06-01T08:00:00Z'}, isPending: false, isError: false};
        rerender(<MissionMonitoring mission={baseMission({status: 'IN_FLIGHT', flightPlan: null})}/>);
        expect(screen.getByText('missionMonitor.waiting')).toBeTruthy();

        // live stale with null telemetry subfields
        h.telemetry = {
            data: {
                missionId: 42,
                latitude: 11.56,
                longitude: 108.98,
                altitudeAglMeters: null,
                groundSpeedMs: null,
                batteryPct: null,
                rtkStatus: null,
                satellites: null,
                ageSeconds: 45,
                stale: true,
                recordedAt: '2026-06-01T08:00:00Z',
            },
            isPending: false,
            isError: false,
        };
        rerender(<MissionMonitoring mission={baseMission({status: 'IN_FLIGHT', flightPlan: null})}/>);
        expect(screen.getByRole('status').textContent).toContain('missionMonitor.stale');
    });
});

describe('OrderTrackingPathMap & OrderDeliveryTrackingCard & OrderStatusBar', () => {
    it('renders OrderTrackingPathMap with waypoints, track, position and fallbackCenter', async () => {
        const {rerender} = render(
            <OrderTrackingPathMap
                waypoints={[[10.77, 106.66], [10.78, 106.67], [Number.NaN, 106.67] as unknown as [number, number]]}
                track={[[10.77, 106.66], [10.775, 106.665]]}
                position={{latitude: 10.775, longitude: 106.665, headingDeg: 45}}
                fallbackCenter={[10.77, 106.66]}
                ariaLabel="Tracking Map"
                plannedLabel="Planned"
                flownLabel="Flown"
                uavLabel="UAV"
            />,
        );
        expect(screen.getByRole('region', {name: 'Tracking Map'})).toBeTruthy();
        expect(screen.getByText('Planned')).toBeTruthy();

        await waitFor(() => {
            rerender(
                <OrderTrackingPathMap
                    waypoints={null}
                    track={null}
                    position={null}
                    fallbackCenter={[10.77, 106.66]}
                    ariaLabel="Tracking Map"
                    plannedLabel="Planned"
                    flownLabel="Flown"
                    uavLabel="UAV"
                />,
            );
        });
    });

    it('verifies isFlightFinishedAwaitingHandover helper and OrderDeliveryTrackingCard states', () => {
        expect(isFlightFinishedAwaitingHandover('DRAFT', null)).toBe(false);
        expect(isFlightFinishedAwaitingHandover('IN_FLIGHT', null)).toBe(false);
        expect(isFlightFinishedAwaitingHandover('IN_FLIGHT', {status: 'IN_FLIGHT', progressPct: 100, activeSimulation: true})).toBe(true);
        expect(isFlightFinishedAwaitingHandover('IN_PROGRESS', {status: 'IN_PROGRESS', progressPct: 80, activeSimulation: false})).toBe(true);
        expect(isFlightFinishedAwaitingHandover('IN_FLIGHT', {status: 'IN_FLIGHT', progressPct: 50, activeSimulation: true})).toBe(false);

        h.realtimeSync = {wsConnected: true};
        h.orderTracking = {
            isSuccess: true,
            data: {
                status: 'IN_FLIGHT',
                progressPct: 62,
                activeSimulation: true,
                etaMinutes: 12,
                battery: 78,
                link: 'ONLINE',
                waypoints: [[10.7, 106.6], [10.8, 106.7]],
                track: [[10.7, 106.6], [10.75, 106.65]],
                position: {latitude: 10.75, longitude: 106.65, headingDeg: 80},
            },
        };
        const {rerender} = render(<OrderDeliveryTrackingCard mission={baseMission({status: 'IN_FLIGHT'})}/>);
        expect(screen.getByText('marketplaceShop.trackingLiveBadge')).toBeTruthy();
        expect(screen.getByText('62%')).toBeTruthy();
        expect(screen.getByText('78%')).toBeTruthy();

        // Awaiting handover
        h.orderTracking = {
            isSuccess: true,
            data: {
                status: 'IN_FLIGHT',
                progressPct: 100,
                activeSimulation: false,
                etaMinutes: 0,
                battery: null,
                link: 'IDLE',
            },
        };
        rerender(<OrderDeliveryTrackingCard mission={baseMission({status: 'IN_FLIGHT'})}/>);
        expect(screen.getAllByText('marketplaceShop.flightCompletedAwaitingHandover').length).toBeGreaterThan(0);

        // Idle without snapshot across statuses
        h.orderTracking = {isSuccess: false, data: null};
        h.realtimeSync = {wsConnected: false};
        rerender(<OrderDeliveryTrackingCard mission={baseMission({status: 'PENDING_PROVIDER'})}/>);
        expect(screen.getByText('marketplaceShop.trackingIdle')).toBeTruthy();
        rerender(<OrderDeliveryTrackingCard mission={baseMission({status: 'SCHEDULED'})}/>);
        rerender(<OrderDeliveryTrackingCard mission={baseMission({status: 'DELIVERED'})}/>);
        rerender(<OrderDeliveryTrackingCard mission={baseMission({status: 'REVIEWED', reviewed: true})}/>);
        rerender(<OrderDeliveryTrackingCard mission={baseMission({status: 'DRAFT'})}/>);
    });

    it('renders OrderStatusBar in linkMode and interactive button mode with showAllTab', () => {
        h.orderSummary = {
            isSuccess: true,
            data: {pending: 3, scheduled: 120, inFlight: 1, delivered: 0, toReview: 2},
        };
        const onSelect = vi.fn();
        const {rerender} = render(
            <OrderStatusBar activeGroup="PENDING" onSelectGroup={onSelect} showAllTab/>,
        );
        expect(screen.getByText('99+')).toBeTruthy();
        fireEvent.click(screen.getByText('marketplaceShop.ordersAll'));
        expect(onSelect).toHaveBeenCalledWith('');
        fireEvent.click(screen.getByText('marketplaceShop.ordersScheduled'));
        expect(onSelect).toHaveBeenCalledWith('SCHEDULED');

        rerender(<OrderStatusBar linkMode activeGroup=""/>);
        const links = screen.getAllByRole('link');
        expect(links.length).toBe(5);
    });
});

describe('Mission3DReplayAndTerrainCard', () => {
    it('renders loading, error, playback controls, scrubber, speed toggle, reset, and low clearance EN mode', () => {
        vi.useFakeTimers();
        h.replay = {data: null, isLoading: true, isError: false};
        const {rerender, container} = render(<Mission3DReplayAndTerrainCard missionId={42} missionCode="MSN-042"/>);
        expect(container.querySelector('.animate-pulse')).toBeTruthy();

        h.replay = {data: null, isLoading: false, isError: true};
        rerender(<Mission3DReplayAndTerrainCard missionId={42}/>);
        expect(container.firstChild).toBeNull();

        h.replay = {data: sampleReplay, isLoading: false, isError: false};
        rerender(<Mission3DReplayAndTerrainCard missionId={42} missionCode="MSN-042"/>);
        expect(screen.getByTestId('uav-model-viewer-stub').textContent).toContain('UAV-77');
        expect(screen.getByRole('img', {name: /Biểu đồ độ cao địa hình/i})).toBeTruthy();

        // Play, advance timers to loop end
        fireEvent.click(screen.getByRole('button', {name: /Phát lại 3D/i}));
        fireEvent.click(screen.getByRole('button', {name: '1x'}));
        expect(screen.getByRole('button', {name: '2x'})).toBeTruthy();
        act(() => {
            vi.advanceTimersByTime(1500);
        });

        // Scrub and reset
        const slider = screen.getByRole('slider');
        fireEvent.change(slider, {target: {value: '1'}});
        expect(screen.getByText(/Khung 2\/3/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /Đặt lại/i}));
        expect(screen.getByText(/Khung 1\/3/)).toBeTruthy();

        // English + low clearance + insufficient samples
        h.locale = 'en';
        h.replay = {
            data: {...sampleReplay, terrainClearanceSafe: false, minClearanceMeters: 8, samples: [sampleReplay.samples[0]]},
            isLoading: false,
            isError: false,
        };
        rerender(<Mission3DReplayAndTerrainCard missionId={42} missionCode="MSN-042"/>);
        expect(screen.getByText(/Low Clearance/i)).toBeTruthy();
        expect(screen.getByText(/Insufficient telemetry samples/i)).toBeTruthy();
    });
});

describe('MissionInspectionReportCard & MissionPermitUpsertForm', () => {
    it('renders MissionInspectionReportCard across loading, error, compliant, partial, pending, slider, pins and print', () => {
        const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
        const onDownload = vi.fn();

        h.inspectionReport = {data: null, isLoading: true, isError: false};
        const {rerender, container} = render(
            <MissionInspectionReportCard missionId={42} onDownloadMedia={onDownload}/>,
        );
        expect(container.querySelector('.animate-pulse')).toBeTruthy();

        h.inspectionReport = {data: null, isLoading: false, isError: true};
        rerender(<MissionInspectionReportCard missionId={42} onDownloadMedia={onDownload}/>);
        expect(container.firstChild).toBeNull();

        h.inspectionReport = {
            isLoading: false,
            isError: false,
            data: {
                missionId: 42,
                missionCode: 'MSN-042',
                title: 'Solar Audit',
                locationName: 'Ninh Thuan',
                missionType: 'INSPECTION',
                status: 'COMPLETED',
                certificateCode: 'CERT-2026-042',
                uavModel: 'Matrice 350 RTK',
                permitReference: 'CAAV-099',
                permitStatus: 'APPROVED',
                preflightPassed: true,
                totalDistanceMeters: 2100,
                maxAltitudeMeters: 90,
                waypointCount: 18,
                mediaCount: 2,
                customerRating: 5,
                deliverablePins: [
                    {
                        mediaId: 101,
                        fileName: 'ortho-01.tif',
                        latitude: 11.561234,
                        longitude: 108.981234,
                        altitudeMeters: 82,
                        phaseLabel: 'SURVEY',
                        waypointIndex: 4,
                        uploadedAt: '2026-06-01T09:00:00Z',
                    },
                    {
                        mediaId: 102,
                        fileName: 'thermal-02.jpg',
                        latitude: 11.562,
                        longitude: 108.982,
                        altitudeMeters: 80,
                        phaseLabel: 'INSPECT',
                        waypointIndex: 9,
                        uploadedAt: '2026-06-01T09:05:00Z',
                    },
                ],
            },
        };
        rerender(<MissionInspectionReportCard missionId={42} onDownloadMedia={onDownload} downloadingMediaId={102}/>);
        expect(screen.getByText('CERT-2026-042')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /In \/ Xuất PDF/i}));
        expect(printSpy).toHaveBeenCalled();

        fireEvent.change(screen.getByRole('slider'), {target: {value: '75'}});
        expect(screen.getByText('75%')).toBeTruthy();

        fireEvent.click(screen.getByText('thermal-02.jpg'));
        const downloadBtns = screen.getAllByRole('button', {name: /Tải/i});
        fireEvent.click(downloadBtns[0]);
        expect(onDownload).toHaveBeenCalledWith(101);

        // EN partial + empty pins
        h.locale = 'en';
        h.inspectionReport = {
            isLoading: false,
            isError: false,
            data: {
                ...(h.inspectionReport.data as Record<string, unknown>),
                status: 'IN_FLIGHT',
                preflightPassed: false,
                deliverablePins: [],
            },
        };
        rerender(<MissionInspectionReportCard missionId={42}/>);
        expect(screen.getByText('IN FLIGHT / PARTIAL')).toBeTruthy();
        expect(screen.getByText(/No geotagged media deliverables/i)).toBeTruthy();

        // Pending
        h.inspectionReport = {
            isLoading: false,
            isError: false,
            data: {
                ...(h.inspectionReport.data as Record<string, unknown>),
                waypointCount: 0,
                mediaCount: 0,
                customerRating: null,
            },
        };
        rerender(<MissionInspectionReportCard missionId={42}/>);
        expect(screen.getByText('PENDING FLIGHT EXECUTION')).toBeTruthy();
        printSpy.mockRestore();
    });

    it('exercises MissionPermitUpsertForm inputs, orphan attachment, file upload, cancel and submit', () => {
        const onDraftChange = vi.fn();
        const onUploadScan = vi.fn();
        const onCancel = vi.fn();
        const onSave = vi.fn();

        const {container} = render(
            <MissionPermitUpsertForm
                draft={{
                    permitNumber: 'CAAV-001',
                    permitAuthority: 'Cục Tác chiến',
                    validFrom: '2026-06-01T08:00',
                    validUntil: '2026-06-02T18:00',
                    maxAltitudeMeters: '120',
                    permitMediaId: '999',
                    notes: 'Test note',
                }}
                fieldErrors={{}}
                sortedMediaOptions={[
                    {
                        id: 1,
                        missionId: 42,
                        mediaRole: 'PERMIT_SCAN',
                        media: {id: 50, originalName: 'permit.pdf', contentType: 'application/pdf', sizeBytes: 1024},
                    } as never,
                ]}
                canUpload
                busy={false}
                saving={false}
                uploading={false}
                onDraftChange={onDraftChange}
                onUploadScan={onUploadScan}
                onCancel={onCancel}
                onSave={onSave}
            />,
        );

        // Trigger change on all inputs, select, textarea
        const textInputs = container.querySelectorAll('input:not([type="file"])');
        textInputs.forEach(input => {
            fireEvent.change(input, {target: {value: '2026-06-03T10:00'}});
        });
        const select = container.querySelector('select');
        if (select) fireEvent.change(select, {target: {value: '50'}});
        const textarea = container.querySelector('textarea');
        if (textarea) fireEvent.change(textarea, {target: {value: 'Updated notes'}});

        // Execute updater callbacks passed to onDraftChange
        for (const call of onDraftChange.mock.calls) {
            const updater = call[0] as (prev: Record<string, string>) => Record<string, string>;
            updater({
                permitNumber: '',
                permitAuthority: '',
                validFrom: '',
                validUntil: '',
                maxAltitudeMeters: '',
                permitMediaId: '',
                notes: '',
            });
        }

        const fileInput = container.querySelector('input[type="file"]');
        if (fileInput) {
            const file = new File(['pdf'], 'scan.pdf', {type: 'application/pdf'});
            fireEvent.change(fileInput, {target: {files: [file]}});
            expect(onUploadScan).toHaveBeenCalledWith(file);
        }

        const form = container.querySelector('form')!;
        fireEvent.submit(form);
        expect(onSave).toHaveBeenCalled();

        const cancelBtn = screen.getByRole('button', {name: 'common.cancel'});
        fireEvent.click(cancelBtn);
        expect(onCancel).toHaveBeenCalled();
    });
});
