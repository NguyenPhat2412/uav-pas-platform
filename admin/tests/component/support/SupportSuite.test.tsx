// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

const mockNotifyAdminTyping = vi.fn();

vi.mock('next/image', () => ({
    default: ({fill: _fill, unoptimized: _unoptimized, ...props}: React.ImgHTMLAttributes<HTMLImageElement> & {fill?: boolean; unoptimized?: boolean}) => {
        void _fill;
        void _unoptimized;
        // eslint-disable-next-line @next/next/no-img-element
        return <img {...props} alt={props.alt ?? ''} />;
    },
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode} & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/hooks/useAdminSupport', async () => {
    const actual = await vi.importActual<typeof import('@/hooks/useAdminSupport')>('@/hooks/useAdminSupport');
    return {
        ...actual,
        useAdminSupportRealtime: () => ({
            wsConnected: true,
            typingByThread: {101: 'Nguyen Van A'},
            notifyAdminTyping: mockNotifyAdminTyping,
        }),
    };
});

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string) => key,
        formatDate: (v: string) => v || '—',
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, username: 'admin', fullName: 'Admin Support', email: 'admin@uav.vn', role: 'ADMIN'},
        isAuthenticated: true,
        permissionsReady: true,
        can: () => true,
        hasRole: () => true,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {success: vi.fn(), error: vi.fn(), info: vi.fn()},
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(async () => true),
}));

import {AdminSupportQuickDock} from '@/components/support/AdminSupportQuickDock';
import {SupportInboxWorkspace} from '@/components/support/SupportInboxWorkspace';
import {SupportMessageStatusRow} from '@/components/support/SupportMessageStatusRow';
import {OPEN_ADMIN_SUPPORT_DOCK_EVENT} from '@/components/shared/UnifiedFloatingLauncher';
import {toast} from '@/providers/ToastContext';

function jsonResp(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {'Content-Type': 'application/json'},
    });
}

function renderWithQuery(ui: React.ReactElement) {
    const qc = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: 0}, mutations: {retry: false}},
    });
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const SAMPLE_SUMMARY = {
    totalThreads: 14,
    openThreads: 3,
    inProgressThreads: 4,
    resolvedThreads: 7,
    unreadThreads: 2,
    unreadMessages: 5,
};

const SAMPLE_THREADS = [
    {
        id: 101,
        code: 'SUP-101',
        fullName: 'Nguyen Van A',
        organization: 'VietGrid Corp',
        contactInfo: 'a@vietgrid.vn',
        topic: 'GENERAL_SUPPORT',
        source: 'CUSTOMER_PORTAL',
        status: 'OPEN',
        unreadForAdmin: 2,
        lastSenderRole: 'VISITOR',
        lastMessagePreview: 'Cần báo giá khảo sát đường dây',
        updatedAt: '2026-06-15T10:00:00Z',
        createdAt: '2026-06-15T09:00:00Z',
    },
    {
        id: 102,
        code: 'SUP-102',
        fullName: 'Tran Thi B',
        organization: null,
        contactInfo: '0912345678',
        topic: 'GENERAL_SUPPORT',
        source: 'LANDING_CHAT',
        status: 'RESOLVED',
        unreadForAdmin: 0,
        lastSenderRole: 'ADMIN',
        lastMessagePreview: 'Đã gửi tài liệu hướng dẫn',
        updatedAt: '2026-06-14T10:00:00Z',
        createdAt: '2026-06-14T09:00:00Z',
    },
];

const SAMPLE_MESSAGES = [
    {
        id: 1,
        senderRole: 'VISITOR',
        senderName: 'Nguyen Van A',
        content: 'Xin chào, tôi cần tư vấn khảo sát UAV',
        createdAt: '2026-06-15T09:00:00Z',
        deliveredAt: '2026-06-15T09:00:01Z',
        readAt: '2026-06-15T09:01:00Z',
    },
    {
        id: 2,
        senderRole: 'ADMIN',
        senderName: 'Admin Support',
        content: 'Chào anh, đội kỹ thuật sẵn sàng hỗ trợ.',
        createdAt: '2026-06-15T09:02:00Z',
        deliveredAt: '2026-06-15T09:02:01Z',
        readAt: '2026-06-15T09:03:00Z',
    },
];

const SAMPLE_QUICK_REPLIES = [
    {
        id: 11,
        title: 'Chào khảo sát',
        topic: 'GENERAL_SUPPORT',
        content: 'Xin chào {name}, chúng tôi đã nhận yêu cầu.',
        sortOrder: 1,
    },
];

