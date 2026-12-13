// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {defaultFlightPlan} from '@/types/flight-plan.types';

const sampleMission = {
    id: 400,
    code: 'MSN-400',
    title: 'Khảo sát trang trại Đồng Nai',
    description: 'Khảo sát bản đồ độ cao',
    missionType: 'MAPPING',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    latitude: 10.95,
    longitude: 106.85,
    locationName: 'Biên Hòa, Đồng Nai',
    requestedDate: '2026-05-10',
    startTime: '2026-05-10T07:00:00Z',
    expectedEndTime: '2026-05-10T09:00:00Z',
    createdAt: '2026-05-01T08:00:00Z',
    ownerId: 5,
    uavId: 12,
    uavModel: 'DJI Matrice 350 RTK',
    uavSerialNumber: 'M350-001',
    operatorName: 'Phi công A',
    stationName: 'Trạm Đồng Nai',
    flightPlan: {
        ...defaultFlightPlan(),
        areaType: 'POLYGON' as const,
        takeoffLatitude: 10.95,
        takeoffLongitude: 106.85,
        vertices: [[10.95, 106.85], [10.96, 106.85], [10.96, 106.86], [10.95, 106.86]] as [number, number][],
        altitudeAglMeters: 90,
        radiusMeters: 300,
        permitSupport: true,
    },
    media: [
        {id: 1, mediaRole: 'OUTPUT', createdAt: '2026-05-10T08:00:00Z', media: {id: 101, originalName: 'aerial.jpg', contentType: 'image/jpeg', size: 250_000}},
        {id: 2, mediaRole: 'DOCUMENT', createdAt: '2026-05-10T08:30:00Z', media: {id: 102, originalName: 'report.pdf', contentType: 'application/pdf', size: 512_000}},
    ],
    events: [
        {id: 1, type: 'CREATED', createdAt: '2026-05-01T08:00:00Z', actor: 'Customer'},
    ],
};

const mocks = vi.hoisted(() => {
    const mapOn = vi.fn();
    const mapObj = {
        setView: vi.fn().mockReturnThis(),
        fitBounds: vi.fn().mockReturnThis(),
        getZoom: vi.fn(() => 12),
        on: mapOn.mockReturnThis(),
        invalidateSize: vi.fn(),
        remove: vi.fn(),
    };
    const layerGroupObj = {
        addTo: vi.fn().mockReturnThis(),
        clearLayers: vi.fn(),
    };
    const tileLayerObj = {addTo: vi.fn().mockReturnThis(), remove: vi.fn()};
    const shapeObj = {addTo: vi.fn().mockReturnThis(), bindTooltip: vi.fn().mockReturnThis(), on: vi.fn().mockReturnThis()};
    return {
        push: vi.fn(),
        replace: vi.fn(),
        mapOn,
        mapObj,
        leaflet: {
            map: vi.fn(() => mapObj),
            layerGroup: vi.fn(() => layerGroupObj),
            tileLayer: vi.fn(() => tileLayerObj),
            marker: vi.fn(() => shapeObj),
            circleMarker: vi.fn(() => shapeObj),
            circle: vi.fn(() => shapeObj),
            polygon: vi.fn(() => shapeObj),
            polyline: vi.fn(() => shapeObj),
            divIcon: vi.fn(() => ({})),
            latLngBounds: vi.fn(() => ({isValid: () => true, pad: vi.fn().mockReturnThis()})),
            control: {scale: vi.fn(() => ({addTo: vi.fn(), remove: vi.fn()}))},
        },
        missionDetail: {isPending: false, isError: false, error: null as Error | null, data: null as unknown, refetch: vi.fn()},
        missionsList: {isPending: false, isError: false, error: null as Error | null, data: {content: [] as unknown[], totalElements: 0, totalPages: 1}, refetch: vi.fn()},
        savedSites: {isPending: false, data: [] as unknown[]},
        saveSiteAsync: vi.fn(async () => ({})),
        deleteSiteAsync: vi.fn(async () => ({})),
        cancelMissionAsync: vi.fn(async () => ({})),
        submitMissionAsync: vi.fn(async () => ({})),
        deleteMissionAsync: vi.fn(async () => ({})),
        downloadUrl: vi.fn(async () => ({url: 'https://cdn/file'})),
        confirmDialog: vi.fn(async () => true),
    };
});

