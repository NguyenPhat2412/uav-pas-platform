import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mobileSupportService} from '@/api/support.api';
import {usePublicSupportSession} from '@/hooks/usePublicSupportMobile';
import {ApiError} from '@/lib/api/client';
import {sessionStore} from '@/lib/api/session';
import {realtimeWs, type RealtimeServerFrame} from '@/lib/realtime/realtime-ws';
import {
    clearSupportVisitorToken,
    readSupportVisitorToken,
    writeSupportVisitorToken,
} from '@/lib/storage/secure-tokens';
import {useAuth} from '@/providers/AuthContext';
import {supportKeys} from '@/shared/hooks/support-query-keys';
import {act, cleanupHooks, renderHook} from './_helpers/renderHook';

vi.mock('@/api/support.api', () => ({
    mobileSupportService: {
        siteInfo: vi.fn(),
        getPublicThread: vi.fn(),
        markPublicRead: vi.fn(),
        createPublicThread: vi.fn(),
        sendPublicMessage: vi.fn(),
    },
}));

vi.mock('@/lib/api/client', () => {
    class MockApiError extends Error {
        readonly status: number;
        constructor(status: number, message = 'API Error') {
            super(message);
            this.status = status;
        }
    }
    return {ApiError: MockApiError};
});

vi.mock('@/lib/api/session', () => ({
    sessionStore: {read: vi.fn()},
}));

vi.mock('@/lib/realtime/realtime-ws', () => ({
    realtimeWs: {
        isConnected: vi.fn(),
        syncAccessToken: vi.fn(),
        setVisitorToken: vi.fn(),
        subscribeStatus: vi.fn(),
        subscribe: vi.fn(),
        sendVisitorTyping: vi.fn(),
    },
}));

