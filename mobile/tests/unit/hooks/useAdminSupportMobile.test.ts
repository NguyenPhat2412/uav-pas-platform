import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mobileSupportService} from '@/api/support.api';
import {
    useAdminQuickReplies,
    useAdminSupportMutations,
    useAdminSupportRealtime,
    useAdminSupportSummary,
    useAdminSupportThreadDetail,
    useAdminSupportThreads,
    useCanManageSupport,
} from '@/hooks/useAdminSupportMobile';
import {sessionStore} from '@/lib/api/session';
import {realtimeWs, type RealtimeServerFrame} from '@/lib/realtime/realtime-ws';
import {useAuth} from '@/providers/AuthContext';
import {supportKeys} from '@/shared/hooks/support-query-keys';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/support.api', () => ({
    mobileSupportService: {
        adminAcknowledgeDelivered: vi.fn(),
        adminMarkRead: vi.fn(),
        adminSummary: vi.fn(),
        adminThreads: vi.fn(),
        adminThreadDetail: vi.fn(),
        adminQuickReplies: vi.fn(),
        adminReply: vi.fn(),
        adminUpdateStatus: vi.fn(),
        adminDeleteThread: vi.fn(),
        adminCreateQuickReply: vi.fn(),
        adminDeleteQuickReply: vi.fn(),
    },
}));

vi.mock('@/lib/api/session', () => ({
    sessionStore: {read: vi.fn()},
}));

