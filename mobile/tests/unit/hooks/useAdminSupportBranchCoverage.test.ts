import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mobileSupportService} from '@/api/support.api';
import {
    useAdminSupportRealtime,
    useAdminSupportSummary,
    useAdminSupportThreadDetail,
    useAdminSupportThreads,
} from '@/hooks/useAdminSupportMobile';
import {sessionStore} from '@/lib/api/session';
import {realtimeWs, type RealtimeServerFrame} from '@/lib/realtime/realtime-ws';
import {useAuth} from '@/providers/AuthContext';
import {supportKeys} from '@/shared/hooks/support-query-keys';
import {act, cleanupHooks, renderHook} from './_helpers/renderHook';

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

describe('useAdminSupportMobile branch coverage', () => {
    let frameListeners: ((frame: RealtimeServerFrame) => void)[] = [];
    let statusListeners: ((connected: boolean) => void)[] = [];

    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        frameListeners = [];
        statusListeners = [];
        vi.mocked(sessionStore.read).mockReturnValue(null);
        vi.mocked(realtimeWs.isConnected).mockReturnValue(false);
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
            thread: {id: 501, unreadForAdmin: 0, updatedAt: '2026-12-06T10:00:00Z'},
            messages: [],
        } as never);
        vi.mocked(mobileSupportService.adminSummary).mockResolvedValue({openCount: 1, unreadTotal: 1} as never);
        vi.mocked(mobileSupportService.adminThreads).mockResolvedValue({content: [], totalElements: 0} as never);
        vi.mocked(mobileSupportService.adminThreadDetail).mockResolvedValue({
            thread: {id: 501, unreadForAdmin: 0, updatedAt: '2026-12-06T10:00:00Z'},
            messages: [],
        } as never);
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 9},
            status: 'signed-in',
            can: () => true,
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
        vi.useRealTimers();
    });

    test('covers visitor typing timeout expiry, admin idle timer expiry, duplicate frame dedupe, and status disconnect', async () => {
        const onDeleted = vi.fn();
        const hook = await renderHook(() => useAdminSupportRealtime(true, onDeleted));

        // Status listener called with false (does not ack delivered)
        await act(async () => {
            statusListeners.forEach(cb => cb(false));
        });
        expect(mobileSupportService.adminAcknowledgeDelivered).not.toHaveBeenCalled();

        // Visitor typing true -> timer expires after 5s (lines 35-43)
        const typingFrame: RealtimeServerFrame = {
            type: 'SUPPORT_VISITOR_TYPING',
            timestamp: '2026-12-06T10:00:00Z',
            threadId: 501,
            typing: true,
        };
        await act(async () => {
            frameListeners.forEach(cb => cb(typingFrame));
            // Same frame object again hits dedupe (line 101)
            frameListeners.forEach(cb => cb(typingFrame));
        });
        expect(hook.result.current.visitorTypingByThread[501]).toBe(true);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(5_100);
        });
        expect(hook.result.current.visitorTypingByThread[501]).toBeUndefined();

        // Admin typing true -> throttle + idle timeout after 3s (lines 220-224)
        await act(async () => {
            hook.result.current.notifyAdminTyping(501, true);
            // Second call within 1.8s throttles sendAdminTyping(true)
            hook.result.current.notifyAdminTyping(501, true);
        });
        expect(realtimeWs.sendAdminTyping).toHaveBeenCalledTimes(1);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(3_100);
        });
        expect(realtimeWs.sendAdminTyping).toHaveBeenLastCalledWith(501, false);
    });

    test('covers ADMIN_SUPPORT_UPDATED without summary/messages, mounted thread auto-markRead, unmounted list merge, and deleted without summary', async () => {
        const detailHook = await renderHook(() => useAdminSupportThreadDetail(501, true));
        const client = detailHook.queryClient;

        // Pre-seed thread cache & thread list cache (both matching and non-matching lists)
        const threadKey = supportKeys.thread(9, 501);
        client.setQueryData(threadKey, {
            thread: {id: 501, unreadForAdmin: 2, updatedAt: '2026-12-06T09:00:00Z'},
            messages: [],
        });
        client.setQueryData(supportKeys.threads(9, {status: 'OPEN', page: 0, size: 20}), {
            content: [{id: 999, unreadForAdmin: 0, updatedAt: '2026-12-06T08:00:00Z'}],
            totalElements: 1,
        });
        client.setQueryData(supportKeys.threads(9, {status: 'ALL' as unknown as '', page: 0, size: 20}), undefined);

        // 1) ADMIN_SUPPORT_UPDATED without summary and without messages (lines 122, 132-136) + mounted auto-markRead (lines 140-145)
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({
                    type: 'ADMIN_SUPPORT_UPDATED',
                    timestamp: '2026-12-06T10:01:00Z',
                    thread: {
                        id: 501,
                        unreadForAdmin: 1,
                        lastSenderRole: 'ADMIN',
                        updatedAt: '2026-12-06T10:01:00Z',
                    } as never,
                }),
            );
        });
        expect(mobileSupportService.adminMarkRead).toHaveBeenCalledWith(501);

        // 2) ADMIN_SUPPORT_UPDATED with messages while thread 501 IS mounted (line 129 true branch)
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({
                    type: 'ADMIN_SUPPORT_UPDATED',
                    timestamp: '2026-12-06T10:02:00Z',
                    thread: {
                        id: 501,
                        unreadForAdmin: 0,
                        lastSenderRole: 'VISITOR',
                        updatedAt: '2026-12-06T10:02:00Z',
                    } as never,
                    messages: [
                        {id: 1, senderRole: 'VISITOR', content: 'hi', readAt: null, deliveredAt: null} as never,
                    ],
                }),
            );
        });
        expect(mobileSupportService.adminMarkRead).toHaveBeenCalledTimes(2);

        // 3) ADMIN_SUPPORT_UPDATED for unmounted thread 777 without messages and no cached detail (line 134 prev=undefined)
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({
                    type: 'ADMIN_SUPPORT_UPDATED',
                    timestamp: '2026-12-06T10:03:00Z',
                    thread: {
                        id: 777,
                        unreadForAdmin: 0,
                        lastSenderRole: 'ADMIN',
                        updatedAt: '2026-12-06T10:03:00Z',
                    } as never,
                }),
            );
        });

        // 4) SUPPORT_THREAD_DELETED without summary (line 183) + non-matching frame type (line 165 false)
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({
                    type: 'SUPPORT_THREAD_DELETED',
                    timestamp: '2026-12-06T10:04:00Z',
                    threadId: 501,
                }),
            );
            frameListeners.forEach(cb =>
                cb({
                    type: 'PONG',
                    timestamp: '2026-12-06T10:04:01Z',
                }),
            );
        });

        // Disabled / null-id branches for summary, threads, detail (lines 91, 243, 255, 273)
        await renderHook(() => useAdminSupportSummary(false));
        await renderHook(() => useAdminSupportThreads({page: 0, size: 10}, false));
        await renderHook(() => useAdminSupportThreadDetail(null, true));
    });
});