vi.mock('@/lib/storage/secure-tokens', () => ({
    readSupportVisitorToken: vi.fn(),
    writeSupportVisitorToken: vi.fn(),
    clearSupportVisitorToken: vi.fn(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('usePublicSupportMobile branch coverage', () => {
    let frameListeners: ((frame: RealtimeServerFrame) => void)[] = [];

    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        frameListeners = [];
        vi.mocked(sessionStore.read).mockReturnValue(null);
        vi.mocked(realtimeWs.isConnected).mockReturnValue(true);
        vi.mocked(realtimeWs.subscribeStatus).mockReturnValue(() => undefined);
        vi.mocked(realtimeWs.subscribe).mockImplementation(cb => {
            frameListeners.push(cb);
            return () => {
                frameListeners = frameListeners.filter(fn => fn !== cb);
            };
        });
        vi.mocked(readSupportVisitorToken).mockResolvedValue('vis-stored-1');
        vi.mocked(writeSupportVisitorToken).mockResolvedValue(undefined);
        vi.mocked(clearSupportVisitorToken).mockResolvedValue(undefined);
        vi.mocked(mobileSupportService.getPublicThread).mockResolvedValue({
            threadId: 77,
            visitorToken: 'vis-stored-1',
            unreadForVisitor: 0,
            messages: [],
        } as never);
        vi.mocked(mobileSupportService.markPublicRead).mockRejectedValue(new Error('network fail'));
        vi.mocked(useAuth).mockReturnValue({user: {id: 5}} as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
        vi.useRealTimers();
    });

    test('hydrates stored visitor token, handles undelivered peek, typing timers, mismatched thread IDs, and 500 error', async () => {
        // Hydrates stored token on first mount (lines 73-75)
        const hook = await renderHook(() => usePublicSupportSession(false));
        await act(async () => {
            await Promise.resolve();
            await Promise.resolve();
        });
        expect(hook.result.current.visitorToken).toBe('vis-stored-1');

        const client = hook.queryClient;
        client.setQueryData([...supportKeys.publicSession('vis-stored-1'), 'peek'], {
            threadId: 77,
            visitorToken: 'vis-stored-1',
            unreadForVisitor: 0,
            messages: [],
        });

        // 1) SUPPORT_THREAD_UPDATED for wrong visitorToken is ignored (line 115)
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({
                    type: 'SUPPORT_THREAD_UPDATED',
                    timestamp: '2026-12-06T10:00:00Z',
                    session: {threadId: 99, visitorToken: 'other-tok', unreadForVisitor: 1, messages: []} as never,
                }),
            );
        });

        // 2) SUPPORT_THREAD_UPDATED with markRead=false and undelivered ADMIN msg triggers peek getPublicThread (lines 133-135)
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({
                    type: 'SUPPORT_THREAD_UPDATED',
                    timestamp: '2026-12-06T10:00:01Z',
                    session: {
                        threadId: 77,
                        visitorToken: 'vis-stored-1',
                        unreadForVisitor: 1,
                        messages: [{id: 1, senderRole: 'ADMIN', readAt: null, deliveredAt: null}],
                    } as never,
                }),
            );
        });
        expect(mobileSupportService.getPublicThread).toHaveBeenCalledWith('vis-stored-1', false);

        // 3) SUPPORT_ADMIN_TYPING with mismatched threadId is ignored (line 147)
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({
                    type: 'SUPPORT_ADMIN_TYPING',
                    timestamp: '2026-12-06T10:00:02Z',
                    threadId: 999,
                    typing: true,
                }),
            );
        });
        expect(hook.result.current.adminTyping).toBe(false);

        // 4) SUPPORT_ADMIN_TYPING matching threadId sets adminTyping and expires after 5s (lines 151-154)
        client.removeQueries({queryKey: supportKeys.publicSession('vis-stored-1'), exact: true});
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({
                    type: 'SUPPORT_ADMIN_TYPING',
                    timestamp: '2026-12-06T10:00:03Z',
                    threadId: 77,
                    typing: true,
                }),
            );
        });
        expect(hook.result.current.adminTyping).toBe(true);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(5_100);
        });
        expect(hook.result.current.adminTyping).toBe(false);

        // 5) notifyVisitorTyping throttled + idle timer fires after 3s (lines 194, 198-202)
        await act(async () => {
            hook.result.current.notifyVisitorTyping(true);
            hook.result.current.notifyVisitorTyping(true);
        });
        expect(realtimeWs.sendVisitorTyping).toHaveBeenCalledTimes(1);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(3_100);
        });
        expect(realtimeWs.sendVisitorTyping).toHaveBeenLastCalledWith('vis-stored-1', false);

        // 6) SUPPORT_THREAD_DELETED with mismatched threadId does not reset; unknown frame type ignored
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({
                    type: 'SUPPORT_THREAD_DELETED',
                    timestamp: '2026-12-06T10:00:04Z',
                    threadId: 888,
                }),
            );
            frameListeners.forEach(cb =>
                cb({
                    type: 'PONG',
                    timestamp: '2026-12-06T10:00:05Z',
                }),
            );
        });
        expect(hook.result.current.visitorToken).toBe('vis-stored-1');

        // 7) Non-404/400 error from getPublicThread rethrows (line 223)
        vi.mocked(mobileSupportService.getPublicThread).mockRejectedValueOnce(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'boom'));
        await act(async () => {
            await hook.result.current.refetch();
        });
        expect(hook.result.current.visitorToken).toBe('vis-stored-1');

        // 8) Reset session when no token left + notifyVisitorTyping when token is null (lines 103, 186)
        await act(async () => {
            await hook.result.current.resetSession();
            await hook.result.current.resetSession();
            hook.result.current.notifyVisitorTyping(true);
        });
        expect(hook.result.current.visitorToken).toBeNull();
    });

    test('covers markRead=true markPublicRead catch, SUPPORT_ADMIN_TYPING/DELETED without visitorToken', async () => {
        // visitorToken is null, user is present so WS subscribes
        const hook = await renderHook(() => usePublicSupportSession(true));
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({type: 'SUPPORT_ADMIN_TYPING', timestamp: '2026-12-06T10:00:00Z', threadId: 77, typing: true}),
            );
            frameListeners.forEach(cb =>
                cb({type: 'SUPPORT_THREAD_DELETED', timestamp: '2026-12-06T10:00:00Z', threadId: 77}),
            );
        });

        // Start a thread then send SUPPORT_THREAD_UPDATED with unreadForVisitor=0 and unread ADMIN msg -> markPublicRead rejects & caught (line 132)
        vi.mocked(mobileSupportService.createPublicThread).mockResolvedValueOnce({
            threadId: 88,
            visitorToken: 'vis-read-1',
            unreadForVisitor: 0,
            messages: [],
        } as never);
        await act(async () => {
            await hook.result.current.startThread.mutateAsync({
                visitorName: 'A',
                visitorEmail: 'a@b.c',
                message: 'hi',
            } as never);
        });
        await act(async () => {
            frameListeners.forEach(cb =>
                cb({
                    type: 'SUPPORT_THREAD_UPDATED',
                    timestamp: '2026-12-06T10:01:00Z',
                    session: {
                        threadId: 88,
                        visitorToken: 'vis-read-1',
                        unreadForVisitor: 0,
                        messages: [{id: 2, senderRole: 'ADMIN', readAt: null, deliveredAt: '2026-12-06T10:01:00Z'}],
                    } as never,
                }),
            );
            await Promise.resolve();
        });
        expect(mobileSupportService.markPublicRead).toHaveBeenCalledWith('vis-read-1');

        // Clean up cached token for other tests
        await act(async () => {
            await hook.result.current.resetSession();
        });
    });
});
