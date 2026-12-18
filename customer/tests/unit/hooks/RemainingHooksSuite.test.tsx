// @vitest-environment jsdom
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';

const mocks = vi.hoisted(() => ({
    fetchPublicSiteInfo: vi.fn(),
    assistantService: {
        settings: vi.fn(),
        status: vi.fn(),
        save: vi.fn(),
        info: vi.fn(),
        chat: vi.fn(),
        conversations: vi.fn(),
        conversation: vi.fn(),
        deleteConversation: vi.fn(),
    },
    airspaceService: {
        listZones: vi.fn(),
        check: vi.fn(),
        createZone: vi.fn(),
        updateZone: vi.fn(),
        deleteZone: vi.fn(),
    },
    weatherService: {
        forecast: vi.fn(),
        forMission: vi.fn(),
        stations: vi.fn(),
        providerSettings: vi.fn(),
        updateProvider: vi.fn(),
    },
    mediaService: {
        listMedia: vi.fn(),
        downloadUrl: vi.fn(),
        upload: vi.fn(),
        confirmMedia: vi.fn(),
        deleteMedia: vi.fn(),
    },
    uavsService: {
        listUavs: vi.fn(),
        uav: vi.fn(),
        uavHistory: vi.fn(),
        healthAnalytics: vi.fn(),
        createUav: vi.fn(),
        maintenanceUav: vi.fn(),
        completeUavMaintenance: vi.fn(),
        assignUav: vi.fn(),
    },
    telemetryService: {
        fleet: vi.fn(),
        forMission: vi.fn(),
        replayForMission: vi.fn(),
    },
    fleetMapService: {
        get: vi.fn(),
    },
    adminDashboardService: {
        dashboard: vi.fn(),
        analytics: vi.fn(),
        pendingMissions: vi.fn(),
    },
    dashboardService: {
        getCustomerAnalytics: vi.fn(),
    },
    notificationsService: {
        unreadCount: vi.fn(),
    },
    stationsService: {
        listStations: vi.fn(),
        station: vi.fn(),
        createStation: vi.fn(),
        updateStation: vi.fn(),
        updateStationStatus: vi.fn(),
        deleteStation: vi.fn(),
    },
    alertsService: {
        current: vi.fn(),
    },
    exifrParse: vi.fn(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 7, username: 'tester'},
        permissionsReady: true,
        can: () => true,
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string, p?: Record<string, unknown>) => {
            if (k === 'admin.health.component.db') return 'Database';
            if (k === 'adminPlatform.alerts.sources.weather') return 'WeatherSrc';
            if (k === 'alerts.msg.ok') return `OK:${p?.component ?? ''}:${p?.source ?? ''}`;
            return k;
        },
    }),
}));
vi.mock('@/api/platform-settings.api', () => ({fetchPublicSiteInfo: mocks.fetchPublicSiteInfo}));
vi.mock('@/api/assistant.api', () => ({assistantService: mocks.assistantService}));
vi.mock('@/api/airspace.api', () => ({airspaceService: mocks.airspaceService}));
vi.mock('@/api/weather.api', () => ({weatherService: mocks.weatherService}));
vi.mock('@/api/media.api', () => ({mediaService: mocks.mediaService}));
vi.mock('@/api/uavs.api', () => ({uavsService: mocks.uavsService}));
vi.mock('@/api/telemetry.api', () => ({
    TELEMETRY_POLL_MS: 60_000,
    telemetryService: mocks.telemetryService,
    fleetMapService: mocks.fleetMapService,
}));
vi.mock('@/api/admin-dashboard.api', () => ({adminDashboardService: mocks.adminDashboardService}));
vi.mock('@/api/dashboard.api', () => ({dashboardService: mocks.dashboardService}));
vi.mock('@/api/notifications.api', () => ({notificationsService: mocks.notificationsService}));
vi.mock('@/api/stations.api', () => ({stationsService: mocks.stationsService}));
vi.mock('@/api/alerts.api', () => ({alertsService: mocks.alertsService}));
vi.mock('exifr', () => ({default: {parse: mocks.exifrParse}}));