function mockSupportFetch(overrides?: {replyFail?: boolean}) {
    return vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
        const url = String(input);
        const method = (init?.method ?? 'GET').toUpperCase();
        if (url.includes('/summary')) return jsonResp(SAMPLE_SUMMARY);
        if (url.includes('/quick-replies') && method === 'POST') {
            return jsonResp({id: 12, title: 'New QR', topic: 'GENERAL_SUPPORT', content: 'Hi {name}', sortOrder: 2}, 201);
        }
        if (url.includes('/quick-replies/') && method === 'DELETE') return new Response(null, {status: 204});
        if (url.includes('/quick-replies')) return jsonResp(SAMPLE_QUICK_REPLIES);
        if (url.includes('/reply') && method === 'POST') {
            if (overrides?.replyFail) return jsonResp({message: 'send error'}, 500);
            return jsonResp({
                thread: {...SAMPLE_THREADS[0], status: 'IN_PROGRESS'},
                messages: [...SAMPLE_MESSAGES, {id: 3, senderRole: 'ADMIN', senderName: 'Admin Support', content: 'Sent', createdAt: '2026-06-15T10:05:00Z'}],
            });
        }
        if (url.includes('/status') && method === 'PATCH') {
            return jsonResp({...SAMPLE_THREADS[0], status: 'RESOLVED'});
        }
        if (url.includes('/read') && method === 'POST') {
            return jsonResp({thread: {...SAMPLE_THREADS[0], unreadForAdmin: 0}, messages: SAMPLE_MESSAGES});
        }
        if (url.match(/\/threads\/\d+$/) && method === 'DELETE') {
            return new Response(null, {status: 204});
        }
        if (url.match(/\/threads\/102$/)) {
            return jsonResp({thread: SAMPLE_THREADS[1], messages: []});
        }
        if (url.match(/\/threads\/\d+$/)) {
            return jsonResp({thread: SAMPLE_THREADS[0], messages: SAMPLE_MESSAGES});
        }
        if (url.includes('/threads')) {
            return jsonResp({
                content: SAMPLE_THREADS,
                totalElements: 25,
                totalPages: 2,
                number: 0,
                size: 20,
            });
        }
        return jsonResp({});
    });
}

beforeEach(() => {
    mockNotifyAdminTyping.mockReset();
    document.cookie = 'XSRF-TOKEN=test-xsrf';
    Element.prototype.scrollTo = vi.fn();
    if (!HTMLDialogElement.prototype.showModal) {
        HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
            this.open = true;
        };
    }
    if (!HTMLDialogElement.prototype.close) {
        HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
            this.open = false;
        };
    }
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('SupportMessageStatusRow', () => {
    it('renders sending, failed (retry), sent, delivered (expandable) and seen (expandable) states', () => {
        const onRetry = vi.fn();
        const {container} = render(
            <div>
                <SupportMessageStatusRow receipt={null} />
                <SupportMessageStatusRow receipt={{status: 'sending', label: 'Đang gửi'}} />
                <SupportMessageStatusRow receipt={{status: 'failed', label: 'Thử lại'}} onRetry={onRetry} />
                <SupportMessageStatusRow receipt={{status: 'sent', label: 'Đã gửi'}} />
                <SupportMessageStatusRow receipt={{status: 'delivered', label: 'Đã nhận', detail: 'Nhận lúc 10:00'}} />
                <SupportMessageStatusRow receipt={{status: 'seen', label: 'Đã xem', detail: 'Xem lúc 10:01', viewerInitials: 'NA'}} />
            </div>,
        );
        expect(container.textContent).toContain('Đang gửi');
        expect(container.textContent).toContain('Đã gửi');

        fireEvent.click(screen.getByRole('button', {name: 'Thử lại'}));
        expect(onRetry).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', {name: 'Đã nhận'}));
        expect(screen.getByText('Nhận lúc 10:00')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /Đã xem/}));
        expect(screen.getByText('Xem lúc 10:01')).toBeTruthy();
    });
});

describe('AdminSupportQuickDock', () => {
    it('toggles via launcher and window event, opens thread, uses quick reply, types, sends and handles Escape', async () => {
        mockSupportFetch();
        renderWithQuery(<AdminSupportQuickDock />);

        await waitFor(() => {
            expect(screen.getByText('5')).toBeTruthy();
        });

        // Open via custom window event
        act(() => {
            window.dispatchEvent(new Event(OPEN_ADMIN_SUPPORT_DOCK_EVENT));
        });

        await waitFor(() => {
            expect(screen.getByText('Nguyen Van A')).toBeTruthy();
        });

        // Click thread to open chat view
        fireEvent.click(screen.getByText('Nguyen Van A'));
        await waitFor(() => {
            expect(screen.getByText('Xin chào, tôi cần tư vấn khảo sát UAV')).toBeTruthy();
        });

        // Click quick reply title to populate draft, then send immediately button
        fireEvent.click(screen.getByRole('button', {name: 'Chào khảo sát'}));
        const input = screen.getByPlaceholderText('Nhập phản hồi nhanh...') as HTMLInputElement;
        expect(input.value).toContain('Nguyen Van A');

        fireEvent.change(input, {target: {value: 'Phản hồi trực tiếp'}});
        expect(mockNotifyAdminTyping).toHaveBeenCalledWith(101, true);
        fireEvent.keyDown(input, {key: 'Enter'});

        // Quick send ⚡
        fireEvent.click(screen.getByRole('button', {name: '⚡'}));

        // Back to list & Escape closes dialog
        fireEvent.click(screen.getByRole('button', {name: /Danh sách/}));
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();
    });
});

