// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useCreateWebhook,
    useRetryDelivery,
    useWebhookOverview,
    useWebhookSubscriptionMutations,
    useWebhookTestDispatch,
} from '@/hooks/useWebhooks';
import type {WebhookEndpointItem} from '@/types/admin';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_MANAGE']),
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

describe('useWebhooks hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_MANAGE']);
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-wh';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('gates useWebhookOverview on USER_MANAGE and aggregates subscriptions, deliveries and dispatcher status', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/status')) return json({status: 'RUNNING'});
            if (path.endsWith('/logs') || path.includes('deliveries')) return json([{id: 50, status: 'FAILED'}]);
            return json([{id: 1, targetUrl: 'https://hooks.example.com/uav', active: true}]);
        }));

        authState.allowed = new Set();
        const blocked = renderHook(() => useWebhookOverview(), {wrapper});
        expect(blocked.result.current.fetchStatus).toBe('idle');
        blocked.unmount();

        authState.allowed = new Set(['USER_MANAGE']);
        const overview = renderHook(() => useWebhookOverview(), {wrapper});
        await waitFor(() => expect(overview.result.current.isSuccess).toBe(true));
        expect(overview.result.current.data?.status).toBe('RUNNING');
        expect(overview.result.current.data?.subscriptions).toHaveLength(1);
    });

    it('runs create, test dispatch, retry delivery, toggle, remove, and rotate secret with callbacks', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('rotate')) return json({secret: 'whsec_rotated_once'});
            return json({id: 1, ok: true});
        }));

        const onChanged = vi.fn();
        const onRotated = vi.fn();
        const muts = renderHook(() => useWebhookSubscriptionMutations({onChanged, onRotated}), {wrapper});
        const create = renderHook(() => useCreateWebhook(), {wrapper});
        const testDispatch = renderHook(() => useWebhookTestDispatch(), {wrapper});
        const retry = renderHook(() => useRetryDelivery(), {wrapper});

        const item = {id: 1, targetUrl: 'https://hooks.example.com/uav', active: true} as unknown as WebhookEndpointItem;

        await act(async () => {
            await create.result.current.mutateAsync({targetUrl: 'https://hooks.example.com/new', events: ['MISSION_COMPLETED']} as never);
            await testDispatch.result.current.mutateAsync();
            await retry.result.current.mutateAsync(50);
            await muts.result.current.toggle.mutateAsync({id: 1, active: false});
            await muts.result.current.rotate.mutateAsync(item);
            await muts.result.current.remove.mutateAsync(1);
        });

        expect(onRotated).toHaveBeenCalledWith({secret: 'whsec_rotated_once'}, item);
        expect(onChanged).toHaveBeenCalledTimes(3);
    });
});
