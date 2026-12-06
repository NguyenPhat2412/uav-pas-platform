// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminSupportQuickDock} from '@/components/support/AdminSupportQuickDock';
import {OtpSupportMonitorSection} from '@/components/infrastructure/data/OtpSupportMonitorSection';
import {OPEN_ADMIN_SUPPORT_DOCK_EVENT} from '@/components/shared/UnifiedFloatingLauncher';
import type {AdminOtpToken} from '@/types/infrastructure.types';

const state = vi.hoisted(() => ({
    auth: {
        user: {id: 1, username: 'admin1', fullName: ''} as {id?: number; username?: string; fullName?: string} | null,
        isAuthenticated: true,
        permissionsReady: true,
        can: (_c: string) => true,
    },
    wsConnected: true,
    typingByThread: {} as Record<number, string>,
    notifyAdminTyping: vi.fn(),
    unreadMessages: 120,
    threads: [] as Array<{id: number; code: string; fullName: string; status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; topic: string; source: string; unreadForAdmin: number; updatedAt: string; lastSenderRole?: string; lastMessagePreview?: string}>,
    detailData: undefined as {thread: {id: number; code: string; fullName: string; status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; topic: string}; messages: Array<{id: number; senderRole: 'ADMIN' | 'VISITOR'; senderName: string; content: string; createdAt: string}>} | undefined,
    quickReplies: [{id: 1, title: 'Greeting', content: 'Hello {{name}}', topic: 'GENERAL'}],
    replyMutateAsync: vi.fn(async () => ({})),
    otpTokensQuery: {
        isPending: false,
        isFetching: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as {content: AdminOtpToken[]; totalPages: number; totalElements: number} | undefined,
    },
    sendResetOpts: null as {onSuccess?: (r: {message: string}) => void; onError?: (e: unknown) => void} | null,
    sendResetMutate: vi.fn(),
    clearRateOpts: null as {onSuccess?: (r: {message: string}) => void; onError?: (e: unknown) => void} | null,
    clearRateMutate: vi.fn(),
    invalidateOpts: null as {onSuccess?: (r: unknown, id: number) => void; onError?: (e: unknown) => void} | null,
    invalidateMutate: vi.fn(),
}));

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn(), info: vi.fn()}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('next/image', () => ({
    default: (props: {alt: string; src: string}) => <img alt={props.alt} src={props.src}/>,
}));

vi.mock('@/providers/AuthContext', () => ({useAuth: () => state.auth}));
vi.mock('@/providers/ToastContext', () => ({toast: toastMock}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatDate: (v: string) => `dt:${v}`,
    }),
}));

vi.mock('@/hooks/useAdminSupport', () => ({
    personalizeQuickReply: (c: string, name: string) => c.replace('{{name}}', name),
    useAdminSupportRealtime: () => ({
        wsConnected: state.wsConnected,
        typingByThread: state.typingByThread,
        notifyAdminTyping: state.notifyAdminTyping,
    }),
    useSupportSummary: () => ({data: {unreadMessages: state.unreadMessages}}),
    useSupportThreads: () => ({data: {content: state.threads}}),
    useSupportThreadDetail: () => ({data: state.detailData}),
    useSupportQuickReplies: () => ({data: state.quickReplies}),
    useReplySupportThread: () => ({mutateAsync: state.replyMutateAsync}),
}));

vi.mock('@/hooks/useInfrastructure', () => ({
    useAdminOtpTokens: () => state.otpTokensQuery,
    useSendResetOtpSupport: (opts?: {onSuccess?: (r: {message: string}) => void; onError?: (e: unknown) => void}) => {
        state.sendResetOpts = opts ?? null;
        return {mutate: state.sendResetMutate, isPending: false};
    },
    useClearOtpRateLimitSupport: (opts?: {onSuccess?: (r: {message: string}) => void; onError?: (e: unknown) => void}) => {
        state.clearRateOpts = opts ?? null;
        return {mutate: state.clearRateMutate, isPending: false};
    },
    useInvalidateOtpToken: (opts?: {onSuccess?: (r: unknown, id: number) => void; onError?: (e: unknown) => void}) => {
        state.invalidateOpts = opts ?? null;
        return {mutate: state.invalidateMutate, isPending: false, variables: undefined};
    },
}));