describe('SupportInboxWorkspace, SupportThreadConversationPane & SupportQuickRepliesDrawer', () => {
    it('filters threads, sends replies, updates status, deletes thread and manages quick replies drawer', async () => {
        const fetchMock = mockSupportFetch();
        renderWithQuery(<SupportInboxWorkspace />);

        await waitFor(() => {
            expect(screen.getByText('Xin chào, tôi cần tư vấn khảo sát UAV')).toBeTruthy();
        });

        // Status tabs & search & topic filter (no redundant manual refresh button)
        expect(screen.queryByRole('button', {name: /Làm mới/})).toBeNull();
        fireEvent.click(screen.getByRole('tab', {name: /Chưa đọc/}));
        fireEvent.click(screen.getByRole('tab', {name: /Tất cả/}));
        fireEvent.change(screen.getByPlaceholderText('Tìm mã SUP, họ tên, SĐT/email...'), {target: {value: 'SUP'}});
        fireEvent.change(screen.getByPlaceholderText('Tìm mã SUP, họ tên, SĐT/email...'), {target: {value: ''}});
        fireEvent.change(screen.getByLabelText('Lọc theo chủ đề hỗ trợ'), {target: {value: 'GENERAL_SUPPORT'}});
        fireEvent.change(screen.getByLabelText('Lọc theo chủ đề hỗ trợ'), {target: {value: ''}});

        // Quick reply insert + immediate send + composer typing + Enter + Send & Resolve
        fireEvent.click(screen.getByRole('button', {name: 'Chào khảo sát'}));
        const composer = screen.getByPlaceholderText(/Nhập phản hồi tới Nguyen Van A/);
        fireEvent.change(composer, {target: {value: 'Tin nhắn mới'}});
        fireEvent.keyDown(composer, {key: 'Enter'});
        fireEvent.change(composer, {target: {value: 'Đóng hội thoại'}});
        fireEvent.click(screen.getByRole('button', {name: /Gửi & Hoàn tất/}));
        fireEvent.click(screen.getByRole('button', {name: '⚡ Gửi ngay'}));

        // Status transitions (IN_PROGRESS, RESOLVED)
        fireEvent.click(screen.getByRole('button', {name: 'Đang xử lý'}));
        fireEvent.click(screen.getByRole('button', {name: 'Hoàn tất'}));
        await waitFor(() => {
            expect(toast.success).toHaveBeenCalled();
        });

        // Delete thread
        fireEvent.click(screen.getByRole('button', {name: 'Xóa hội thoại'}));
        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([u, i]) => String(u).includes('/threads/101') && i?.method === 'DELETE')).toBe(true);
        });

        // Select second thread (RESOLVED -> Reopen button + empty messages)
        fireEvent.click(screen.getByText('Tran Thi B'));
        await waitFor(() => {
            expect(screen.getByRole('button', {name: /Mở lại/})).toBeTruthy();
        });
        fireEvent.click(screen.getByRole('button', {name: /Mở lại/}));

        // Open Quick Replies Drawer, insert {name} token, create quick reply, delete quick reply
        fireEvent.click(screen.getByRole('button', {name: /Quản lý mẫu trả lời nhanh/}));
        await waitFor(() => {
            expect(screen.getByText('Tạo mẫu phản hồi nhanh mới')).toBeTruthy();
        });

        fireEvent.change(screen.getByPlaceholderText(/VD: Chào/), {target: {value: 'Mẫu cảm ơn'}});
        fireEvent.click(screen.getByRole('button', {name: /Chèn \{name\}/}));
        fireEvent.change(document.getElementById('qr-content')!, {target: {value: 'Cảm ơn {name} đã liên hệ.'}});
        fireEvent.click(screen.getByRole('button', {name: /Thêm mẫu trả lời nhanh/}));

        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([u, i]) => String(u).includes('/quick-replies') && i?.method === 'POST')).toBe(true);
        });

        fireEvent.click(screen.getByRole('button', {name: 'Xóa mẫu Chào khảo sát'}));
        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([u, i]) => String(u).includes('/quick-replies/11') && i?.method === 'DELETE')).toBe(true);
        });
    });
});
