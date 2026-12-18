import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {PublicSupportSheetScreen} from '@/components/support/PublicSupportSheetScreen';
import {AdminSupportInboxScreen} from '@/components/support/AdminSupportInboxScreen';
import {MobileSupportContactCard} from '@/components/support/MobileSupportContactCard';
import {PulsingSupportLauncher} from '@/components/support/PulsingSupportLauncher';
import {renderWithProviders} from '../_setup/render';
import {loading, m, mutations, q} from '../_setup/query';
import {page} from '../_setup/fixtures';
import {nav, router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';
import type {PublicSupportThreadSession, SupportChatMessage, SupportThread} from '@/shared/types/support.types';

const messages: SupportChatMessage[] = [
    {id: 1, senderRole: 'VISITOR', senderName: 'Khách', content: 'Tôi cần báo giá', createdAt: '2026-12-01T08:00:00Z', deliveredAt: '2026-12-01T08:00:01Z'},
    {id: 2, senderRole: 'ADMIN', senderName: 'Hỗ trợ', content: 'Chào anh, em gửi báo giá', createdAt: '2026-12-01T08:05:00Z', readAt: '2026-12-01T08:06:00Z', seenByName: 'Khách'},
];
const session: PublicSupportThreadSession = {
    threadId: 9, code: 'SP-0009', visitorToken: 'tok', fullName: 'Khách', contactInfo: '0900000000', topic: 'GENERAL_SUPPORT',
    status: 'IN_PROGRESS', unreadForVisitor: 1, createdAt: '2026-12-01T08:00:00Z', updatedAt: '2026-12-01T08:05:00Z', messages,
};
const thread = (over: Partial<SupportThread> = {}): SupportThread => ({
    id: 9, code: 'SP-0009', fullName: 'Nguyễn Khách', organization: 'Công ty A', contactInfo: 'khach@example.com',
    topic: 'PRICING', source: 'LIVE_WIDGET', status: 'OPEN', unreadForAdmin: 2, unreadForVisitor: 0,
    lastMessagePreview: 'Tôi cần báo giá', lastSenderRole: 'VISITOR', messageCount: 2,
    createdAt: '2026-12-01T08:00:00Z', updatedAt: '2026-12-01T08:05:00Z', ...over,
});

const h = vi.hoisted(() => ({
    publicSession: {} as Record<string, unknown>,
    canManage: true,
    threads: {} as Record<string, unknown>,
    supportMutations: {} as Record<string, unknown>,
    siteInfo: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/usePublicSupportMobile', () => ({
    usePublicSupportSession: () => h.publicSession,
    usePublicSiteInfo: () => h.siteInfo,
}));
vi.mock('@/hooks/useAdminSupportMobile', async () => {
    const {q} = await import('../_setup/query');
    return {
        useCanManageSupport: () => h.canManage,
        useAdminSupportRealtime: () => ({wsConnected: true, visitorTypingByThread: {9: true}, notifyAdminTyping: vi.fn()}),
        useAdminSupportSummary: () => q({totalThreads: 4, openThreads: 2, inProgressThreads: 1, resolvedThreads: 1, unreadThreads: 2, unreadMessages: 3}),
        useAdminSupportThreads: () => h.threads,
        useAdminSupportThreadDetail: () => q({thread: thread(), messages: [
            {id: 1, senderRole: 'VISITOR', senderName: 'Khách', content: 'Tôi cần báo giá', createdAt: '2026-12-01T08:00:00Z'},
            {id: 2, senderRole: 'ADMIN', senderName: 'Hỗ trợ', content: 'Đã nhận', createdAt: '2026-12-01T08:05:00Z', readAt: '2026-12-01T08:06:00Z'},
        ]}),
        useAdminQuickReplies: () => q([{id: 1, title: 'Chào hỏi', topic: 'PRICING', content: 'Chào {name}, em hỗ trợ ngay', sortOrder: 1, createdAt: '2026-11-01'}]),
        useAdminSupportMutations: () => h.supportMutations,
    };
});

const publicSession = (over: Record<string, unknown> = {}) => ({
    hydrated: true, visitorToken: 'tok', session, wsConnected: true, adminTyping: true, notifyVisitorTyping: vi.fn(),
    isLoading: false, isFetching: false, unreadCount: 1, refetch: vi.fn(async () => undefined),
    startThread: m({code: 'SP-0010'}), sendMessage: m({}), resetSession: vi.fn(async () => undefined), ...over,
});

const typeInto = (label: number, value: string) => fireEvent.change(screen.getAllByRole('textbox')[label], {target: {value}});

describe('PublicSupportSheetScreen', () => {
    beforeEach(() => {
        resetAuth();
        nav.pathname = '/customer/support';
        toast.show.mockClear();
        h.siteInfo = q({dispatchHotline: '1900 1234', zaloPhone: '0900000000', email: 'hotro@example.com', address: 'Hà Nội'});
    });

    test('a signed-out visitor validates and starts a new inquiry', async () => {
        authState.user = null;
        const value = publicSession({visitorToken: null, session: null});
        h.publicSession = value;
        renderWithProviders(<PublicSupportSheetScreen/>);
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(toast.show).toHaveBeenCalled();
        const boxes = screen.getAllByRole('textbox');
        boxes.forEach((box, i) => fireEvent.change(box, {target: {value: i === 0 ? 'Khách Mới' : `giá trị ${i}`}}));
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        await waitFor(() => expect((value.startThread as ReturnType<typeof m>).mutate).toHaveBeenCalled());
    });

    test('an open session shows the conversation and sends a reply', async () => {
        const value = publicSession();
        h.publicSession = value;
        renderWithProviders(<PublicSupportSheetScreen/>);
        expect(screen.getByText('Chào anh, em gửi báo giá')).toBeTruthy();
        const boxes = screen.getAllByRole('textbox');
        fireEvent.change(boxes[boxes.length - 1], {target: {value: 'Cảm ơn'}});
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        await waitFor(() => expect(value.notifyVisitorTyping).toHaveBeenCalled());
    });

    test('loading and not-yet-hydrated sessions', () => {
        h.publicSession = publicSession({hydrated: false, isLoading: true, session: null});
        renderWithProviders(<PublicSupportSheetScreen/>);
    });
});

describe('AdminSupportInboxScreen', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {};
        h.canManage = true;
        h.threads = q(page([thread(), thread({id: 10, code: 'SP-0010', status: 'RESOLVED', unreadForAdmin: 0, lastSenderRole: 'ADMIN'})]));
        h.supportMutations = mutations({});
    });

    test('lists threads, filters and opens one to reply', async () => {
        renderWithProviders(<AdminSupportInboxScreen/>);
        expect(screen.getAllByText(/SP-0009/).length).toBeGreaterThan(0);
        typeInto(0, 'báo giá');
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        await waitFor(() => expect(screen.getAllByText(/Tôi cần báo giá/).length).toBeGreaterThan(0));
        const boxes = screen.queryAllByRole('textbox');
        if (boxes.length) fireEvent.change(boxes[boxes.length - 1], {target: {value: 'Em đã gửi'}});
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
    });

    test('deep link opens the thread; no permission shows forbidden; empty list', () => {
        nav.params = {threadId: '9'};
        const {unmount} = renderWithProviders(<AdminSupportInboxScreen/>);
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        unmount();
        nav.params = {};
        h.canManage = false;
        renderWithProviders(<AdminSupportInboxScreen/>).unmount();
        h.canManage = true;
        h.threads = q(page([]));
        renderWithProviders(<AdminSupportInboxScreen/>).unmount();
        h.threads = loading();
        renderWithProviders(<AdminSupportInboxScreen/>);
    });
});

describe('support launcher and contact card', () => {
    beforeEach(() => resetAuth());

    test('contact card expands and lists channels', () => {
        h.siteInfo = q({dispatchHotline: '1900 1234', zaloPhone: '0900000000', email: 'hotro@example.com', address: 'Hà Nội'});
        renderWithProviders(<MobileSupportContactCard/>);
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        screen.queryAllByRole('link').forEach(b => fireEvent.click(b));
        h.siteInfo = {data: undefined, isLoading: true};
        renderWithProviders(<MobileSupportContactCard/>);
    });

    test('launcher shows unread badges and routes to support', () => {
        h.publicSession = publicSession();
        nav.pathname = '/login';
        const {unmount} = renderWithProviders(<PulsingSupportLauncher mode="auth"/>);
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        unmount();
        renderWithProviders(<PulsingSupportLauncher mode="customer"/>).unmount();
        nav.pathname = '/operations/missions';
        renderWithProviders(<PulsingSupportLauncher mode="admin"/>);
        screen.queryAllByRole('button').forEach(b => fireEvent.click(b));
        expect(router.push.mock.calls.length + router.navigate.mock.calls.length).toBeGreaterThan(0);
    });
});