describe('AdminSupportQuickDock branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Element.prototype.scrollTo = vi.fn();
        state.auth = {user: {id: 1, username: 'admin1', fullName: ''}, isAuthenticated: true, permissionsReady: true, can: () => true};
        state.wsConnected = true;
        state.typingByThread = {};
        state.unreadMessages = 120;
        state.threads = [];
        state.detailData = undefined;
        state.replyMutateAsync = vi.fn(async () => ({}));
    });
    afterEach(cleanup);

    it('covers disallowed null return, 99+ badge, empty list, thread sorting, typing indicators, quick reply fill & instant send, Enter key, failure retry, and Escape close', async () => {
        // 1. Disallowed -> null
        state.auth = {user: null, isAuthenticated: false, permissionsReady: true, can: () => false};
        const {rerender} = render(<AdminSupportQuickDock/>);
        expect(document.body.textContent).toBe('');

        // 2. Allowed with 120 unread (99+ badge) -> open dock -> empty thread list
        state.auth = {user: {id: 1, username: 'admin1', fullName: ''}, isAuthenticated: true, permissionsReady: true, can: () => true};
        rerender(<AdminSupportQuickDock/>);
        expect(screen.getByText('99+')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /Hỗ trợ trực tuyến/}));
        expect(screen.getByText('Chưa có tin nhắn hỗ trợ mới')).toBeTruthy();

        // 3. Populate multiple threads (RESOLVED vs OPEN, unread vs read, typing, ADMIN vs VISITOR lastSenderRole)
        state.wsConnected = false;
        state.unreadMessages = 0;
        state.typingByThread = {2: 'Khách 2'};
        state.threads = [
            {id: 1, code: 'SUP-1', fullName: 'Client A', status: 'RESOLVED', topic: 'BILLING', source: 'PORTAL', unreadForAdmin: 0, updatedAt: '2026-01-01T00:00:00Z', lastSenderRole: 'ADMIN', lastMessagePreview: 'Done'},
            {id: 2, code: 'SUP-2', fullName: 'Client B', status: 'OPEN', topic: 'GENERAL', source: 'WEB', unreadForAdmin: 3, updatedAt: '2026-01-02T00:00:00Z', lastSenderRole: 'VISITOR', lastMessagePreview: ''},
            {id: 3, code: 'SUP-3', fullName: 'Client C', status: 'IN_PROGRESS', topic: 'GENERAL', source: 'WEB', unreadForAdmin: 0, updatedAt: '2026-01-03T00:00:00Z', lastSenderRole: 'VISITOR', lastMessagePreview: 'Hi'},
        ];
        state.detailData = {
            thread: {id: 2, code: 'SUP-2', fullName: 'Client B', status: 'OPEN', topic: 'GENERAL'},
            messages: [
                {id: 10, senderRole: 'VISITOR', senderName: 'Client B', content: 'Need help', createdAt: '2026-01-02T00:00:00Z'},
                {id: 11, senderRole: 'ADMIN', senderName: 'Admin', content: 'On it', createdAt: '2026-01-02T00:01:00Z'},
            ],
        };
        rerender(<AdminSupportQuickDock/>);

        // Open thread 2
        fireEvent.click(screen.getByText('Client B'));
        expect(screen.getByText(/Khách 2 đang nhập/)).toBeTruthy();

        // Type draft (non-empty then empty -> triggers notifyAdminTyping true and false)
        const composer = screen.getByPlaceholderText('Nhập phản hồi nhanh...');
        fireEvent.change(composer, {target: {value: 'Hi there'}});
        expect(state.notifyAdminTyping).toHaveBeenCalledWith(2, true);
        fireEvent.change(composer, {target: {value: ''}});
        expect(state.notifyAdminTyping).toHaveBeenCalledWith(2, false);

        // Quick reply fill button + instant send (⚡) button
        fireEvent.click(screen.getByText('Greeting'));
        expect((composer as HTMLInputElement).value).toBe('Hello Client B');
        fireEvent.click(screen.getByText('⚡'));
        await waitFor(() => expect(state.replyMutateAsync).toHaveBeenCalledTimes(1));

        // Send via Enter key (with rejection to trigger outbox onError toast + retry button)
        state.replyMutateAsync.mockRejectedValueOnce(new Error('net fail'));
        fireEvent.change(composer, {target: {value: 'Second reply'}});
        fireEvent.keyDown(composer, {key: 'Enter', shiftKey: false});
        await waitFor(() => expect(toastMock.error).toHaveBeenCalled());

        // Click back to list, then close via Escape, then toggle via window event with hideLauncher
        fireEvent.click(screen.getByRole('button', {name: /Danh sách/}));
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();

        rerender(<AdminSupportQuickDock hideLauncher/>);
        act(() => window.dispatchEvent(new Event(OPEN_ADMIN_SUPPORT_DOCK_EVENT)));
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Đóng bảng trả lời nhanh'}));
    });
});

