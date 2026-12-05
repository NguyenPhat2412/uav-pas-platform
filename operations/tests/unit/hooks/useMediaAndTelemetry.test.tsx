// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useAlertMessage} from '@/hooks/useAlertMessage';
import {
    useMedia,
    useMediaDownloadLink,
    useMediaDownloadUrl,
    useMediaDownloadUrls,
    useMediaMutations,
} from '@/hooks/useMedia';
import {
    useCustomerMissionWorkflow,
    useMissionDispatchSources,
    useMissionWorkflow,
} from '@/hooks/useMissionWorkflow';
import {useOperationsOverview} from '@/hooks/useOperationsOverview';
import {useSidebarCounts} from '@/hooks/useSidebarCounts';
import {
    useFleetMap,
    useFleetTelemetry,
    useMissionTelemetry,
    useMissionTelemetryReplay,
} from '@/hooks/useTelemetry';
import type {PlatformAlert} from '@/types/alerts.types';

const authState = {
    user: {id: 25} as { id: number } | null,
    permissionsReady: true,
    perms: new Set<string>([
        'MEDIA_VIEW',
        'UAV_VIEW',
        'MISSION_VIEW',
        'MISSION_VIEW_ALL',
        'DASHBOARD_VIEW',
        'DASHBOARD_MISSION',
    ]),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (perm: string) => authState.perms.has(perm),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) => {
            if (key === 'admin.health.component.db') return 'Database';
            if (key === 'adminPlatform.alerts.sources.worker') return 'Worker';
            if (key === 'alerts.highLoad') return `Load on ${params?.component} from ${params?.source}`;
            return key;
        },
    }),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function createWrapper(client?: QueryClient) {
    const qc = client ?? new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    function Wrapper({children}: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return {qc, Wrapper};
}

describe('hooks/useMedia, useTelemetry, useOperationsOverview, useSidebarCounts, useAlertMessage, useMissionWorkflow', () => {
    beforeEach(() => {
        authState.user = {id: 25};
        authState.permissionsReady = true;
        authState.perms = new Set([
            'MEDIA_VIEW',
            'UAV_VIEW',
            'MISSION_VIEW',
            'MISSION_VIEW_ALL',
            'DASHBOARD_VIEW',
            'DASHBOARD_MISSION',
        ]);
    });

    afterEach(cleanup);

    it('useMedia queries signed download links and rejects mismatched re-upload before network call', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            if (url.includes('/download-url')) return json({url: 'https://r2.test/dl', expiresInSeconds: 900});
            if (init.method === 'DELETE') return new Response(null, {status: 204});
            if (url.includes('/confirm')) return json({id: 1, status: 'CONFIRMED'});
            return json({content: [{id: 1, fileName: 'a.jpg'}]});
        });
        vi.stubGlobal('fetch', fetchMock);

        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            list: useMedia(0),
            single: useMediaDownloadUrl(1),
            empty: useMediaDownloadUrl(null),
            many: useMediaDownloadUrls([1, 2]),
            link: useMediaDownloadLink(),
            mutations: useMediaMutations(),
        }), {wrapper: Wrapper});

        expect(result.current.empty.fetchStatus).toBe('idle');

        await waitFor(() => {
            expect(result.current.list.data?.content).toHaveLength(1);
            expect(result.current.single.data?.url).toBe('https://r2.test/dl');
            expect(result.current.many[1].data?.url).toBe('https://r2.test/dl');
        });

        await act(async () => {
            await result.current.link.mutateAsync(1);
            await result.current.mutations.confirm.mutateAsync(1);
            await result.current.mutations.remove.mutateAsync(1);
            await result.current.mutations.open.mutateAsync(1);
        });

        // Re-upload mismatch throws localized error without hitting upload endpoint
        const file = new File(['abc'], 'a.png', {type: 'image/png'});
        await act(async () => {
            await expect(
                result.current.mutations.upload.mutateAsync({
                    file,
                    existing: {id: 1, size: 999, contentType: 'image/jpeg'} as never,
                }),
            ).rejects.toThrow('opsAssets.media.reuploadMismatch');
        });
    });

    it('useTelemetry, useOperationsOverview, and useSidebarCounts load data and compute badge totals', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/uavs/telemetry/latest')) return json([{uavId: 1, batteryPercent: 88}]);
            if (url.includes('/replay')) return json({points: [{lat: 16, lng: 108}]});
            if (url.includes('/telemetry')) return json({uavId: 1, altitude: 50});
            if (url.includes('/fleet-map')) return json({uavs: [], stations: []});
            if (url.includes('/customer-analytics')) {
                return json({pipeline: {waiting: 2, scheduled: 1, active: 3}, pendingInvoices: {count: 4}});
            }
            if (url.includes('/unread-count')) return json({unreadCount: 6});
            if (url.includes('/dashboard/summary')) return json({totalUavs: 10});
            if (url.includes('/dashboard/missions')) return json({active: 3});
            return json({});
        }));

        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            fleet: useFleetTelemetry(),
            mission: useMissionTelemetry(7, {live: false}),
            replay: useMissionTelemetryReplay(7),
            map: useFleetMap(),
            overview: useOperationsOverview(),
            counts: useSidebarCounts(),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.fleet.data).toHaveLength(1);
            expect(result.current.mission.data).toMatchObject({altitude: 50});
            expect(result.current.replay.data).toMatchObject({points: [{lat: 16, lng: 108}]});
            expect(result.current.map.data).toEqual({uavs: [], stations: []});
            expect(result.current.overview.summary).toEqual({totalUavs: 10});
            expect(result.current.overview.missions).toEqual({active: 3});
            expect(result.current.overview.error).toBe(false);
            expect(result.current.counts).toEqual({
                activeMissions: 6,
                pendingInvoices: 4,
                unreadNotifications: 6,
            });
        });
    });

    it('useAlertMessage translates component/source params and falls back to code on missing key; useMissionWorkflow exposes services', () => {
        const {result} = renderHook(() => ({
            formatAlert: useAlertMessage(),
            workflow: useMissionWorkflow(),
            customerWorkflow: useCustomerMissionWorkflow(),
            sources: useMissionDispatchSources(),
        }));

        const translated = result.current.formatAlert({
            code: 'HIGH_LOAD',
            messageKey: 'alerts.highLoad',
            params: {component: 'db', source: 'worker'},
        } as unknown as PlatformAlert);
        expect(translated).toBe('Load on Database from Worker');

        const fallback = result.current.formatAlert({
            code: 'UNKNOWN_CODE',
            messageKey: 'alerts.untranslated',
            params: {component: 'custom'},
        } as unknown as PlatformAlert);
        expect(fallback).toBe('UNKNOWN_CODE');

        expect(typeof result.current.workflow.start).toBe('function');
        expect(typeof result.current.customerWorkflow.submit).toBe('function');
        expect(typeof result.current.sources.listUavs).toBe('function');
    });
});
