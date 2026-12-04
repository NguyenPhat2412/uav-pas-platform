import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {ordersService} from '@/api/orders.api';
import {useCustomerOrderSummary, useOrderRealtimeSync, useOrderTracking} from '@/hooks/useOrders';
import {sessionStore} from '@/lib/api/session';
import {realtimeWs, type RealtimeServerFrame} from '@/lib/realtime/realtime-ws';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {projectKeys} from '@/shared/hooks/project-query-keys';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/orders.api', () => ({
    ordersService: {
        summary: vi.fn(),
        tracking: vi.fn(),
    },
}));

vi.mock('@/lib/api/session', () => ({
    sessionStore: {
        read: vi.fn(),
    },
}));

vi.mock('@/lib/realtime/realtime-ws', () => ({
    realtimeWs: {
        syncAccessToken: vi.fn(),
        subscribe: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: vi.fn(),
}));

vi.mock('@/providers/ToastContext', () => ({
    useToast: vi.fn(),
}));

describe('useOrders hooks', () => {
    let frameListeners: ((frame: RealtimeServerFrame) => void)[] = [];
    const showToast = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        frameListeners = [];
        vi.mocked(sessionStore.read).mockReturnValue({accessToken: 'jwt-order'} as never);
        vi.mocked(realtimeWs.subscribe).mockImplementation(cb => {
            frameListeners.push(cb);
            return () => {
                frameListeners = frameListeners.filter(fn => fn !== cb);
            };
        });
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 19},
            status: 'signed-in',
            permissionsReady: true,
            can: (perm: string) => perm === 'MISSION_VIEW',
        } as unknown as ReturnType<typeof useAuth>);
        vi.mocked(useI18n).mockReturnValue({
            t: (key: string, vars?: Record<string, unknown>) => `${key}:${vars?.id}:${vars?.status}`,
        } as unknown as ReturnType<typeof useI18n>);
        vi.mocked(useToast).mockReturnValue({show: showToast} as unknown as ReturnType<typeof useToast>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useOrderRealtimeSync invalidates queries on ORDER_UPDATED and deduplicates toasts', async () => {
        const {queryClient} = await renderHook(() => useOrderRealtimeSync({notifyToast: true, targetOrderId: 501}));
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        expect(realtimeWs.syncAccessToken).toHaveBeenCalledWith('jwt-order');

        await act(async () => {
            for (const listener of frameListeners) {
                listener({type: 'INVOICE_UPDATED', invoiceId: 1, invoiceCode: 'INV-1', status: 'PAID', timestamp: 't'} as RealtimeServerFrame);
            }
        });
        expect(invalidateSpy).not.toHaveBeenCalled();

        const orderFrame = {
            type: 'ORDER_UPDATED',
            missionId: 501,
            orderId: 501,
            status: 'IN_PROGRESS',
            statusGroup: 'IN_FLIGHT',
            timestamp: '2026-12-05T10:00:00Z',
        } as unknown as RealtimeServerFrame;

        await act(async () => {
            for (const listener of frameListeners) listener(orderFrame);
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: projectKeys.all(19)});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(19, 'orders')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(19, 'customer')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(19, 'marketplace')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: projectKeys.orderTracking(19, 501)});
        expect(showToast).toHaveBeenCalledTimes(1);

        // Sending same status again is deduplicated
        await act(async () => {
            for (const listener of frameListeners) listener(orderFrame);
        });
        expect(showToast).toHaveBeenCalledTimes(1);

        // Warning/failure tone maps warning -> error
        const failedFrame = {
            type: 'ORDER_UPDATED',
            missionId: 501,
            status: 'FAILED',
            statusGroup: 'CANCELLED',
        } as unknown as RealtimeServerFrame;
        await act(async () => {
            for (const listener of frameListeners) listener(failedFrame);
        });
        expect(showToast).toHaveBeenCalledTimes(2);
    });

    test('useCustomerOrderSummary flags isNotFound when backend returns 404', async () => {
        vi.mocked(ordersService.summary).mockRejectedValueOnce({status: 404});

        const missing = await renderHook(() => useCustomerOrderSummary());
        await waitFor(() => {
            expect(missing.result.current.isError).toBe(true);
            expect(missing.result.current.isNotFound).toBe(true);
        });

        vi.mocked(ordersService.summary).mockResolvedValueOnce({
            pending: 1,
            scheduled: 2,
            inFlight: 1,
            delivered: 3,
            toReview: 1,
        } as never);
        const found = await renderHook(() => useCustomerOrderSummary());
        await waitFor(() => {
            expect(found.result.current.data).toMatchObject({inFlight: 1});
            expect(found.result.current.isNotFound).toBe(false);
        });
    });

    test('useOrderTracking validates orderId and fetches tracking state', async () => {
        vi.mocked(ordersService.tracking).mockResolvedValue({orderId: 501, status: 'IN_PROGRESS'} as never);

        const invalid = await renderHook(() => useOrderTracking(0));
        expect(invalid.result.current.fetchStatus).toBe('idle');

        const tracking = await renderHook(() => useOrderTracking(501, true));
        await waitFor(() => {
            expect(tracking.result.current.data).toEqual({orderId: 501, status: 'IN_PROGRESS'});
        });
        expect(ordersService.tracking).toHaveBeenCalledWith(501, expect.any(AbortSignal));
    });
});
