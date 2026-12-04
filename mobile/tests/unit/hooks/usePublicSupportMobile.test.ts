import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mobileSupportService} from '@/api/support.api';
import {usePublicSiteInfo, usePublicSupportSession} from '@/hooks/usePublicSupportMobile';
import {ApiError} from '@/lib/api/client';
import {sessionStore} from '@/lib/api/session';
import {realtimeWs, type RealtimeServerFrame} from '@/lib/realtime/realtime-ws';
import {
    clearSupportVisitorToken,
    readSupportVisitorToken,
    writeSupportVisitorToken,
} from '@/lib/storage/secure-tokens';
import {useAuth} from '@/providers/AuthContext';
import type {PublicSupportThreadSession} from '@/shared/types/support.types';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/support.api', () => ({
    mobileSupportService: {
        siteInfo: vi.fn(),
        getPublicThread: vi.fn(),
        createPublicThread: vi.fn(),
        sendPublicMessage: vi.fn(),
        markPublicRead: vi.fn(),
    },
}));

vi.mock('@/lib/api/client', () => {
    class MockApiError extends Error {
        readonly status: number;
        constructor(status: number, _error = 'ERR', message = 'API Error') {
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

const sampleSession = (overrides: Partial<PublicSupportThreadSession> = {}): PublicSupportThreadSession =>
    ({
        threadId: 500,
        visitorToken: 'vis-tok-1',
        unreadForVisitor: 1,
        status: 'OPEN',
        messages: [
            {id: 1, senderRole: 'ADMIN', content: 'How can we help?', readAt: null, deliveredAt: null},
        ],
        ...overrides,
    }) as unknown as PublicSupportThreadSession;

describe('usePublicSupportMobile hooks', () => {
    let frameListeners: ((frame: RealtimeServerFrame) => void)[] = [];
    let statusListeners: ((connected: boolean) => void)[] = [];

    beforeEach(() => {
        vi.clearAllMocks();
        frameListeners = [];
        statusListeners = [];
        vi.mocked(sessionStore.read).mockReturnValue({accessToken: 'jwt-pub'} as never);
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
        vi.mocked(readSupportVisitorToken).mockResolvedValue(null);
        vi.mocked(writeSupportVisitorToken).mockResolvedValue(undefined);
        vi.mocked(clearSupportVisitorToken).mockResolvedValue(undefined);
        vi.mocked(useAuth).mockReturnValue({user: {id: 12}} as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('usePublicSiteInfo fetches site info', async () => {
        vi.mocked(mobileSupportService.siteInfo).mockResolvedValue({dispatchHotline: '1900'} as never);
        const {result} = await renderHook(() => usePublicSiteInfo());
        await waitFor(() => expect(result.current.data).toEqual({dispatchHotline: '1900'}));
    });

    test('starts thread, sends message, handles realtime updates/typing/delete, and resets on 404', async () => {
        const created = sampleSession({unreadForVisitor: 0, messages: []});
        const replied = sampleSession({unreadForVisitor: 0, messages: [{id: 2, senderRole: 'VISITOR', content: 'Hi'} as never]});
        const marked = sampleSession({unreadForVisitor: 0, messages: [{id: 3, senderRole: 'ADMIN', content: 'Hello', readAt: 'now'} as never]});

        vi.mocked(mobileSupportService.createPublicThread).mockResolvedValue(created);
        vi.mocked(mobileSupportService.sendPublicMessage).mockResolvedValue(replied);
        vi.mocked(mobileSupportService.getPublicThread).mockResolvedValue(created);
        vi.mocked(mobileSupportService.markPublicRead).mockResolvedValue(marked);

        const {result} = await renderHook(() => usePublicSupportSession(true));
        await waitFor(() => expect(result.current.hydrated).toBe(true));

        // Sending before starting thread rejects
        await act(async () => {
            await expect(result.current.sendMessage.mutateAsync('No token yet')).rejects.toThrow('Missing support visitor token');
        });

        // Start a new thread
        await act(async () => {
            await result.current.startThread.mutateAsync({visitorName: 'Lan', message: 'Need help'} as never);
        });
        expect(writeSupportVisitorToken).toHaveBeenCalledWith('vis-tok-1');
        expect(result.current.visitorToken).toBe('vis-tok-1');
        expect(result.current.session?.threadId).toBe(500);

        // Send a visitor message
        await act(async () => {
            await result.current.sendMessage.mutateAsync('Hi');
        });
        expect(mobileSupportService.sendPublicMessage).toHaveBeenCalledWith('vis-tok-1', 'Hi');

        // Visitor typing throttle & stop
        await act(async () => {
            result.current.notifyVisitorTyping(true);
            result.current.notifyVisitorTyping(false);
        });
        expect(realtimeWs.sendVisitorTyping).toHaveBeenCalledWith('vis-tok-1', true);
        expect(realtimeWs.sendVisitorTyping).toHaveBeenCalledWith('vis-tok-1', false);

        // Admin typing frames toggle adminTyping
        await act(async () => {
            frameListeners.forEach(fn => fn({type: 'SUPPORT_ADMIN_TYPING', threadId: 500, typing: true} as RealtimeServerFrame));
        });
        expect(result.current.adminTyping).toBe(true);
        await act(async () => {
            frameListeners.forEach(fn => fn({type: 'SUPPORT_ADMIN_TYPING', threadId: 500, typing: false} as RealtimeServerFrame));
        });
        expect(result.current.adminTyping).toBe(false);

        // SUPPORT_THREAD_UPDATED with unread admin message triggers markPublicRead when markRead=true
        await act(async () => {
            frameListeners.forEach(fn =>
                fn({
                    type: 'SUPPORT_THREAD_UPDATED',
                    session: sampleSession({unreadForVisitor: 1}),
                } as RealtimeServerFrame),
            );
        });
        await waitFor(() => {
            expect(mobileSupportService.markPublicRead).toHaveBeenCalledWith('vis-tok-1');
        });

        // WS status update
        await act(async () => {
            statusListeners.forEach(fn => fn(false));
        });
        expect(result.current.wsConnected).toBe(false);

        // SUPPORT_THREAD_DELETED resets the visitor session
        await act(async () => {
            frameListeners.forEach(fn => fn({type: 'SUPPORT_THREAD_DELETED', threadId: 500} as RealtimeServerFrame));
        });
        await waitFor(() => {
            expect(result.current.visitorToken).toBeNull();
            expect(clearSupportVisitorToken).toHaveBeenCalled();
        });

        // Start again, then simulate 404 on refetch -> auto resets session
        vi.mocked(mobileSupportService.getPublicThread).mockRejectedValueOnce(new ApiError(404, 'NOT_FOUND', 'Not found'));
        await act(async () => {
            await result.current.startThread.mutateAsync({visitorName: 'Lan', message: 'Again'} as never);
        });
        await act(async () => {
            await result.current.refetch();
        });
        await waitFor(() => {
            expect(result.current.visitorToken).toBeNull();
        });
    });
});
