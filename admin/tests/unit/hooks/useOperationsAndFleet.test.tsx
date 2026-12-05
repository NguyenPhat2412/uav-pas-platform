// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useUav, useUavHealthAnalytics, useUavHistory, useUavMutations, useUavs} from '@/hooks/useUavs';
import {useFleetMap, useFleetTelemetry, useMissionTelemetry, useMissionTelemetryReplay} from '@/hooks/useTelemetry';
import {
    useSarDetections,
    useSarDispatchRescue,
    useSarFlightPlan,
    useSarMissions,
    useSarReturnToHome,
    useSarTasks,
    useSarVerifyDetection,
} from '@/hooks/useSar';
import {
    useForecastAssessment,
    useForecastTimeline,
    useMissionWeather,
    useStationsWeather,
    useUpdateWeatherProvider,
    useWeatherProvider,
} from '@/hooks/useWeather';
import {
    useCreatePreventiveRepairOrder,
    useExportOperationsCsv,
    useOperationsReport,
    useReportMissions,
    useSlaIntelligence,
} from '@/hooks/useReports';
import {useAdminServiceOfferings, useSaveServiceOffering, useToggleServiceOffering} from '@/hooks/useServiceOfferings';
import {
    useAdminAnalytics,
    useAdminDashboardSummary,
    useAdminPaymentStatistics,
    useAdminPendingMissions,
} from '@/hooks/useAdminDashboard';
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
import {useAdminAudit} from '@/hooks/useAdminAudit';
import {useAlertCenter} from '@/hooks/useAlertCenter';
import {useAuthFlow} from '@/hooks/useAuthFlow';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {sarKeys} from '@/hooks/sar-query-keys';
import {assistantKeys} from '@/hooks/assistant-query-keys';
import type {AiDetection} from '@/types/sar.types';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>([
        'UAV_VIEW',
        'MISSION_VIEW',
        'MISSION_VIEW_ALL',
        'MISSION_CONFIRM',
        'DASHBOARD_VIEW',
        'USER_MANAGE',
        'USER_PERMISSION_MANAGE',
        'STATION_VIEW',
        'AUDIT_VIEW',
    ]),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('Operations, Fleet, SAR, Weather, Reports, Catalog, Dashboard, Assistant & Audit hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set([
            'UAV_VIEW',
            'MISSION_VIEW',
            'MISSION_VIEW_ALL',
            'MISSION_CONFIRM',
            'DASHBOARD_VIEW',
            'USER_MANAGE',
            'USER_PERMISSION_MANAGE',
            'STATION_VIEW',
            'AUDIT_VIEW',
        ]);
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-ops';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('covers UAV, telemetry, SAR (verify detection cache patch & rescue dispatch), and weather hooks', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('/verify')) return json({id: 9, label: 'Person', verified: true});
            if (path.endsWith('/detections')) return json([{id: 9, label: 'Person', verified: false, confidence: 0.9, latitude: 10.7, longitude: 106.7}]);
            return json({content: [], id: 1, ok: true});
        }));

        const uavs = renderHook(() => useUavs(0), {wrapper});
        const uav = renderHook(() => useUav(5), {wrapper});
        const uavHist = renderHook(() => useUavHistory(5, 0), {wrapper});
        const uavHealth = renderHook(() => useUavHealthAnalytics(true), {wrapper});
        const fleetTel = renderHook(() => useFleetTelemetry(), {wrapper});
        const missionTel = renderHook(() => useMissionTelemetry(5, {live: false}), {wrapper});
        const replay = renderHook(() => useMissionTelemetryReplay(5, true), {wrapper});
        const fleetMap = renderHook(() => useFleetMap(), {wrapper});

        const sarMissions = renderHook(() => useSarMissions({enabled: true}), {wrapper});
        const sarDets = renderHook(() => useSarDetections(5), {wrapper});
        const sarTasks = renderHook(() => useSarTasks(5), {wrapper});

        const forecast = renderHook(() => useForecastAssessment({lat: 10.7, lng: 106.7}), {wrapper});
        const timeline = renderHook(() => useForecastTimeline({lat: 10.7, lng: 106.7}, [undefined, '2026-05-01T12:00:00Z']), {wrapper});
        const mWeather = renderHook(() => useMissionWeather(5), {wrapper});
        const sWeather = renderHook(() => useStationsWeather(true), {wrapper});
        const wProvider = renderHook(() => useWeatherProvider(), {wrapper});

        await waitFor(() => {
            expect(uavs.result.current.isSuccess).toBe(true);
            expect(uav.result.current.isSuccess).toBe(true);
            expect(uavHist.result.current.isSuccess).toBe(true);
            expect(uavHealth.result.current.isSuccess).toBe(true);
            expect(fleetTel.result.current.isSuccess).toBe(true);
            expect(missionTel.result.current.isSuccess).toBe(true);
            expect(replay.result.current.isSuccess).toBe(true);
            expect(fleetMap.result.current.isSuccess).toBe(true);
            expect(sarMissions.result.current.isSuccess).toBe(true);
            expect(sarDets.result.current.isSuccess).toBe(true);
            expect(sarTasks.result.current.isSuccess).toBe(true);
            expect(forecast.result.current.isSuccess).toBe(true);
            expect(timeline.result.current.every(r => r.isSuccess)).toBe(true);
            expect(mWeather.result.current.isSuccess).toBe(true);
            expect(sWeather.result.current.isSuccess).toBe(true);
            expect(wProvider.result.current.isSuccess).toBe(true);
        });

        const uavMuts = renderHook(() => useUavMutations(), {wrapper});
        const rescue = renderHook(() => useSarDispatchRescue(5), {wrapper});
        const rth = renderHook(() => useSarReturnToHome(5), {wrapper});
        const verifyDet = renderHook(() => useSarVerifyDetection(5), {wrapper});
        const flightPlan = renderHook(() => useSarFlightPlan({missionId: 5, lkpLatitude: 10.7, lkpLongitude: 106.7}), {wrapper});
        const updWeather = renderHook(() => useUpdateWeatherProvider(), {wrapper});

        await act(async () => {
            await uavMuts.result.current.create.mutateAsync({serialNumber: 'UAV-1'} as never);
            await uavMuts.result.current.maintenance.mutateAsync({id: 5, reason: 'Scheduled', expectedStatus: 'AVAILABLE'});
            await uavMuts.result.current.recover.mutateAsync({id: 5, reason: 'Done', expectedStatus: 'MAINTENANCE'});
            await uavMuts.result.current.assign.mutateAsync({id: 5, stationId: 2});
            await rescue.result.current.mutateAsync({id: 9, label: 'Person', confidence: 0.9, latitude: 10.7, longitude: 106.7, verified: false} as AiDetection);
            await rth.result.current.mutateAsync();
            await verifyDet.result.current.mutateAsync({id: 9, label: 'Person', verified: false} as AiDetection);
            await flightPlan.result.current.mutateAsync();
            await updWeather.result.current.mutateAsync({provider: 'OPEN_METEO'} as never);
        });

        const patched = qc.getQueryData<AiDetection[]>(sarKeys.detections(1, 5));
        expect(patched?.[0]?.verified).toBe(true);
    });

    it('covers reports, service offerings (create-then-update), dashboard, assistant (stale error invalidation), audit, alerts, authFlow & siteInfo', async () => {
        let staleOnce = true;
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            const method = init.method ?? 'GET';
            calls.push({method, path});
            if (path.endsWith('/ai-router') && method === 'PUT' && staleOnce) {
                staleOnce = false;
                return json({code: 'AI_ROUTER_SETTINGS_STALE', message: 'Stale revision'}, 409);
            }
            if (path.includes('public/site-info') || path.includes('site-info')) {
                return json({dispatchHotline: '1900-1234', zaloPhone: '0900', email: 'ops@uav.vn', address: 'HCMC'});
            }
            if (path.includes('/export')) return new Response('col1\nval1', {status: 200});
            return json({id: 33, content: [], status: 'OK'});
        }));

        const opReport = renderHook(() => useOperationsReport(), {wrapper});
        const repMissions = renderHook(() => useReportMissions(), {wrapper});
        const sla = renderHook(() => useSlaIntelligence(), {wrapper});
        const catalog = renderHook(() => useAdminServiceOfferings(), {wrapper});
        const dashSummary = renderHook(() => useAdminDashboardSummary(), {wrapper});
        const dashAnalytics = renderHook(() => useAdminAnalytics(7), {wrapper});
        const dashPending = renderHook(() => useAdminPendingMissions(), {wrapper});
        const dashPayments = renderHook(() => useAdminPaymentStatistics('2026-04-01', '2026-05-01'), {wrapper});
        const routerSettings = renderHook(() => useRouterSettings(), {wrapper});
        const routerStatus = renderHook(() => useRouterStatus(), {wrapper});
        const assistantInfo = renderHook(() => useAssistantInfo(true), {wrapper});
        const conversations = renderHook(() => useAssistantConversations({page: 0} as never), {wrapper});
        const conversation = renderHook(() => useAssistantConversation(7), {wrapper});
        const audit = renderHook(() => useAdminAudit(0, 20, {}), {wrapper});
        const alerts = renderHook(() => useAlertCenter(), {wrapper});
        const siteInfo = renderHook(() => useSiteInfo(), {wrapper});
        const authFlow = renderHook(() => useAuthFlow(), {wrapper});

        expect(typeof authFlow.result.current.loginWithGoogle).toBe('function');

        await waitFor(() => {
            expect(opReport.result.current.isSuccess).toBe(true);
            expect(repMissions.result.current.isSuccess).toBe(true);
            expect(sla.result.current.isSuccess).toBe(true);
            expect(catalog.result.current.query.isSuccess).toBe(true);
            expect(dashSummary.result.current.isSuccess).toBe(true);
            expect(dashAnalytics.result.current.isSuccess).toBe(true);
            expect(dashPending.result.current.isSuccess).toBe(true);
            expect(dashPayments.result.current.isSuccess).toBe(true);
            expect(routerSettings.result.current.isSuccess).toBe(true);
            expect(routerStatus.result.current.isSuccess).toBe(true);
            expect(assistantInfo.result.current.isSuccess).toBe(true);
            expect(conversations.result.current.isSuccess).toBe(true);
            expect(conversation.result.current.isSuccess).toBe(true);
            expect(audit.result.current.isSuccess).toBe(true);
            expect(alerts.result.current.isSuccess).toBe(true);
            expect(siteInfo.result.current.loaded).toBe(true);
        });

        const repairOrder = renderHook(() => useCreatePreventiveRepairOrder(), {wrapper});
        const exportCsv = renderHook(() => useExportOperationsCsv(), {wrapper});
        const toggleSvc = renderHook(() => useToggleServiceOffering(), {wrapper});
        const saveSvc = renderHook(() => useSaveServiceOffering(), {wrapper});
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const saveRouter = renderHook(() => useSaveRouterSettings(), {wrapper});
        const chat = renderHook(() => useAssistantChat(), {wrapper});
        const delConv = renderHook(() => useDeleteConversation(7), {wrapper});

        // Stale settings error invalidates settings cache
        await expect(
            act(async () => {
                await saveRouter.result.current.mutateAsync({provider: 'GEMINI'} as never);
            }),
        ).rejects.toThrow();
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: assistantKeys.settings(1)});

        await act(async () => {
            await saveRouter.result.current.mutateAsync({provider: 'GEMINI'} as never);
            await repairOrder.result.current.mutateAsync({
                uavId: 5,
                fields: {title: 'Propeller', description: 'Check blade', technicianName: 'Minh', plannedDate: '2026-05-05', priority: 'HIGH'} as never,
            });
            await exportCsv.result.current.mutateAsync();
            await toggleSvc.result.current.mutateAsync({id: 1, active: false});
            await saveSvc.result.current.mutateAsync({code: 'SPRAY', details: {name: 'Spray', description: 'Crop', defaultDurationMinutes: 30} as never});
            await saveSvc.result.current.mutateAsync({id: 33, code: 'SPRAY', details: {name: 'Spray 2', description: 'Crop', defaultDurationMinutes: 45} as never});
            await catalog.result.current.refresh();
            await chat.result.current.mutateAsync({mode: 1, messages: [], portal: 'ADMIN', conversationId: null, attachments: []});
            await delConv.result.current.mutateAsync();
        });

        // Creating a new service offering issues POST then PUT with the created id 33
        expect(calls.some(c => c.method === 'POST' && c.path.includes('service'))).toBe(true);
        expect(calls.some(c => c.method === 'PUT' && c.path.endsWith('/33'))).toBe(true);
    });
});
