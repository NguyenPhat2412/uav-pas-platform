// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import {
    getSupportErrorMessage,
    OPEN_SUPPORT_WIDGET_EVENT,
    openPublicSupportWidget,
    readStoredSupportToken,
    saveStoredSupportToken,
    SUPPORT_SESSION_EVENT,
    useCreatePublicSupportThread,
    usePublicDiscovery,
    usePublicSiteInfo,
    usePublicSupportSession,
    useSendPublicSupportMessage,
    useSupportVisitorPrefill,
} from '@/hooks/usePublicSupport';
import type {RealtimeServerFrame} from '@/lib/realtime-ws';

let emitFrame: ((frame: RealtimeServerFrame) => void) | null = null;
const sendTypingMock = vi.fn();

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 7, username: 'alice', email: 'alice@uav.vn', fullName: 'Alice'}}),
}));
vi.mock('@/lib/realtime-ws', () => ({
    acquireRealtimeConnection: vi.fn(() => vi.fn()),
    getRealtimeStatus: vi.fn(() => 'connected'),
    subscribeRealtimeStatus: vi.fn(() => vi.fn()),
    sendVisitorTyping: (...args: unknown[]) => sendTypingMock(...args),
    subscribeRealtimeEvents: vi.fn((cb: (frame: RealtimeServerFrame) => void) => {
        emitFrame = cb;
        return () => {
            emitFrame = null;
        };
    }),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('usePublicSupport hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        localStorage.clear();
        sendTypingMock.mockClear();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-ps';
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('manages support tokens, events, error messages, site info, discovery, prefill, realtime typing, and mutations', async () => {
        const events: unknown[] = [];
        const onSession = (e: Event) => events.push((e as CustomEvent).detail);
        const onOpen = (e: Event) => events.push((e as CustomEvent).detail);
        window.addEventListener(SUPPORT_SESSION_EVENT, onSession);
        window.addEventListener(OPEN_SUPPORT_WIDGET_EVENT, onOpen);
        saveStoredSupportToken(' tok-1 ', {open: true});
        expect(readStoredSupportToken()).toBe('tok-1');
        openPublicSupportWidget({topic: 'PRICING_PLAN'});
        saveStoredSupportToken(null);
        expect(readStoredSupportToken()).toBeNull();
        window.removeEventListener(SUPPORT_SESSION_EVENT, onSession);
        window.removeEventListener(OPEN_SUPPORT_WIDGET_EVENT, onOpen);
        expect(events).toHaveLength(3);

        expect(getSupportErrorMessage(new ApiError(400, 'Bad Request', 'bad', undefined, undefined, {message: 'Thiếu nội dung'}))).toBe('Thiếu nội dung');
        expect(getSupportErrorMessage(new ApiError(0, 'Network', 'offline'))).toContain('máy chủ hỗ trợ');
        expect(getSupportErrorMessage(new ApiError(429, 'Too Many Requests', 'Rate limit'))).toBe('Rate limit');
        expect(getSupportErrorMessage(new Error('x'))).toContain('Không thể gửi');

        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/site-info')) return json({dispatchHotline: '19001008', email: 'ops@uav.vn', settings: {}});
            if (path.endsWith('/discovery')) return json({topics: []});
            if (path.endsWith('/profile')) return json({fullName: 'Alice Ng', phoneNumber: '0901234567'});
            if (path.endsWith('/profile/billing')) return json({organizationName: 'UAV Corp'});
            if (path.includes('/support/threads/missing')) return json({message: 'Not found'}, 404);
            return json({
                threadId: 50,
                visitorToken: 'tok-1',
                unreadForVisitor: 0,
                messages: [{id: 1, senderRole: 'ADMIN', content: 'Hi', readAt: null, deliveredAt: null}],
            });
        }));

        const site = renderHook(() => usePublicSiteInfo(), {wrapper});
        const disc = renderHook(() => usePublicDiscovery(), {wrapper});
        const prefill = renderHook(() => useSupportVisitorPrefill(true, true), {wrapper});
        const session = renderHook(() => usePublicSupportSession('tok-1', true, true), {wrapper});

        await waitFor(() =>
            expect(site.result.current.dispatchHotline).toBe('19001008') &&
            expect(disc.result.current.isSuccess).toBe(true) &&
            expect(prefill.result.current.organization).toBe('UAV Corp') &&
            expect(session.result.current.isSuccess).toBe(true),
        );

        act(() => {
            session.result.current.notifyVisitorTyping(true);
            session.result.current.notifyVisitorTyping(false);
        });
        expect(sendTypingMock).toHaveBeenCalledWith('tok-1', true);
        expect(sendTypingMock).toHaveBeenCalledWith('tok-1', false);

        act(() => {
            emitFrame?.({type: 'SUPPORT_ADMIN_TYPING', threadId: 50, typing: true, senderName: 'Ops'} as RealtimeServerFrame);
        });
        expect(session.result.current.adminTyping).toEqual({isTyping: true, senderName: 'Ops'});

        act(() => {
            emitFrame?.({
                type: 'SUPPORT_THREAD_UPDATED',
                session: {
                    threadId: 50,
                    visitorToken: 'tok-1',
                    unreadForVisitor: 1,
                    messages: [{id: 2, senderRole: 'ADMIN', content: 'Reply', readAt: null, deliveredAt: null}],
                },
            } as unknown as RealtimeServerFrame);
        });
        expect(session.result.current.adminTyping.isTyping).toBe(false);

        act(() => {
            emitFrame?.({type: 'SUPPORT_THREAD_DELETED', threadId: 50} as RealtimeServerFrame);
        });
        expect(qc.getQueryData(['public-support-thread', 'tok-1'])).toBeNull();

        const create = renderHook(() => useCreatePublicSupportThread(), {wrapper});
        const send = renderHook(() => useSendPublicSupportMessage(), {wrapper});
        await act(async () => {
            await create.result.current.mutateAsync({fullName: 'An', contactInfo: '0901', topic: 'GENERAL', message: 'Hi'} as never);
            await send.result.current.mutateAsync({visitorToken: 'tok-1', content: 'Hello'});
        });
        await waitFor(() => expect(send.result.current.isSuccess).toBe(true));

        const missing = renderHook(() => usePublicSupportSession('missing', false, false), {wrapper});
        await waitFor(() => expect(missing.result.current.isSuccess).toBe(true));
        expect(missing.result.current.data).toBeNull();
    });
});
