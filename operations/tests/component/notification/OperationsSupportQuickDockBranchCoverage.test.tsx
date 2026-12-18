// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {OPEN_OPS_SUPPORT_DOCK_EVENT} from '@/components/shared/UnifiedFloatingLauncher';

const toastError = vi.fn();
vi.mock('next/image', () => ({
    // eslint-disable-next-line @next/next/no-img-element
    default: (props: Record<string, unknown>) => <img alt={String(props.alt ?? '')} />,
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {error: (...a: unknown[]) => toastError(...a)},
}));

const authState = {
    user: {id: 1, fullName: '', username: 'ops_admin'} as {id: number; fullName?: string; username?: string} | null,
    isAuthenticated: true,
    permissionsReady: true,
    can: vi.fn(() => true),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => authState,
}));

const notifyAdminTyping = vi.fn();
const replyMutateAsync = vi.fn();
const enqueueMock = vi.fn();
const retryMock = vi.fn();
let capturedSendFn: ((entry: {scopeKey: string; content: string; requestedThreadStatus?: string}) => Promise<unknown>) | undefined;
let capturedErrorFn: (() => void) | undefined;

const supportState = {
    wsConnected: true,
    typingByThread: {} as Record<number, string>,
    summary: {unreadMessages: 120} as {unreadMessages: number} | undefined,
    threads: [] as Array<Record<string, unknown>>,
    detail: undefined as {thread: Record<string, unknown>; messages: Array<Record<string, unknown>>} | undefined,
    quickReplies: [] as Array<{id: number; title: string; content: string; topic?: string}>,
    outbox: [] as Array<Record<string, unknown>>,
};

vi.mock('@/hooks/useOperationsSupport', () => ({
    OPS_SUPPORT_STATUS_META: {
        OPEN: {label: 'Mới', badgeClass: 'bg-rose-50'},
        IN_PROGRESS: {label: 'Đang xử lý', badgeClass: 'bg-amber-50'},
        RESOLVED: {label: 'Đã xử lý', badgeClass: 'bg-emerald-50'},
    },
    formatOpsSupportSource: (s: string) => s,
    formatOpsSupportTime: (t: string) => t,
    formatOpsSupportTopic: (t: string) => t,
    personalizeOpsQuickReply: (c: string, name: string) => c.replace('{name}', name),
    prioritizeOpsQuickReplies: (list: unknown[]) => list,
    useOperationsSupportRealtime: () => ({
        wsConnected: supportState.wsConnected,
        typingByThread: supportState.typingByThread,
        notifyAdminTyping,
    }),
    useOpsSupportSummary: () => ({data: supportState.summary}),
    useOpsSupportThreads: () => ({data: {content: supportState.threads}}),
    useOpsSupportThreadDetail: () => ({data: supportState.detail}),
    useOpsSupportQuickReplies: () => ({data: supportState.quickReplies}),
    useOpsReplySupportThread: () => ({mutateAsync: replyMutateAsync}),
}));

vi.mock('@/hooks/useSupportOutbox', () => ({
    useSupportOutbox: (sendFn: typeof capturedSendFn, onErr: typeof capturedErrorFn) => {
        capturedSendFn = sendFn;
        capturedErrorFn = onErr;
        return {outbox: supportState.outbox, enqueue: enqueueMock, retry: retryMock};
    },
}));

vi.mock('@/components/support/SupportMessageStatusRow', () => ({
    SupportMessageStatusRow: ({onRetry}: {onRetry?: () => void}) => (
        onRetry ? <button type="button" onClick={onRetry}>retry-msg</button> : null
    ),
}));

import {OperationsSupportQuickDock} from '@/components/support/OperationsSupportQuickDock';