import {refreshSiteInfo, useSiteInfo} from '@/hooks/useSiteInfo';
import {
    useAssistantChat,
    useAssistantConversation,
    useAssistantConversations,
    useAssistantInfo,
    useDeleteConversation,
    useRouterSettings,
    useRouterStatus,
    useSaveRouterSettings,
} from '@/hooks/useAssistant';
import {
    useAirspaceCheck,
    useAirspaceZones,
    useCreateAirspaceZone,
    useDeleteAirspaceZone,
    useUpdateAirspaceZone,
} from '@/hooks/useAirspace';
import {
    useForecastAssessment,
    useForecastMany,
    useForecastTimeline,
    useMissionWeather,
    useStationsWeather,
    useUpdateWeatherProvider,
    useWeatherProvider,
} from '@/hooks/useWeather';
import {
    useImageExif,
    useMedia,
    useMediaDownloadLink,
    useMediaDownloadUrl,
    useMediaDownloadUrls,
    useMediaMutations,
} from '@/hooks/useMedia';
import {useUav, useUavHealthAnalytics, useUavHistory, useUavMutations, useUavs} from '@/hooks/useUavs';
import {useFleetMap, useFleetTelemetry, useMissionTelemetry, useMissionTelemetryReplay} from '@/hooks/useTelemetry';
import {useAlertMessage} from '@/hooks/useAlertMessage';
import {useAdminAnalytics, useAdminDashboardSummary, useAdminPendingMissions} from '@/hooks/useAdminDashboard';
import {useSidebarCounts} from '@/hooks/useSidebarCounts';
import {useStation, useStationMutations, useStations} from '@/hooks/useStations';
import {useCustomerMissionWorkflow, useMissionDispatchSources, useMissionWorkflow} from '@/hooks/useMissionWorkflow';
import {useAlertCenter} from '@/hooks/useAlertCenter';
import {useCustomerAnalytics} from '@/hooks/useCustomerAnalytics';
import {useSiteWeather} from '@/hooks/useSiteWeather';
import {billingKeys} from '@/hooks/billing-query-keys';
import {supportKeys} from '@/hooks/support-query-keys';
import {dashboardKeys} from '@/hooks/dashboard-query-keys';
import {projectKeys} from '@/hooks/project-query-keys';

function makeWrapper() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    const Wrapper = ({children}: {children: ReactNode}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    return {qc, Wrapper};
}

describe('Query keys & pure workflow hooks', () => {
    it('builds all billing, support, dashboard, and project query keys', () => {
        expect(billingKeys.admin(7)).toContain('billing-admin');
        expect(billingKeys.plans(7)).toContain('plans');
        expect(billingKeys.allPlans(7)).toContain('all');
        expect(billingKeys.planStats(7, 6)).toContain(6);
        expect(billingKeys.quotas(7)).toContain('quotas');
        expect(billingKeys.invoices(7, 'PAID')).toContain('PAID');
        expect(billingKeys.outbox(7, 0)).toContain('outbox');
        expect(billingKeys.transactions(7, 0)).toContain('transactions');
        expect(billingKeys.customerSearch(7, 'abc')).toContain('abc');
        expect(billingKeys.userProfile(7, 9)).toContain(9);
        expect(billingKeys.customer(7, 'quota')).toContain('quota');

        expect(supportKeys.siteInfo()).toEqual(['public-site-info']);
        expect(supportKeys.publicSession(null)).toEqual(['public-support-session', 'none']);
        expect(supportKeys.publicSession('tok')).toEqual(['public-support-session', 'tok']);
        expect(supportKeys.all(7)).toContain('admin-support');
        expect(supportKeys.summary(7)).toContain('summary');
        expect(supportKeys.threadsAll(7)).toContain('threads');
        expect(supportKeys.threads(7, {status: 'OPEN', topic: 'BILLING', unreadOnly: true, q: ' hi ', page: 1, size: 10})).toContain('hi');
        expect(supportKeys.threads(7, {})).toContain(20);
        expect(supportKeys.thread(7, 5)).toContain(5);
        expect(supportKeys.quickReplies(7)).toContain('quick-replies');

        expect(dashboardKeys.operationsSummary(7)).toContain('summary');
        expect(dashboardKeys.missionBoard(7)).toContain('missions');

        expect(projectKeys.all(7)).toContain('projects');
        expect(projectKeys.list(7)).toContain('list');
        expect(projectKeys.detail(7, 1)).toContain(1);
        expect(projectKeys.subscriptions(7, 1)).toContain('subscriptions');
        expect(projectKeys.orderSummary(7)).toContain('summary');
        expect(projectKeys.orderTracking(7, 2)).toContain(2);
        expect(projectKeys.orderGroup(7)).toContain('ALL');
        expect(projectKeys.orderGroup(7, 'ACTIVE')).toContain('ACTIVE');
    });

    it('returns workflow services and dispatch sources', () => {
        expect(useMissionWorkflow()).toBeDefined();
        expect(useCustomerMissionWorkflow()).toBeDefined();
        const sources = useMissionDispatchSources();
        expect(sources.listStations).toBeDefined();
        expect(sources.mediaDownloadUrl).toBeDefined();
    });
});

