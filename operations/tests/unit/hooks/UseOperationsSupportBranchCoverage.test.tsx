// @vitest-environment jsdom
import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {OpsSupportQuickReply, OpsSupportRealtimeFrame} from '@/lib/realtime-ws';

const authState = {user: {id: 7} as {id: number} | null};
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => authState,
}));

let statusCb: ((c: boolean) => void) | null = null;
let frameCb: ((f: OpsSupportRealtimeFrame) => void) | null = null;
const wsState = {connected: false};
const wsSend = vi.fn();

vi.mock('@/lib/realtime-ws', () => ({
    operationsRealtimeClient: {
        isConnected: () => wsState.connected,
        subscribeStatus: (cb: (c: boolean) => void) => {
            statusCb = cb;
            return () => { statusCb = null; };
        },
        subscribeFrames: (cb: (f: OpsSupportRealtimeFrame) => void) => {
            frameCb = cb;
            return () => { frameCb = null; };
        },
        send: (...a: unknown[]) => wsSend(...a),
    },
}));

const svcMock = {
    acknowledgeDelivered: vi.fn().mockResolvedValue(undefined),
    markRead: vi.fn().mockResolvedValue({thread: {id: 1, unreadForAdmin: 0}, messages: []}),
    summary: vi.fn().mockResolvedValue({unreadMessages: 2}),
    threads: vi.fn().mockResolvedValue({content: []}),
    thread: vi.fn().mockResolvedValue({thread: {id: 1, unreadForAdmin: 0}, messages: []}),
    quickReplies: vi.fn().mockResolvedValue([]),
    reply: vi.fn().mockResolvedValue({thread: {id: 1}, messages: []}),
};

vi.mock('@/api/operations-support.api', () => ({
    operationsSupportService: {
        acknowledgeDelivered: (...a: unknown[]) => svcMock.acknowledgeDelivered(...a),
        markRead: (...a: unknown[]) => svcMock.markRead(...a),
        summary: (...a: unknown[]) => svcMock.summary(...a),
        threads: (...a: unknown[]) => svcMock.threads(...a),
        thread: (...a: unknown[]) => svcMock.thread(...a),
        quickReplies: (...a: unknown[]) => svcMock.quickReplies(...a),
        reply: (...a: unknown[]) => svcMock.reply(...a),
    },
}));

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