vi.mock('leaflet', () => ({...mocks.leaflet, default: mocks.leaflet}));
vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: mocks.push, replace: mocks.replace}),
    useParams: () => ({id: '400'}),
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
        formatCurrency: (n: number) => `${n} ₫`,
        formatDate: (v: Date | string) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 16)),
    }),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 5, role: 'ROLE_PILOT'}, can: () => true, permissionsReady: true}),
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: () => mocks.confirmDialog(),
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/components/visuals/UavModelViewer', () => ({
    UavModelViewer: () => <div data-testid="uav-3d-stub" />,
}));
vi.mock('@/components/mission/customer/MissionMonitoring', () => ({
    MissionMonitoring: () => <div data-testid="mission-monitoring-stub" />,
}));
vi.mock('@/components/mission/customer/OrderDeliveryTrackingCard', () => ({
    OrderDeliveryTrackingCard: () => <div data-testid="delivery-tracking-stub" />,
}));
vi.mock('@/components/mission/MissionInspectionReportCard', () => ({
    MissionInspectionReportCard: () => <div data-testid="inspection-stub" />,
}));
vi.mock('@/components/mission/MissionPermitCard', () => ({
    MissionPermitCard: () => <div data-testid="permit-stub" />,
}));
vi.mock('@/components/mission/customer/MissionHandoverReviewCard', () => ({
    MissionHandoverReviewCard: () => <div data-testid="handover-stub" />,
}));
vi.mock('@/components/marketplace/escrow/CustomerMissionMarketplaceCard', () => ({
    CustomerMissionMarketplaceCard: () => <div data-testid="mp-card-stub" />,
}));
vi.mock('@/components/weather/PreflightWeatherCard', () => ({
    PreflightWeatherCard: () => <div data-testid="preflight-weather-stub" />,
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
vi.mock('@/hooks/useAirspace', () => ({
    useAirspaceZones: () => ({data: []}),
}));
vi.mock('@/hooks/useSiteWeather', () => ({
    useSiteWeather: () => ({data: null, isPending: false, isError: false}),
}));
vi.mock('@/hooks/useUavs', () => ({
    useUav: () => ({data: {id: 12, model: 'DJI Matrice 350 RTK', serialNumber: 'M350-001'}}),
}));
vi.mock('@/hooks/useCustomerProjects', () => ({
    useOrderSummary: () => ({isSuccess: true, data: {all: 2, pending: 0, confirmed: 0, inFlight: 1, completed: 1, cancelled: 0}}),
    useOrderGroupMissions: () => ({isPending: false, data: []}),
    useOrderRealtimeSync: () => {},
    useCustomerProjects: () => ({isPending: false, data: {content: [{id: 1, name: 'Farm Alpha'}], totalElements: 1}}),
}));
vi.mock('@/hooks/useMedia', () => ({
    useMediaDownloadUrls: (ids: number[]) => ids.map(id => ({data: {url: `https://cdn/img-${id}.jpg`}, isError: false})),
    useImageExif: () => ({
        isPending: false,
        isError: false,
        data: {
            DateTimeOriginal: new Date('2026-05-10T08:00:00Z'),
            Make: 'DJI',
            Model: 'M350',
            latitude: 10.95,
            longitude: 106.85,
            GPSAltitude: 95,
            RelativeAltitude: 90,
            GimbalPitchDegree: -45,
            GimbalYawDegree: 10,
            GimbalRollDegree: 0,
            FlightYawDegree: 180,
            ExifImageWidth: 4000,
            ExifImageHeight: 3000,
        },
    }),
}));
vi.mock('@/hooks/useMissionWorkflow', () => ({
    useCustomerMissionWorkflow: () => ({
        downloadMedia: mocks.downloadUrl,
    }),
}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useMission: () => mocks.missionDetail,
    useMissionDetail: () => ({
        detail: mocks.missionDetail,
        events: {isPending: false, data: sampleMission.events},
        media: {isPending: false, data: sampleMission.media},
        timeline: {isPending: false, data: sampleMission.events},
        reload: vi.fn(),
    }),
    useServices: () => ({data: [{id: 1, name: 'Mapping'}]}),
    useMissions: () => mocks.missionsList,
    useSavedFlightSites: () => mocks.savedSites,
    useMissionActions: () => ({
        createSite: {mutateAsync: mocks.saveSiteAsync, isPending: false, error: null},
        deleteSite: {mutateAsync: mocks.deleteSiteAsync, isPending: false, error: null},
        clone: {mutateAsync: vi.fn(async () => ({id: 401})), isPending: false, error: null},
        cancel: {mutateAsync: mocks.cancelMissionAsync, isPending: false, error: null},
        submit: {mutateAsync: mocks.submitMissionAsync, isPending: false, error: null},
        remove: {mutateAsync: mocks.deleteMissionAsync, isPending: false, error: null},
    }),
}));

import {
    nextPlanFromMapClick,
    parseCoordinate,
    parsePastedCoordinatePair,
    roundCoord,
} from '@/components/mission/customer/location-picker-helpers';
import {LocationPicker} from '@/components/mission/customer/LocationPicker';
import {applySavedSiteToForm, SavedFlightSitesBar} from '@/components/mission/customer/SavedFlightSitesBar';
import {MissionErrorSummary, MissionFields} from '@/components/mission/customer/MissionFields';
import {MissionMarketplaceBanner} from '@/components/mission/customer/MissionMarketplaceBanner';
import {MissionReviewSummaryList} from '@/components/mission/customer/MissionReviewSummaryList';
import {MediaPreview} from '@/components/mission/customer/MediaPreview';
import {ExifPanel} from '@/components/mission/customer/ExifPanel';
import {MissionFiles} from '@/components/mission/customer/MissionFiles';
import {MissionProgress} from '@/components/mission/customer/MissionProgress';
import {MissionResources} from '@/components/mission/customer/MissionResources';
import {MissionRequestDetails} from '@/components/mission/MissionRequestDetails';
import {SiteWeather} from '@/components/mission/customer/SiteWeather';
import CustomerMissionDetailPage from '@/components/mission/customer/CustomerMissionDetail';
import CustomerMissionsListPage from '@/components/mission/customer/CustomerMissionsList';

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

describe('location-picker-helpers, LocationPicker, MissionFields, FlightSpecFields & SavedFlightSitesBar', () => {
    it('tests coordinate parsing and map click plan updates', () => {
        expect(roundCoord(10.12345678)).toBe(10.123457);
        expect(parseCoordinate('10.5', 90)).toBe(10.5);
        expect(parseCoordinate('100', 90)).toBeNull();
        expect(parseCoordinate('abc', 90)).toBeNull();
        expect(parsePastedCoordinatePair('10.7769, 106.7009')).toEqual([10.7769, 106.7009]);
        expect(parsePastedCoordinatePair('invalid')).toBeNull();

        const base = defaultFlightPlan();
        expect(nextPlanFromMapClick(base, 'takeoff', [10.7, 106.6]).takeoffLatitude).toBe(10.7);
        expect(nextPlanFromMapClick(base, 'POLYGON', [10.7, 106.6]).vertices.length).toBe(1);
        expect(nextPlanFromMapClick(base, 'CIRCLE', [10.7, 106.6]).areaType).toBe('CIRCLE');
    });

    it('renders LocationPicker, switches tools, handles map clicks, coordinate paste, and geolocation', async () => {
        const onChange = vi.fn();
        Object.defineProperty(navigator, 'geolocation', {
            configurable: true,
            value: {
                getCurrentPosition: (ok: PositionCallback) => ok({coords: {latitude: 10.8, longitude: 106.7}} as GeolocationPosition),
            },
        });

        render(
            <LocationPicker
                plan={sampleMission.flightPlan}
                onChange={onChange}
            />
        );
        await waitFor(() => expect(mocks.leaflet.map).toHaveBeenCalled());

        // Trigger map click
        const clickHandler = mocks.mapOn.mock.calls.find(c => c[0] === 'click')?.[1];
        clickHandler?.({latlng: {lat: 10.97, lng: 106.87}});
        expect(onChange).toHaveBeenCalled();

        // Click toolbar buttons (tools, undo, clear, locate)
        const btns = screen.getAllByRole('button');
        for (const b of btns) {
            if (!(b as HTMLButtonElement).disabled) fireEvent.click(b);
        }

        // Switching to CIRCLE immediately seeds center + radius (never empty vertices)
        const circleRadio = screen.getByRole('radio', {name: 'planner.tool.circle'});
        fireEvent.click(circleRadio);
        const lastCall = onChange.mock.calls.at(-1)?.[0];
        expect(lastCall?.areaType).toBe('CIRCLE');
        expect(lastCall?.vertices?.length).toBe(1);
        expect(lastCall?.radiusMeters).toBeGreaterThanOrEqual(50);

        // No manual lat/lng inputs or basemap switcher rendered
        expect(document.querySelector('#mission-latitude')).toBeNull();
        expect(document.querySelector('#mission-longitude')).toBeNull();
        expect(document.querySelector('#planner-basemap')).toBeNull();
    });

    it('renders MissionFields, FlightSpecFields, MissionErrorSummary, SavedFlightSitesBar, MissionMarketplaceBanner & MissionReviewSummaryList', async () => {
        const onChange = vi.fn();
        const form = {
            title: 'Test Flight',
            description: 'Notes',
            missionType: 'MAPPING' as const,
            serviceId: 1,
            priority: 'NORMAL' as const,
            latitude: 10.95,
            longitude: 106.85,
            locationName: 'Đồng Nai',
            requestedDate: '2026-05-10',
            startTime: '2026-05-10T07:00',
            expectedEndTime: '2026-05-10T09:00',
            flightPlan: sampleMission.flightPlan,
        };
        mocks.savedSites = {
            isPending: false,
            data: [{id: 1, name: 'Farm 1', defaultMissionType: 'MAPPING', latitude: 10.95, longitude: 106.85, locationName: 'Đồng Nai', flightPlan: sampleMission.flightPlan}],
        };

        const {nextForm} = applySavedSiteToForm(form as never, mocks.savedSites.data[0] as never);
        expect(nextForm.locationName).toBe('Đồng Nai');

        render(
            <div>
                <MissionErrorSummary errors={{title: 'Required title'}} />
                <SavedFlightSitesBar form={form as never} onApply={vi.fn()} />
                <MissionFields
                    form={form as never}
                    onChange={onChange}
                    services={[{id: 1, name: 'Mapping', missionType: 'MAPPING', basePrice: 1_000_000} as never]}
                    errors={{title: 'Err'}}
                />
                <MissionMarketplaceBanner
                    listing={{id: 10, title: 'Phun thuốc T40', basePriceVnd: 350_000, pricingModel: 'PER_HECTARE', minOrderUnits: 2, providerDisplayName: 'AgriSky'} as never}
                    units={5}
                    onUnitsChange={vi.fn()}
                    platformFeeRate={0.1}
                />
                <MissionReviewSummaryList
                    form={form as never}
                    service={{id: 1, name: 'Mapping'} as never}
                    listing={{id: 10, title: 'Phun thuốc T40', basePriceVnd: 350_000, pricingModel: 'PER_HECTARE', providerDisplayName: 'AgriSky'} as never}
                    units={5}
                />
            </div>
        );

        // Apply & delete saved site
        fireEvent.click(screen.getByText('Farm 1'));
        const saveBtn = screen.getAllByRole('button').find(b => /saveCurrent|lưu/i.test(b.textContent || ''));
        if (saveBtn) fireEvent.click(saveBtn);
    });
});

describe('CustomerMissionDetail, CustomerMissionsList & mission detail subcomponents', () => {
    it('renders MediaPreview + ExifPanel + MissionFiles + MissionProgress + MissionResources + MissionRequestDetails + SiteWeather', () => {
        const onDownload = vi.fn();
        render(
            <div>
                <MediaPreview items={sampleMission.media as never} />
                <ExifPanel url="https://cdn/img-101.jpg" cacheKey={101} />
                <MissionFiles items={sampleMission.media as never} onDownload={onDownload} downloading={null} />
                <MissionProgress status="IN_PROGRESS" />
                <MissionProgress status="CANCELLED" />
                <MissionResources mission={sampleMission as never} />
                <MissionRequestDetails mission={sampleMission as never} />
                <SiteWeather mission={sampleMission as never} />
            </div>
        );

        expect(screen.getByText('DJI M350')).toBeTruthy();
        expect(screen.getByText('report.pdf')).toBeTruthy();

        // Open MediaPreview lightbox
        fireEvent.click(screen.getByAltText('aerial.jpg').closest('button')!);
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getByRole('dialog'));

        // Click download in MissionFiles
        const dlBtn = screen.getAllByRole('button').find(b => /download|tải/i.test(b.textContent || ''));
        if (dlBtn) {
            fireEvent.click(dlBtn);
            expect(onDownload).toHaveBeenCalled();
        }
    });

    it('renders CustomerMissionDetailPage and CustomerMissionsListPage', async () => {
        mocks.missionDetail = {isPending: false, isError: false, error: null, data: sampleMission, refetch: vi.fn()};
        mocks.missionsList = {
            isPending: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
            data: {content: [sampleMission], totalElements: 1, totalPages: 1},
        };

        render(
            <div>
                <CustomerMissionDetailPage />
                <CustomerMissionsListPage />
            </div>
        );

        expect(screen.getAllByText(/MSN-400/).length).toBeGreaterThan(0);
        expect(screen.getByTestId('mission-monitoring-stub')).toBeTruthy();
    });
});
