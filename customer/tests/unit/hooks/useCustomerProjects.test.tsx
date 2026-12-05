// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useCustomerProjectDetail,
    useCustomerProjects,
    useOrderRealtimeSync,
    useOrderSummary,
    useOrderTracking,
    useProjectActions,
    useProjectSubscriptions,
} from '@/hooks/useCustomerProjects';
import type {RealtimeServerFrame} from '@/lib/realtime-ws';

let emitFrame: ((frame: RealtimeServerFrame) => void) | null = null;
const toastMock = {success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn()};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 7, username: 'alice'}, can: () => true, permissionsReady: true}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        info: (...a: unknown[]) => toastMock.info(...a),
        warning: (...a: unknown[]) => toastMock.warning(...a),
        error: (...a: unknown[]) => toastMock.error(...a),
    },
}));
vi.mock('@/lib/realtime-ws', () => ({
    acquireRealtimeConnection: vi.fn(() => vi.fn()),
    getRealtimeStatus: vi.fn(() => 'connected'),
    subscribeRealtimeStatus: vi.fn(() => vi.fn()),
    subscribeRealtimeEvents: vi.fn((cb: (frame: RealtimeServerFrame) => void) => {
        emitFrame = cb;
        return () => {
            emitFrame = null;
        };
    }),
}));

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('useCustomerProjects hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        Object.values(toastMock).forEach(fn => fn.mockClear());
        document.cookie = 'XSRF-TOKEN=csrf-prj';
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('loads project/order queries, deduplicates ORDER_UPDATED realtime toasts, and executes project/subscription mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({id: 11, content: []})));

        const {result: list} = renderHook(() => useCustomerProjects(0, 'hn'), {wrapper});
        const {result: detail} = renderHook(() => useCustomerProjectDetail(11), {wrapper});
        const {result: subs} = renderHook(() => useProjectSubscriptions(11), {wrapper});
        const {result: summary} = renderHook(() => useOrderSummary(), {wrapper});
        const {result: tracking} = renderHook(() => useOrderTracking(20, true), {wrapper});
        const {result: rt} = renderHook(() => useOrderRealtimeSync(20, {notifyToast: true}), {wrapper});

        await waitFor(() => expect(list.current.isSuccess && detail.current.isSuccess && subs.current.isSuccess && summary.current.isSuccess && tracking.current.isSuccess).toBe(true));
        expect(rt.current.wsConnected).toBe(true);

        const frame = {
            type: 'ORDER_UPDATED',
            missionId: 20,
            status: 'COMPLETED',
            timestamp: '2026-05-01T12:00:00Z',
        } as RealtimeServerFrame;

        act(() => {
            emitFrame?.(frame);
            emitFrame?.(frame); // duplicate should be deduped
        });
        expect(toastMock.success).toHaveBeenCalledTimes(1);

        const {result: actions} = renderHook(() => useProjectActions(), {wrapper});
        await act(async () => {
            await actions.current.createProject.mutateAsync({name: 'P1', province: 'HN'} as never);
            await actions.current.updateProject.mutateAsync({id: 11, payload: {name: 'P2'}});
            await actions.current.deleteProject.mutateAsync(11);
            await actions.current.createSubscription.mutateAsync({projectId: 11, payload: {} as never});
            await actions.current.updateSubscription.mutateAsync({projectId: 11, subId: 3, payload: {status: 'PAUSED'}});
            await actions.current.cancelSubscription.mutateAsync({projectId: 11, subId: 3});
        });
        await waitFor(() => expect(actions.current.cancelSubscription.isSuccess).toBe(true));
    });
});