vi.mock('@/lib/realtime/realtime-ws', () => ({
    realtimeWs: {
        isConnected: vi.fn(),
        syncAccessToken: vi.fn(),
        subscribeStatus: vi.fn(),
        subscribe: vi.fn(),
        sendAdminTyping: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useAdminSupportMobile hooks', () => {
    let frameListeners: ((frame: RealtimeServerFrame) => void)[] = [];
    let statusListeners: ((connected: boolean) => void)[] = [];

    beforeEach(() => {
        vi.clearAllMocks();
        frameListeners = [];
        statusListeners = [];
        vi.mocked(sessionStore.read).mockReturnValue({accessToken: 'jwt-admin'} as never);
        vi.mocked(realtimeWs.isConnected).mockReturnValue(true);
        vi.mocked(realtimeWs.subscribeStatus).mockImplementation(cb => {
            statusListeners.push(cb);
            return () => {
                statusListeners = statusListeners.filter(fn => fn !== cb);
            };
        });
        vi.mocked(realtimeWs.subscribe).mockImplementation(cb => {
            frameListeners.push(cb);
            return () => {
                frameListeners = frameListeners.filter(fn => fn !== cb);
            };
        });
        vi.mocked(mobileSupportService.adminAcknowledgeDelivered).mockResolvedValue(undefined as never);
        vi.mocked(mobileSupportService.adminMarkRead).mockResolvedValue({
            thread: {id: 801, unreadForAdmin: 0, updatedAt: '2026-12-05T12:00:00Z'},
            messages: [],
        } as never);
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 1},
            status: 'signed-in',
            can: (perm: string) => perm === 'SUPPORT_MANAGE',
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useCanManageSupport checks signed-in status and SUPPORT_MANAGE permission', async () => {
        const allowed = await renderHook(() => useCanManageSupport());
        expect(allowed.result.current).toBe(true);

        vi.mocked(useAuth).mockReturnValue({
            user: {id: 1},
            status: 'signed-out',
            can: () => true,
        } as unknown as ReturnType<typeof useAuth>);
        const denied = await renderHook(() => useCanManageSupport());
        expect(denied.result.current).toBe(false);
    });

    test('useAdminSupportRealtime handles typing, summary, thread updates (mounted & unmounted), delete, and notifyAdminTyping', async () => {
        const onDeleted = vi.fn();
        const {result, queryClient} = await renderHook(() => useAdminSupportRealtime(true, onDeleted));

        // Seed thread list cache
        queryClient.setQueryData(supportKeys.threads(1, {}), {
            content: [
                {id: 801, updatedAt: '2026-12-05T10:00:00Z', unreadForAdmin: 0},
                {id: 802, updatedAt: '2026-12-05T11:00:00Z', unreadForAdmin: 0},
            ],
            totalElements: 2,
        });

        // Status connected triggers adminAcknowledgeDelivered
        await act(async () => {
            statusListeners.forEach(fn => fn(true));
        });
        expect(mobileSupportService.adminAcknowledgeDelivered).toHaveBeenCalled();

        // Visitor typing start & stop
        await act(async () => {
            frameListeners.forEach(fn => fn({type: 'SUPPORT_VISITOR_TYPING', threadId: 801, typing: true} as RealtimeServerFrame));
        });
        expect(result.current.visitorTypingByThread[801]).toBe(true);

        // Summary updated frame
        await act(async () => {
            frameListeners.forEach(fn =>
                fn({type: 'SUPPORT_SUMMARY_UPDATED', summary: {openCount: 3, unreadCount: 2}} as unknown as RealtimeServerFrame),
            );
        });
        expect(queryClient.getQueryData(supportKeys.summary(1))).toEqual({openCount: 3, unreadCount: 2});

        // ADMIN_SUPPORT_UPDATED with undelivered visitor message (thread not mounted) -> acknowledges delivered & re-sorts list
        await act(async () => {
            frameListeners.forEach(fn =>
                fn({
                    type: 'ADMIN_SUPPORT_UPDATED',
                    thread: {id: 801, lastSenderRole: 'VISITOR', unreadForAdmin: 1, updatedAt: '2026-12-05T12:00:00Z'},
                    messages: [{id: 1, senderRole: 'VISITOR', deliveredAt: null, readAt: null}],
                    summary: {openCount: 3, unreadCount: 3},
                } as unknown as RealtimeServerFrame),
            );
        });
        expect(result.current.visitorTypingByThread[801]).toBeUndefined();
        expect(queryClient.getQueryData(supportKeys.summary(1))).toEqual({openCount: 3, unreadCount: 3});
        const sortedList = queryClient.getQueryData<{content: {id: number}[]}>(supportKeys.threads(1, {}));
        expect(sortedList?.content[0]?.id).toBe(801);

        // SUPPORT_THREAD_DELETED removes thread from list and invokes onThreadDeleted
        await act(async () => {
            frameListeners.forEach(fn =>
                fn({
                    type: 'SUPPORT_THREAD_DELETED',
                    threadId: 801,
                    summary: {openCount: 2, unreadCount: 0},
                } as unknown as RealtimeServerFrame),
            );
        });
        expect(onDeleted).toHaveBeenCalledWith(801);
        const afterDelete = queryClient.getQueryData<{content: {id: number}[]; totalElements: number}>(supportKeys.threads(1, {}));
        expect(afterDelete?.content).toHaveLength(1);
        expect(afterDelete?.totalElements).toBe(1);

        // notifyAdminTyping validates threadId, throttles true, sends false
        await act(async () => {
            result.current.notifyAdminTyping(0, true);
            result.current.notifyAdminTyping(802, true);
            result.current.notifyAdminTyping(802, false);
        });
        expect(realtimeWs.sendAdminTyping).toHaveBeenCalledWith(802, true);
        expect(realtimeWs.sendAdminTyping).toHaveBeenCalledWith(802, false);
    });

    test('admin support queries and mutations fetch data and update/invalidate caches', async () => {
        vi.mocked(mobileSupportService.adminSummary).mockResolvedValue({openCount: 2} as never);
        vi.mocked(mobileSupportService.adminThreads).mockResolvedValue({content: [{id: 802}], totalElements: 1} as never);
        vi.mocked(mobileSupportService.adminThreadDetail).mockResolvedValue({thread: {id: 802}, messages: []} as never);
        vi.mocked(mobileSupportService.adminQuickReplies).mockResolvedValue([{id: 1, title: 'Greeting'}] as never);
        vi.mocked(mobileSupportService.adminReply).mockResolvedValue({thread: {id: 802}, messages: [{id: 9}]} as never);
        vi.mocked(mobileSupportService.adminUpdateStatus).mockResolvedValue({id: 802, status: 'RESOLVED'} as never);
        vi.mocked(mobileSupportService.adminDeleteThread).mockResolvedValue(undefined as never);
        vi.mocked(mobileSupportService.adminCreateQuickReply).mockResolvedValue({id: 2} as never);
        vi.mocked(mobileSupportService.adminDeleteQuickReply).mockResolvedValue(undefined as never);

        const summary = await renderHook(() => useAdminSupportSummary(true));
        const threads = await renderHook(() => useAdminSupportThreads({status: 'OPEN'}, true));
        const detail = await renderHook(() => useAdminSupportThreadDetail(802, true));
        const quickReplies = await renderHook(() => useAdminQuickReplies(true));

        await waitFor(() => {
            expect(summary.result.current.isSuccess).toBe(true);
            expect(threads.result.current.isSuccess).toBe(true);
            expect(detail.result.current.isSuccess).toBe(true);
            expect(quickReplies.result.current.isSuccess).toBe(true);
        });

        const mutations = await renderHook(() => useAdminSupportMutations(), {
            queryClient: detail.queryClient,
        });
        const invalidateSpy = vi.spyOn(detail.queryClient, 'invalidateQueries');

        await act(async () => {
            await mutations.result.current.reply.mutateAsync({id: 802, body: {content: 'On it'} as never});
            await mutations.result.current.updateStatus.mutateAsync({id: 802, status: 'RESOLVED'});
            await mutations.result.current.deleteThread.mutateAsync(802);
            await mutations.result.current.createQuickReply.mutateAsync({title: 'Thanks', body: 'Thank you'} as never);
            await mutations.result.current.deleteQuickReply.mutateAsync(2);
        });

        expect(mobileSupportService.adminReply).toHaveBeenCalledWith(802, {content: 'On it'});
        expect(mobileSupportService.adminUpdateStatus).toHaveBeenCalledWith(802, 'RESOLVED');
        expect(mobileSupportService.adminDeleteThread).toHaveBeenCalledWith(802);
        expect(detail.queryClient.getQueryData(supportKeys.thread(1, 802))).toBeUndefined();
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: supportKeys.summary(1)});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: supportKeys.threadsAll(1)});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: supportKeys.quickReplies(1)});
    });
});