describe('OtpSupportMonitorSection branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.otpTokensQuery = {isPending: false, isFetching: false, isError: false, error: null, refetch: vi.fn(), data: undefined};
    });
    afterEach(cleanup);

    it('covers sendReset, clearRateLimit, invalidateToken callbacks (Error & non-Error), filters, pagination, and all status/purpose variants', () => {
        const tokens: AdminOtpToken[] = [
            {id: 1, email: 'a@uav.vn', username: 'usera', purpose: 'PASSWORD_RESET', status: 'ACTIVE', attempts: 1, maxAttempts: 5, createdAt: '2026-01-01T00:00:00Z', expiresAt: '2026-01-01T00:10:00Z', consumedAt: null},
            {id: 2, email: 'b@uav.vn', username: null, purpose: 'LOGIN_2FA', status: 'LOCKED', attempts: 5, maxAttempts: 5, createdAt: '2026-01-01T00:00:00Z', expiresAt: '2026-01-01T00:10:00Z', consumedAt: null},
            {id: 3, email: 'c@uav.vn', username: 'userc', purpose: 'CUSTOM_PURPOSE', status: 'CONSUMED', attempts: 1, maxAttempts: 5, createdAt: null, expiresAt: null, consumedAt: '2026-01-01T00:05:00Z'},
            {id: 4, email: 'd@uav.vn', username: 'userd', purpose: 'REGISTER_VERIFY', status: 'UNKNOWN_STATUS', attempts: 0, maxAttempts: 5, createdAt: '2026-01-01T00:00:00Z', expiresAt: null, consumedAt: null},
        ] as unknown as AdminOtpToken[];

        state.otpTokensQuery.data = {content: tokens, totalPages: 2, totalElements: 25};
        const {rerender} = render(<OtpSupportMonitorSection/>);

        // Enter valid email, click sendReset and clearRateLimit
        fireEvent.change(document.getElementById('otp-support-email')!, {target: {value: 'pilot@uav.vn'}});
        fireEvent.click(screen.getByRole('button', {name: /sendResetButton/}));
        expect(state.sendResetMutate).toHaveBeenCalledWith('pilot@uav.vn');
        fireEvent.click(screen.getByRole('button', {name: /clearRateLimitButton/}));
        expect(state.clearRateMutate).toHaveBeenCalledWith('pilot@uav.vn');

        // Exercise mutation callbacks (success, Error, non-Error)
        act(() => {
            state.sendResetOpts?.onSuccess?.({message: 'Reset OTP sent'});
            state.sendResetOpts?.onError?.(new Error('smtp fail'));
            state.sendResetOpts?.onError?.('raw');
            state.clearRateOpts?.onSuccess?.({message: 'Rate limit cleared'});
            state.clearRateOpts?.onError?.(new Error('redis fail'));
            state.clearRateOpts?.onError?.('raw');
            state.invalidateOpts?.onSuccess?.({}, 1);
            state.invalidateOpts?.onSuccess?.({}, 999);
            state.invalidateOpts?.onError?.(new Error('inv fail'));
            state.invalidateOpts?.onError?.('raw');
        });
        expect(screen.getByRole('status').textContent).toContain('Rate limit cleared');

        // Click invalidate button on ACTIVE token + refresh + filters
        fireEvent.click(screen.getByRole('button', {name: /invalidateButton/}));
        expect(state.invalidateMutate).toHaveBeenCalledWith(1);
        fireEvent.click(screen.getByRole('button', {name: /adminInfra\.common\.refresh/}));
        expect(state.otpTokensQuery.refetch).toHaveBeenCalled();

        const selects = screen.getAllByRole('combobox');
        fireEvent.change(selects[0], {target: {value: 'LOGIN_2FA'}});
        fireEvent.change(selects[1], {target: {value: 'LOCKED'}});
        fireEvent.change(document.getElementById('otp-token-search')!, {target: {value: 'a@uav.vn'}});

        // Empty tokens table
        state.otpTokensQuery.data = {content: [], totalPages: 0, totalElements: 0};
        rerender(<OtpSupportMonitorSection/>);
        expect(screen.getByText('adminInfra.email.otpSupport.emptyTokens')).toBeTruthy();
    });
});