describe('useSiteInfo', () => {
    beforeEach(() => {
        refreshSiteInfo();
        vi.clearAllMocks();
    });
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('loads settings, parses numbers/booleans with validation bounds, handles focus refresh and errors', async () => {
        mocks.fetchPublicSiteInfo.mockResolvedValueOnce({
            dispatchHotline: ' 1900-1234 ',
            zaloPhone: '0909123456',
            email: 'ops@uav.vn',
            address: 'HCMC',
            settings: {
                'marketplace.platform_fee_rate': '0.15',
                'marketplace.pro_fee_rate': '0.99', // exceeds max -> fallback 0.06
                'marketplace.enterprise_fee_rate': 'not-a-num', // NaN -> fallback 0.03
                'marketplace.min_payout_vnd': '5000', // below min -> fallback 100000
                'marketplace.max_payout_vnd': '100000000',
                'marketplace.default_service_radius_km': '250',
                'marketplace.rfq_enabled': 'false',
                'marketplace.require_escrow_before_start': 'true',
                'billing.invoice_due_days': '14',
            },
        });

        const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const wrapper = ({children}: {children: ReactNode}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        const {result} = renderHook(() => useSiteInfo(), {wrapper});
        await waitFor(() => expect(result.current.loaded).toBe(true));
        expect(result.current.dispatchHotline).toBe('1900-1234');
        expect(result.current.platformFeeRate).toBe(0.15);
        expect(result.current.proFeeRate).toBe(0.06);
        expect(result.current.enterpriseFeeRate).toBe(0.03);
        expect(result.current.minPayoutVnd).toBe(100_000);
        expect(result.current.maxPayoutVnd).toBe(100_000_000);
        expect(result.current.defaultServiceRadiusKm).toBe(250);
        expect(result.current.rfqEnabled).toBe(false);
        expect(result.current.requireEscrowBeforeStart).toBe(true);
        expect(result.current.invoiceDueDays).toBe(14);

        // Second hook reuses warm React Query cache
        const {result: r2} = renderHook(() => useSiteInfo(), {wrapper});
        expect(r2.current.loaded).toBe(true);
        expect(mocks.fetchPublicSiteInfo).toHaveBeenCalledTimes(1);

        // Invalidating cache triggers reload, and catch keeps previous data gracefully
        mocks.fetchPublicSiteInfo.mockRejectedValueOnce(new Error('offline'));
        await act(async () => {
            await qc.invalidateQueries({queryKey: ['public-site-info']});
        });
        await waitFor(() => expect(mocks.fetchPublicSiteInfo.mock.calls.length).toBeGreaterThanOrEqual(2));

        // Unknown boolean value falls back
        refreshSiteInfo();
        const qc2 = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const wrapper2 = ({children}: {children: ReactNode}) => <QueryClientProvider client={qc2}>{children}</QueryClientProvider>;
        mocks.fetchPublicSiteInfo.mockResolvedValueOnce({settings: {'marketplace.rfq_enabled': 'maybe'}});
        const {result: r3} = renderHook(() => useSiteInfo(), {wrapper: wrapper2});
        await waitFor(() => expect(r3.current.loaded).toBe(true));
        expect(r3.current.rfqEnabled).toBe(true);
    });
});

describe('Assistant, Airspace, Weather, Media hooks', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('exercises assistant queries and mutations including stale conflict', async () => {
        const {Wrapper} = makeWrapper();
        mocks.assistantService.settings.mockResolvedValue({id: 1});
        mocks.assistantService.status.mockResolvedValue({healthy: true});
        mocks.assistantService.info.mockResolvedValue({modes: [1]});
        mocks.assistantService.conversations.mockResolvedValue({content: []});
        mocks.assistantService.conversation.mockResolvedValue({id: 5, messages: []});
        mocks.assistantService.save
            .mockResolvedValueOnce({id: 2})
            .mockRejectedValueOnce(new ApiError(409, 'CONFLICT', 'Stale', undefined, 'AI_ROUTER_SETTINGS_STALE'));
        mocks.assistantService.chat.mockResolvedValue({reply: 'hi'});
        mocks.assistantService.deleteConversation.mockResolvedValue(undefined);

        const onErr = vi.fn();
        const {result} = renderHook(() => ({
            settings: useRouterSettings(),
            status: useRouterStatus(),
            info: useAssistantInfo(true),
            convs: useAssistantConversations({page: 0, size: 10}),
            conv: useAssistantConversation(5),
            save: useSaveRouterSettings({onError: onErr}),
            chat: useAssistantChat(),
            del: useDeleteConversation(5),
        }), {wrapper: Wrapper});

        await waitFor(() => expect(result.current.settings.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.status.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.info.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.convs.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.conv.isSuccess).toBe(true));

        await act(async () => {
            await result.current.save.mutateAsync({} as never);
            await result.current.chat.mutateAsync({mode: 1, messages: [], portal: 'CUSTOMER', conversationId: null, attachments: []});
            await result.current.del.mutateAsync(undefined);
        });
        await act(async () => {
            await result.current.save.mutateAsync({} as never).catch(() => {});
        });
        expect(onErr).toHaveBeenCalledTimes(1);
    });

    it('exercises airspace queries and mutations', async () => {
        const {Wrapper} = makeWrapper();
        mocks.airspaceService.listZones.mockResolvedValue([]);
        mocks.airspaceService.check.mockResolvedValue({allowed: true});
        mocks.airspaceService.createZone.mockResolvedValue({id: 1});
        mocks.airspaceService.updateZone.mockResolvedValue({id: 1});
        mocks.airspaceService.deleteZone.mockResolvedValue(undefined);

        const {result} = renderHook(() => ({
            activeZones: useAirspaceZones(true),
            allZones: useAirspaceZones(false),
            check: useAirspaceCheck({areaType: 'POINT', takeoffLatitude: 10, takeoffLongitude: 106} as never),
            checkNull: useAirspaceCheck(null),
            create: useCreateAirspaceZone(),
            update: useUpdateAirspaceZone(),
            del: useDeleteAirspaceZone(),
        }), {wrapper: Wrapper});

        await waitFor(() => expect(result.current.activeZones.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.allZones.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.check.isSuccess).toBe(true));

        await act(async () => {
            await result.current.create.mutateAsync({} as never);
            await result.current.update.mutateAsync({id: 1, input: {} as never});
            await result.current.del.mutateAsync(1);
        });
        expect(mocks.airspaceService.deleteZone).toHaveBeenCalledWith(1);
    });

    it('exercises weather & site weather hooks', async () => {
        const {Wrapper} = makeWrapper();
        mocks.weatherService.forecast.mockResolvedValue({verdict: 'GO'});
        mocks.weatherService.forMission.mockResolvedValue({verdict: 'GO'});
        mocks.weatherService.stations.mockResolvedValue([]);
        mocks.weatherService.providerSettings.mockResolvedValue({provider: 'OPEN_METEO'});
        mocks.weatherService.updateProvider.mockResolvedValue({provider: 'OPEN_METEO'});

        const {result} = renderHook(() => ({
            f1: useForecastAssessment({lat: 10.7, lng: 106.6}),
            fNull: useForecastAssessment(null),
            tl: useForecastTimeline({lat: 10.7, lng: 106.6}, [undefined, '2026-05-01T12:00:00Z']),
            many: useForecastMany([{lat: 21.0, lng: 105.8}]),
            mw: useMissionWeather(3),
            sw: useSiteWeather({id: 4, latitude: 10.7, longitude: 106.6}),
            stations: useStationsWeather(),
            prov: useWeatherProvider(),
            upd: useUpdateWeatherProvider(),
        }), {wrapper: Wrapper});

        await waitFor(() => expect(result.current.f1.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.mw.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.sw.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.stations.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.prov.isSuccess).toBe(true));

        await act(async () => {
            await result.current.upd.mutateAsync({} as never);
        });
        expect(mocks.weatherService.updateProvider).toHaveBeenCalledTimes(1);
    });

    it('exercises media queries, exif parsing, and upload mismatch validation', async () => {
        const {Wrapper} = makeWrapper();
        mocks.mediaService.listMedia.mockResolvedValue({content: []});
        mocks.mediaService.downloadUrl.mockResolvedValue({url: 'https://cdn/file.jpg', expiresInSeconds: 600});
        mocks.mediaService.upload.mockResolvedValue({id: 1});
        mocks.mediaService.confirmMedia.mockResolvedValue({id: 1});
        mocks.mediaService.deleteMedia.mockResolvedValue(undefined);
        mocks.exifrParse.mockResolvedValueOnce({Make: 'DJI'});

        const {result} = renderHook(() => ({
            list: useMedia(0),
            url: useMediaDownloadUrl(10),
            urls: useMediaDownloadUrls([11, 12]),
            link: useMediaDownloadLink(),
            exif: useImageExif('https://cdn/file.jpg', 10),
            muts: useMediaMutations(),
        }), {wrapper: Wrapper});

        await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.url.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.exif.data).toEqual({Make: 'DJI'}));

        const file = new File(['abc'], 'photo.jpg', {type: 'image/jpeg'});
        await act(async () => {
            await result.current.link.mutateAsync(10);
            await result.current.muts.upload.mutateAsync({file} as never);
            await result.current.muts.confirm.mutateAsync(1 as never);
            await result.current.muts.remove.mutateAsync(1 as never);
            await result.current.muts.open.mutateAsync(1);
        });

        // Reupload mismatch throws
        await expect(
            result.current.muts.upload.mutateAsync({
                file,
                existing: {size: 999, contentType: 'image/png'},
            } as never)
        ).rejects.toThrow('opsAssets.media.reuploadMismatch');
    });
});

