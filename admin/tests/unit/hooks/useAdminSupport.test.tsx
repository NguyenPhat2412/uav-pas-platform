// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    personalizeQuickReply,
    useAdminSupportRealtime,
    useCreateSupportQuickReply,
    useDeleteSupportQuickReply,
    useDeleteSupportThread,
    useReplySupportThread,
    useSupportQuickReplies,
    useSupportSummary,
    useSupportThreadDetail,
    useSupportThreads,
    useUpdateSupportStatus,
} from '@/hooks/useAdminSupport';
import {useSupportOutbox} from '@/hooks/useSupportOutbox';
import {supportKeys} from '@/hooks/support-query-keys';
import type {AdminRealtimeFrame} from '@/lib/realtime-ws';

const authState = vi.hoisted(() => ({
    user: {id: 3, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['SUPPORT_MANAGE']),
}));

const wsState = vi.hoisted(() => ({
    connected: false,
    statusListeners: [] as Array<(connected: boolean) => void>,
    frameListeners: [] as Array<(frame: AdminRealtimeFrame) => void>,
    sent: [] as unknown[],
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));

vi.mock('@/lib/realtime-ws', () => ({
    adminRealtimeClient: {
        isConnected: () => wsState.connected,
        send: (frame: unknown) => wsState.sent.push(frame),
        subscribeStatus: (cb: (connected: boolean) => void) => {
            wsState.statusListeners.push(cb);
            return () => {
                const i = wsState.statusListeners.indexOf(cb);
                if (i >= 0) wsState.statusListeners.splice(i, 1);
            };
        },
        subscribeFrames: (cb: (frame: AdminRealtimeFrame) => void) => {
            wsState.frameListeners.push(cb);
            return () => {
                const i = wsState.frameListeners.indexOf(cb);
                if (i >= 0) wsState.frameListeners.splice(i, 1);
            };
        },
    },
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useAdminSupport & useSupportOutbox hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 3, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['SUPPORT_MANAGE']);
        wsState.connected = false;
        wsState.statusListeners.length = 0;
        wsState.frameListeners.length = 0;
        wsState.sent.length = 0;
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-support';
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('personalizes quick reply templates with trimmed name or default fallback', () => {
        expect(personalizeQuickReply('Xin chào {name}, {NAME}!', '  Minh  ')).toBe('Xin chào Minh, Minh!');
        expect(personalizeQuickReply('Chào {name}', '   ')).toBe('Chào Anh/Chị');
    });

    it('handles realtime typing indicator, throttling, summary/thread updates, mark-read and thread deletion', async () => {
        vi.useFakeTimers();
        const fetchCalls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            fetchCalls.push(String(input));
            return json({thread: {id: 10, unreadForAdmin: 0}, messages: []});
        }));

        const {result, unmount} = renderHook(() => useAdminSupportRealtime(true), {wrapper});

        // Typing throttling (within 1800ms ignored, typing=false resets throttle)
        act(() => {
            result.current.notifyAdminTyping(0, true);
            result.current.notifyAdminTyping(10, true);
            result.current.notifyAdminTyping(10, true);
        });
        expect(wsState.sent).toHaveLength(1);
        act(() => result.current.notifyAdminTyping(10, false));
        expect(wsState.sent).toHaveLength(2);
        act(() => result.current.notifyAdminTyping(10, true));
        expect(wsState.sent).toHaveLength(3);

        // Visitor typing indicator appears and expires after 4500ms
        act(() => {
            wsState.frameListeners.forEach(cb =>
                cb({type: 'SUPPORT_VISITOR_TYPING', timestamp: '2026-05-01', threadId: 10, senderName: 'An', typing: true}),
            );
        });
        expect(result.current.typingByThread[10]).toBe('An');

        act(() => vi.advanceTimersByTime(4600));
        expect(result.current.typingByThread[10]).toBeUndefined();

        // Visitor typing=false clears immediately
        act(() => {
            wsState.frameListeners.forEach(cb =>
                cb({type: 'SUPPORT_VISITOR_TYPING', timestamp: '2026-05-01', threadId: 11, typing: true}),
            );
        });
        expect(result.current.typingByThread[11]).toBe('Khách hàng');
        act(() => {
            wsState.frameListeners.forEach(cb =>
                cb({type: 'SUPPORT_VISITOR_TYPING', timestamp: '2026-05-01', threadId: 11, typing: false}),
            );
        });
        expect(result.current.typingByThread[11]).toBeUndefined();

        // Connect status acknowledges delivered
        act(() => {
            wsState.statusListeners.forEach(cb => cb(true));
        });
        expect(result.current.wsConnected).toBe(true);
        expect(fetchCalls.some(u => u.includes('/delivered'))).toBe(true);

        // ADMIN_SUPPORT_UPDATED on unmounted thread triggers delivered ack & updates summary
        qc.setQueryData(supportKeys.thread(3, 10), {thread: {id: 10}, messages: []});
        act(() => {
            wsState.frameListeners.forEach(cb =>
                cb({
                    type: 'ADMIN_SUPPORT_UPDATED',
                    timestamp: '2026-05-01',
                    thread: {id: 10, unreadForAdmin: 1, lastSenderRole: 'VISITOR'} as never,
                    messages: [{id: 1, senderRole: 'VISITOR', deliveredAt: null, readAt: null} as never],
                    summary: {unreadThreads: 2, openThreads: 5, inProgressThreads: 1, totalThreads: 6} as never,
                }),
            );
        });
        expect(qc.getQueryData(supportKeys.summary(3))).toEqual(expect.objectContaining({unreadThreads: 2}));

        // SUPPORT_SUMMARY_UPDATED & SUPPORT_THREAD_DELETED
        act(() => {
            wsState.frameListeners.forEach(cb =>
                cb({type: 'SUPPORT_SUMMARY_UPDATED', timestamp: '2026-05-01', summary: {unreadThreads: 0} as never}),
            );
            wsState.frameListeners.forEach(cb =>
                cb({type: 'SUPPORT_THREAD_DELETED', timestamp: '2026-05-01', threadId: 10, summary: {unreadThreads: 0} as never}),
            );
        });
        expect(qc.getQueryData(supportKeys.thread(3, 10))).toBeUndefined();
        unmount();
    });

    it('gates support queries on SUPPORT_MANAGE and executes reply, status, delete, and quick-reply mutations', async () => {
        const fetchMock = vi.fn(async () => json({thread: {id: 10}, messages: [], content: []}));
        vi.stubGlobal('fetch', fetchMock);

        authState.allowed = new Set();
        const blocked = renderHook(() => useSupportSummary(true), {wrapper});
        expect(blocked.result.current.fetchStatus).toBe('idle');
        blocked.unmount();

        authState.allowed = new Set(['SUPPORT_MANAGE']);
        const summary = renderHook(() => useSupportSummary(true), {wrapper});
        const threads = renderHook(() => useSupportThreads({status: 'OPEN', page: 0}, true), {wrapper});
        const detail = renderHook(() => useSupportThreadDetail(10), {wrapper});
        const nullDetail = renderHook(() => useSupportThreadDetail(null), {wrapper});
        const quickReplies = renderHook(() => useSupportQuickReplies(true), {wrapper});

        expect(nullDetail.result.current.fetchStatus).toBe('idle');
        await waitFor(() => {
            expect(summary.result.current.isSuccess).toBe(true);
            expect(threads.result.current.isSuccess).toBe(true);
            expect(detail.result.current.isSuccess).toBe(true);
            expect(quickReplies.result.current.isSuccess).toBe(true);
        });

        const reply = renderHook(() => useReplySupportThread(), {wrapper});
        const updateStatus = renderHook(() => useUpdateSupportStatus(), {wrapper});
        const delThread = renderHook(() => useDeleteSupportThread(), {wrapper});
        const createQr = renderHook(() => useCreateSupportQuickReply(), {wrapper});
        const delQr = renderHook(() => useDeleteSupportQuickReply(), {wrapper});

        await act(async () => {
            await reply.result.current.mutateAsync({id: 10, content: 'Hello', status: 'IN_PROGRESS'});
            await updateStatus.result.current.mutateAsync({id: 10, status: 'RESOLVED'});
            await delThread.result.current.mutateAsync(10);
            await createQr.result.current.mutateAsync({title: 'Hi', content: 'Hello {name}'} as never);
            await delQr.result.current.mutateAsync(4);
        });
        await waitFor(() => expect(delQr.result.current.isSuccess).toBe(true));
    });

    it('queues outbox messages sequentially, marks failures, retries failed entries, and clears scopes', async () => {
        let shouldFail = true;
        const dispatched: string[] = [];
        const onSendError = vi.fn();
        const dispatch = vi.fn(async (entry: {content: string}) => {
            dispatched.push(entry.content);
            if (shouldFail) throw new Error('Network down');
        });

        const {result} = renderHook(() => useSupportOutbox(dispatch, onSendError));

        // Blank content or empty scope is ignored
        expect(result.current.enqueue({scopeKey: 't-1', senderRole: 'ADMIN', senderName: 'Admin', content: '   '})).toBeNull();
        expect(result.current.enqueue({scopeKey: '', senderRole: 'ADMIN', senderName: 'Admin', content: 'Hi'})).toBeNull();

        let entryKey = '';
        act(() => {
            const entry = result.current.enqueue({scopeKey: 't-1', senderRole: 'ADMIN', senderName: 'Admin', content: '  First  '});
            entryKey = entry?.clientKey ?? '';
        });

        await waitFor(() => expect(result.current.outbox[0]?.status).toBe('failed'));
        expect(onSendError).toHaveBeenCalledTimes(1);

        // Retry succeeds and removes entry from outbox
        shouldFail = false;
        act(() => result.current.retry(entryKey));
        await waitFor(() => expect(result.current.outbox).toHaveLength(0));
        expect(dispatched).toEqual(['First', 'First']);

        // Failed messages across two scopes + clearScope(scopeKey) + clearScope()
        shouldFail = true;
        act(() => {
            result.current.enqueue({scopeKey: 't-1', senderRole: 'ADMIN', senderName: 'Admin', content: 'One'});
            result.current.enqueue({scopeKey: 't-2', senderRole: 'ADMIN', senderName: 'Admin', content: 'Two'});
        });
        await waitFor(() => expect(result.current.outbox.every(i => i.status === 'failed')).toBe(true));

        act(() => result.current.clearScope('t-1'));
        expect(result.current.outbox.map(i => i.scopeKey)).toEqual(['t-2']);

        act(() => result.current.clearScope());
        expect(result.current.outbox).toHaveLength(0);
    });
});