describe('OperationsSupportQuickDock branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Element.prototype.scrollTo = vi.fn();
        authState.isAuthenticated = true;
        authState.permissionsReady = true;
        authState.user = {id: 1, fullName: '', username: 'ops_admin'};
        authState.can = vi.fn(() => true);
        supportState.wsConnected = true;
        supportState.typingByThread = {};
        supportState.summary = {unreadMessages: 120};
        supportState.threads = [
            {id: 1, fullName: 'Resolved User', status: 'RESOLVED', unreadForAdmin: 0, updatedAt: '10:00', topic: 'BILLING', source: 'WEB', lastSenderRole: 'ADMIN', lastMessagePreview: ''},
            {id: 2, fullName: 'Open User', status: 'OPEN', unreadForAdmin: 0, updatedAt: '10:01', topic: 'FLIGHT', source: 'WEB', lastSenderRole: 'VISITOR', lastMessagePreview: 'Need help'},
            {id: 3, fullName: 'Unread User', status: 'IN_PROGRESS', unreadForAdmin: 2, updatedAt: '10:02', topic: 'FLIGHT', source: 'WEB', lastSenderRole: 'VISITOR', lastMessagePreview: 'Urgent'},
        ];
        supportState.detail = {
            thread: {id: 3, fullName: 'Unread User', code: 'SUP-3', status: 'IN_PROGRESS', topic: 'FLIGHT'},
            messages: [
                {id: 10, senderRole: 'VISITOR', senderName: 'Visitor', content: 'Hi', createdAt: '10:00'},
                {id: 11, clientKey: 'ck-1', senderRole: 'ADMIN', senderName: 'Admin', content: 'Hello', createdAt: '10:01', deliveryStatus: 'sending'},
            ],
        };
        supportState.quickReplies = [{id: 1, title: 'Chào', content: 'Chào {name}'}];
        supportState.outbox = [];
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('covers unauthorized null return, 99+ unread badge, offline ws state, thread sorting, typing indicator, retry, quick reply, draft clear/enter, and close button', () => {
        authState.can = vi.fn(() => false);
        const {rerender} = render(<OperationsSupportQuickDock />);
        expect(screen.queryByLabelText('Hỗ trợ khách hàng trực tuyến')).toBeNull();

        authState.can = vi.fn(() => true);
        supportState.wsConnected = false;
        supportState.typingByThread = {3: 'Unread User'};
        rerender(<OperationsSupportQuickDock />);
        expect(screen.getByText('99+')).toBeTruthy();

        // Trigger outbox callbacks directly
        void capturedSendFn?.({scopeKey: '3', content: 'test', requestedThreadStatus: 'IN_PROGRESS'});
        expect(replyMutateAsync).toHaveBeenCalledWith({id: 3, content: 'test', status: 'IN_PROGRESS'});
        capturedErrorFn?.();
        expect(toastError).toHaveBeenCalled();

        // Open dock via launcher
        fireEvent.click(screen.getByLabelText('Hỗ trợ khách hàng trực tuyến'));
        expect(screen.getByText('Đang đồng bộ dự phòng')).toBeTruthy();
        expect(screen.getByText('Đang nhập tin nhắn...')).toBeTruthy();
        expect(screen.getByText(/Bạn: Yêu cầu tư vấn mới/)).toBeTruthy();

        // Enter thread 3
        fireEvent.click(screen.getByText('Unread User'));
        expect(screen.getByText(/Unread User đang nhập/)).toBeTruthy();

        // Retry button on message with clientKey
        fireEvent.click(screen.getByText('retry-msg'));
        expect(retryMock).toHaveBeenCalledWith('ck-1');

        // Type draft, clear draft (triggers notifyAdminTyping false), Shift+Enter ignored, Enter sends, send button sends
        const input = screen.getByPlaceholderText('Nhập phản hồi nhanh...');
        vi.useFakeTimers();
        fireEvent.change(input, {target: {value: 'Typing...'}});
        expect(notifyAdminTyping).toHaveBeenCalledWith(3, true);
        vi.advanceTimersByTime(2600);
        expect(notifyAdminTyping).toHaveBeenCalledWith(3, false);

        fireEvent.change(input, {target: {value: '   '}});
        expect(notifyAdminTyping).toHaveBeenCalledWith(3, false);

        fireEvent.change(input, {target: {value: 'Reply 1'}});
        fireEvent.keyDown(input, {key: 'Enter', shiftKey: true});
        expect(enqueueMock).not.toHaveBeenCalled();
        fireEvent.keyDown(input, {key: 'Enter', shiftKey: false});
        expect(enqueueMock).toHaveBeenCalledWith(expect.objectContaining({
            senderName: 'ops_admin',
            requestedThreadStatus: 'IN_PROGRESS',
        }));

        // Quick reply fill + click Send button
        authState.user = null;
        fireEvent.click(screen.getByText('Chào'));
        fireEvent.click(screen.getByLabelText('Gửi phản hồi nhanh'));
        expect(enqueueMock).toHaveBeenCalledTimes(2);

        // Close button
        fireEvent.click(screen.getByLabelText('Đóng bảng hỗ trợ'));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('covers hideLauncher, OPEN_OPS_SUPPORT_DOCK_EVENT, zero unread launcher pulse, and empty thread list', () => {
        supportState.summary = undefined;
        supportState.threads = [];
        render(<OperationsSupportQuickDock hideLauncher />);
        act(() => {
            window.dispatchEvent(new Event(OPEN_OPS_SUPPORT_DOCK_EVENT));
        });
        expect(screen.getByText('Chưa có tin nhắn hỗ trợ mới')).toBeTruthy();
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();
    });
});