describe('UAV, Telemetry, Alert, Dashboard, Sidebar, Station hooks', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('exercises UAVs, telemetry, stations, dashboard, sidebar counts, and alerts', async () => {
        const {Wrapper} = makeWrapper();
        mocks.uavsService.listUavs.mockResolvedValue({content: []});
        mocks.uavsService.uav.mockResolvedValue({id: 2});
        mocks.uavsService.uavHistory.mockResolvedValue({content: []});
        mocks.uavsService.healthAnalytics.mockResolvedValue({fleetHealth: 95});
        mocks.uavsService.createUav.mockResolvedValue({id: 2});
        mocks.uavsService.maintenanceUav.mockResolvedValue({id: 2});
        mocks.uavsService.completeUavMaintenance.mockResolvedValue({id: 2});
        mocks.uavsService.assignUav.mockResolvedValue({id: 2});

        mocks.telemetryService.fleet.mockResolvedValue([]);
        mocks.telemetryService.forMission.mockResolvedValue(undefined);
        mocks.telemetryService.replayForMission.mockResolvedValue({points: []});
        mocks.fleetMapService.get.mockResolvedValue({uavs: []});

        mocks.adminDashboardService.dashboard.mockResolvedValue({users: 5});
        mocks.adminDashboardService.analytics.mockResolvedValue({series: []});
        mocks.adminDashboardService.pendingMissions.mockResolvedValue([]);
        mocks.dashboardService.getCustomerAnalytics.mockResolvedValue({
            pipeline: {waiting: 1, scheduled: 2, active: 3},
            pendingInvoices: {count: 4},
        });
        mocks.notificationsService.unreadCount.mockResolvedValue({unreadCount: 5});
        mocks.alertsService.current.mockResolvedValue({alerts: []});

        mocks.stationsService.listStations.mockResolvedValue({content: []});
        mocks.stationsService.station.mockResolvedValue({id: 3});
        mocks.stationsService.createStation.mockResolvedValue({id: 3});
        mocks.stationsService.updateStation.mockResolvedValue({id: 3});
        mocks.stationsService.updateStationStatus.mockResolvedValue({id: 3});
        mocks.stationsService.deleteStation.mockResolvedValue(undefined);

        const {result} = renderHook(() => ({
            uavs: useUavs(0),
            uav: useUav(2),
            hist: useUavHistory(2, 0),
            health: useUavHealthAnalytics(),
            uavMut: useUavMutations(),
            fleetTel: useFleetTelemetry(),
            missionTel: useMissionTelemetry(1, {live: false}),
            replay: useMissionTelemetryReplay(1),
            fleetMap: useFleetMap(),
            adminSum: useAdminDashboardSummary(),
            adminAna: useAdminAnalytics(30),
            adminPend: useAdminPendingMissions(),
            custAna: useCustomerAnalytics(),
            sidebar: useSidebarCounts(),
            stations: useStations(0, 10),
            station: useStation(3),
            stationMut: useStationMutations(),
            alertCenter: useAlertCenter(),
            alertMsg: useAlertMessage(),
        }), {wrapper: Wrapper});

        await waitFor(() => expect(result.current.uavs.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.missionTel.data).toBeNull());
        await waitFor(() => expect(result.current.sidebar.activeMissions).toBe(6));
        expect(result.current.sidebar.pendingInvoices).toBe(4);
        expect(result.current.sidebar.unreadNotifications).toBe(5);
        await waitFor(() => expect(result.current.adminSum.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.station.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.alertCenter.isSuccess).toBe(true));

        // useAlertMessage with translated component & source + fallback
        expect(result.current.alertMsg({
            code: 'A1',
            messageKey: 'alerts.msg.ok',
            params: {component: 'db', source: 'weather'},
        } as never)).toBe('OK:Database:WeatherSrc');
        expect(result.current.alertMsg({
            code: 'FALLBACK_CODE',
            messageKey: 'unknown.key',
            params: {component: 'unknown_comp'},
        } as never)).toBe('FALLBACK_CODE');

        await act(async () => {
            await result.current.uavMut.create.mutateAsync({} as never);
            await result.current.uavMut.maintenance.mutateAsync({} as never);
            await result.current.uavMut.recover.mutateAsync({} as never);
            await result.current.uavMut.assign.mutateAsync({id: 2, stationId: 3});
            await result.current.stationMut.create.mutateAsync({} as never);
            await result.current.stationMut.update.mutateAsync({id: 3, data: {} as never});
            await result.current.stationMut.setStatus.mutateAsync({id: 3, status: 'ACTIVE' as never});
            await result.current.stationMut.remove.mutateAsync(3 as never);
        });
    });
});
