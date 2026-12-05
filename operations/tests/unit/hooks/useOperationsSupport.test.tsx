// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {OperationsRealtimeFrame, OpsSupportQuickReply} from '@/lib/realtime-ws';
import {
    formatOpsSupportSource,
    formatOpsSupportTime,
    formatOpsSupportTopic,
    personalizeOpsQuickReply,
    prioritizeOpsQuickReplies,
    useOperationsSupportRealtime,
    useOpsReplySupportThread,
    useOpsSupportQuickReplies,
    useOpsSupportSummary,
    useOpsSupportThreadDetail,
    useOpsSupportThreads,
} from '@/hooks/useOperationsSupport';

const statusListeners = new Set<(connected: boolean) => void>();
const frameListeners = new Set<(frame: OperationsRealtimeFrame) => void>();
const wsSend = vi.fn();
let wsConnectedFlag = false;

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 19}}),
}));

vi.mock('@/lib/realtime-ws', () => ({
    operationsRealtimeClient: {
        isConnected: () => wsConnectedFlag,
        subscribeStatus: (cb: (connected: boolean) => void) => {
            statusListeners.add(cb);
            return () => statusListeners.delete(cb);
        },
        subscribeFrames: (cb: (frame: OperationsRealtimeFrame) => void) => {
            frameListeners.add(cb);
            return () => frameListeners.delete(cb);
        },
        send: (...args: unknown[]) => wsSend(...args),
    },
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

describe('hooks/useOperationsSupport', () => {
    beforeEach(() => {
        statusListeners.clear();
        frameListeners.clear();
        wsSend.mockReset();
        wsConnectedFlag = false;
    });

    afterEach(() => {
        vi.useRealTimers();
        cleanup();
    });

    it('formats topics, sources, relative timestamps, quick replies, and prioritizes matching topic', () => {
        expect(formatOpsSupportTopic('FLIGHT_PERMIT_NFZ')).toBe('Xin phép bay & NFZ');
        expect(formatOpsSupportTopic('CUSTOM')).toBe('CUSTOM');
        expect(formatOpsSupportTopic(null)).toBe('Tư vấn chung');

        expect(formatOpsSupportSource('CUSTOMER_PORTAL')).toBe('Cổng khách hàng');
        expect(formatOpsSupportSource('LIVE_WIDGET')).toBe('Chat trực tuyến');
        expect(formatOpsSupportSource('FORM')).toBe('Biểu mẫu liên hệ');

        expect(formatOpsSupportTime(null)).toBe('—');
        expect(formatOpsSupportTime('not-a-date')).toBe('—');
        expect(formatOpsSupportTime(new Date(Date.now() - 10_000).toISOString())).toBe('Vừa xong');
        expect(formatOpsSupportTime(new Date(Date.now() - 5 * 60_000).toISOString())).toBe('5 phút trước');
        expect(formatOpsSupportTime(new Date(Date.now() - 2 * 3600_000).toISOString())).toBe('2 giờ trước');
        expect(formatOpsSupportTime(new Date(Date.now() - 5 * 86400_000).toISOString())).toMatch(/\d{2}:\d{2}/);

        expect(personalizeOpsQuickReply('Xin chào {name}!', '  Minh ')).toBe('Xin chào Minh!');
        expect(personalizeOpsQuickReply('Chào {NAME}', '')).toBe('Chào Anh/Chị');

        const items = [
            {id: 3, topic: 'SAR_AI_RND', sortOrder: 1},
            {id: 2, topic: 'GENERAL_SUPPORT', sortOrder: 2},
            {id: 1, topic: 'PRICING_PLAN', sortOrder: 5},
        ] as OpsSupportQuickReply[];
        expect(prioritizeOpsQuickReplies(items, 'PRICING_PLAN').map(i => i.id)).toEqual([1, 2, 3]);
    });

    it('handles realtime WS status, typing expiry/throttle, summary/thread updates, and deletion frames', async () => {
        vi.useFakeTimers();
        const fetchMock = vi.fn(async () => json({thread: {id: 5, unreadForAdmin: 0}, messages: []}));
        vi.stubGlobal('fetch', fetchMock);

        const {qc, Wrapper} = createWrapper();
        const {result} = renderHook(() => useOperationsSupportRealtime(true), {wrapper: Wrapper});

        // Status connected triggers acknowledgeDelivered
        act(() => {
            for (const fn of statusListeners) fn(true);
        });
        expect(result.current.wsConnected).toBe(true);

        // Visitor typing sets indicator and expires after 4500ms
        act(() => {
            for (const fn of frameListeners) {
                fn({type: 'SUPPORT_VISITOR_TYPING', threadId: 5, typing: true, senderName: 'Khách A'} as OperationsRealtimeFrame);
            }
        });
        expect(result.current.typingByThread[5]).toBe('Khách A');

        act(() => {
            vi.advanceTimersByTime(4500);
        });
        expect(result.current.typingByThread[5]).toBeUndefined();

        // Typing false clears immediately
        act(() => {
            for (const fn of frameListeners) {
                fn({type: 'SUPPORT_VISITOR_TYPING', threadId: 5, typing: true, senderName: ''} as OperationsRealtimeFrame);
            }
        });
        expect(result.current.typingByThread[5]).toBe('Khách hàng');
        act(() => {
            for (const fn of frameListeners) {
                fn({type: 'SUPPORT_VISITOR_TYPING', threadId: 5, typing: false} as OperationsRealtimeFrame);
            }
        });
        expect(result.current.typingByThread[5]).toBeUndefined();

        // Summary update & thread update & delete frames update cache
        act(() => {
            for (const fn of frameListeners) {
                fn({type: 'SUPPORT_SUMMARY_UPDATED', summary: {openCount: 3, unreadCount: 2}} as OperationsRealtimeFrame);
                fn({
                    type: 'ADMIN_SUPPORT_UPDATED',
                    summary: {openCount: 4, unreadCount: 3},
                    thread: {id: 5, unreadForAdmin: 1, lastSenderRole: 'VISITOR'},
                    messages: [{id: 1, senderRole: 'VISITOR', deliveredAt: null, readAt: null}],
                } as OperationsRealtimeFrame);
                fn({type: 'SUPPORT_THREAD_DELETED', threadId: 5, summary: {openCount: 3, unreadCount: 1}} as OperationsRealtimeFrame);
            }
        });
        expect(qc.getQueryData(['ops-support', 19, 'summary'])).toEqual({openCount: 3, unreadCount: 1});

        // notifyAdminTyping throttles within 1800ms and sends typing=false immediately
        act(() => {
            result.current.notifyAdminTyping(0, true); // ignored
            result.current.notifyAdminTyping(5, true);
            result.current.notifyAdminTyping(5, true); // throttled
            result.current.notifyAdminTyping(5, false);
        });
        expect(wsSend).toHaveBeenCalledTimes(2);
        expect(wsSend).toHaveBeenNthCalledWith(1, {type: 'ADMIN_TYPING', threadId: 5, typing: true});
        expect(wsSend).toHaveBeenNthCalledWith(2, {type: 'ADMIN_TYPING', threadId: 5, typing: false});
    });

    it('loads summary, threads, thread detail, quick replies, and updates cache on reply', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            if (init.method === 'POST' && url.includes('/reply')) return json({thread: {id: 8, status: 'IN_PROGRESS'}, messages: [{id: 2, content: 'OK'}]});
            if (url.includes('/summary')) return json({openCount: 2, unreadCount: 1});
            if (url.includes('/quick-replies')) return json([{id: 1, title: 'Chào'}]);
            if (url.includes('/threads/8')) return json({thread: {id: 8, status: 'OPEN'}, messages: []});
            if (url.includes('/threads')) return json([{id: 8, status: 'OPEN'}]);
            return json({});
        }));

        const {qc, Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            summary: useOpsSupportSummary(),
            threads: useOpsSupportThreads(),
            detail: useOpsSupportThreadDetail(8),
            quickReplies: useOpsSupportQuickReplies(),
            reply: useOpsReplySupportThread(),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.summary.data).toEqual({openCount: 2, unreadCount: 1});
            expect(result.current.threads.data).toHaveLength(1);
            expect(result.current.detail.data?.thread.id).toBe(8);
            expect(result.current.quickReplies.data).toHaveLength(1);
        });

        await act(async () => {
            await result.current.reply.mutateAsync({id: 8, content: 'OK', status: 'IN_PROGRESS'});
        });
        expect(qc.getQueryData(['ops-support', 19, 'thread', 8])).toEqual({
            thread: {id: 8, status: 'IN_PROGRESS'},
            messages: [{id: 2, content: 'OK'}],
        });
    });
});