describe('hooks/useOperationsSupport branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        statusCb = null;
        frameCb = null;
        wsState.connected = false;
        authState.user = {id: 7};
        svcMock.acknowledgeDelivered.mockResolvedValue(undefined);
        svcMock.markRead.mockResolvedValue({thread: {id: 1, unreadForAdmin: 0}, messages: []});
    });

    afterEach(() => vi.useRealTimers());

    it('covers pure helpers (formatOpsSupportTopic/Source/Time, personalizeOpsQuickReply, prioritizeOpsQuickReplies)', () => {
        expect(formatOpsSupportTopic(null)).toBe('Tư vấn chung');
        expect(formatOpsSupportTopic('CUSTOM_TOPIC')).toBe('CUSTOM_TOPIC');
        expect(formatOpsSupportTopic('FLIGHT_PERMIT_NFZ')).toContain('NFZ');

        expect(formatOpsSupportSource('CUSTOMER_PORTAL')).toBe('Cổng khách hàng');
        expect(formatOpsSupportSource('LIVE_WIDGET')).toBe('Chat trực tuyến');
        expect(formatOpsSupportSource('OTHER')).toBe('Biểu mẫu liên hệ');

        expect(formatOpsSupportTime(null)).toBe('—');
        expect(formatOpsSupportTime('not-a-date')).toBe('—');
        expect(formatOpsSupportTime(new Date(Date.now() - 10_000).toISOString())).toBe('Vừa xong');
        expect(formatOpsSupportTime(new Date(Date.now() - 600_000).toISOString())).toContain('phút trước');
        expect(formatOpsSupportTime(new Date(Date.now() - 7_200_000).toISOString())).toContain('giờ trước');
        expect(formatOpsSupportTime(new Date(Date.now() - 172_800_000).toISOString())).toBeTruthy();

        expect(personalizeOpsQuickReply('Xin chào {name}', '')).toBe('Xin chào Anh/Chị');
        expect(personalizeOpsQuickReply('Xin chào {name}', 'An')).toBe('Xin chào An');

        const replies: OpsSupportQuickReply[] = [
            {id: 3, title: 'B', content: 'c', topic: 'OTHER', sortOrder: undefined as unknown as number},
            {id: 2, title: 'A', content: 'c', topic: 'GENERAL_SUPPORT', sortOrder: undefined as unknown as number},
            {id: 1, title: 'C', content: 'c', topic: 'PRICING_PLAN', sortOrder: 5},
            {id: 4, title: 'D', content: 'c', topic: 'PRICING_PLAN', sortOrder: 5},
        ];
        const sorted = prioritizeOpsQuickReplies(replies, 'PRICING_PLAN');
        expect(sorted.map(r => r.id)).toEqual([1, 4, 2, 3]);
    });

    it('covers realtime frames (mounted markRead, unmounted ack, typing timers, delete, summary), status reconnect, and disabled/anon query keys', async () => {
        const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const wrapper = ({children}: {children: React.ReactNode}) => (
            <QueryClientProvider client={qc}>{children}</QueryClientProvider>
        );

        // 1. Mount realtime + thread detail observer for thread 1 so isMounted === true
        const {result, unmount} = renderHook(
            () => ({
                rt: useOperationsSupportRealtime(true),
                detail: useOpsSupportThreadDetail(1),
                summary: useOpsSupportSummary(true),
                threads: useOpsSupportThreads(true),
                qrs: useOpsSupportQuickReplies(true),
                reply: useOpsReplySupportThread(),
            }),
            {wrapper},
        );

        await waitFor(() => expect(result.current.detail.data).toBeTruthy());

        // Trigger status reconnect (connected=true and connected=false)
        wsState.connected = true;
        act(() => {
            statusCb?.(true);
            statusCb?.(false);
        });
        expect(svcMock.acknowledgeDelivered).toHaveBeenCalled();

        // Trigger ADMIN_SUPPORT_UPDATED on mounted thread 1 (unreadForAdmin > 0 -> markRead + cache update)
        act(() => {
            frameCb?.({
                type: 'ADMIN_SUPPORT_UPDATED',
                summary: {unreadMessages: 3} as never,
                thread: {id: 1, unreadForAdmin: 1, lastSenderRole: 'VISITOR'} as never,
                messages: [{id: 10, senderRole: 'VISITOR', readAt: null, deliveredAt: null}] as never,
            });
        });
        await waitFor(() => expect(svcMock.markRead).toHaveBeenCalledWith(1));

        // Trigger ADMIN_SUPPORT_UPDATED on unmounted thread 2 with cached data & undelivered visitor -> acknowledgeDelivered
        qc.setQueryData(['ops-support', 7, 'thread', 2], {thread: {id: 2}, messages: []});
        act(() => {
            frameCb?.({
                type: 'ADMIN_SUPPORT_UPDATED',
                thread: {id: 2, unreadForAdmin: 0, lastSenderRole: 'ADMIN'} as never,
                messages: [{id: 20, senderRole: 'VISITOR', readAt: '2026-01-01', deliveredAt: null}] as never,
            });
        });

        // Trigger SUPPORT_VISITOR_TYPING twice (replaces prevTimer), then stop typing, then SUPPORT_THREAD_DELETED (with & without summary), SUPPORT_SUMMARY_UPDATED
        vi.useFakeTimers();
        act(() => {
            frameCb?.({type: 'SUPPORT_VISITOR_TYPING', threadId: 5, typing: true, senderName: '  '});
            frameCb?.({type: 'SUPPORT_VISITOR_TYPING', threadId: 5, typing: true, senderName: 'Minh'});
        });
        expect(result.current.rt.typingByThread[5]).toBe('Minh');
        act(() => {
            vi.advanceTimersByTime(5000);
        });
        expect(result.current.rt.typingByThread[5]).toBeUndefined();

        act(() => {
            frameCb?.({type: 'SUPPORT_VISITOR_TYPING', threadId: 6, typing: true, senderName: 'Lan'});
            frameCb?.({type: 'SUPPORT_VISITOR_TYPING', threadId: 6, typing: false});
            frameCb?.({type: 'SUPPORT_SUMMARY_UPDATED', summary: {unreadMessages: 0} as never});
            frameCb?.({type: 'SUPPORT_THREAD_DELETED', threadId: 2, summary: {unreadMessages: 0} as never});
            frameCb?.({type: 'SUPPORT_THREAD_DELETED', threadId: 99});
        });

        // notifyAdminTyping guards (invalid id, throttle within 1800ms, stop typing)
        act(() => {
            result.current.rt.notifyAdminTyping(0, true);
            result.current.rt.notifyAdminTyping(1, true);
            result.current.rt.notifyAdminTyping(1, true);
            result.current.rt.notifyAdminTyping(1, false);
        });
        expect(wsSend).toHaveBeenCalledTimes(2);

        unmount();

        // 2. Anon user covers `userId ?? 'anon'` & `if (!active) return`
        vi.useRealTimers();
        authState.user = null;
        const {unmount: unmount2} = renderHook(
            () => ({
                rt: useOperationsSupportRealtime(false),
                summary: useOpsSupportSummary(false),
                threads: useOpsSupportThreads(false),
                detail: useOpsSupportThreadDetail(null),
                qrs: useOpsSupportQuickReplies(false),
            }),
            {wrapper},
        );
        unmount2();
    });
});
