import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Linking} from 'react-native';
import {PublicSupportSheetScreen} from '@/components/support/PublicSupportSheetScreen';
import {AdminSupportThreadCard} from '@/components/support/AdminSupportThreadCard';
import {MobileSupportContactCard} from '@/components/support/MobileSupportContactCard';
import {AdminSupportInboxScreen} from '@/components/support/AdminSupportInboxScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {nav, router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    assistantInfo: {data: {enabled: true}} as Record<string, unknown>,
    siteInfo: {} as Record<string, unknown>,
    publicSession: {} as Record<string, unknown>,
    canManage: true,
    adminSummary: {} as Record<string, unknown>,
    adminThreads: {} as Record<string, unknown>,
    adminDetail: {} as Record<string, unknown>,
    adminQuickReplies: {} as Record<string, unknown>,
    adminMutations: {} as Record<string, ReturnType<typeof m>>,
    adminRealtime: {
        wsConnected: false,
        visitorTypingByThread: {} as Record<number, boolean>,
        notifyAdminTyping: vi.fn(),
    },
    onDeletedCb: null as null | ((id: number) => void),
    outboxItems: [] as Record<string, unknown>[],
    enqueue: vi.fn(),
    retry: vi.fn(),
    clearScope: vi.fn(),
    outboxSendCb: null as null | ((entry: Record<string, unknown>) => Promise<unknown>),
    outboxErrorCb: null as null | ((err: unknown) => void),
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useAssistant', () => ({
    useAssistantInfo: () => h.assistantInfo,
}));
vi.mock('@/hooks/usePublicSupportMobile', () => ({
    usePublicSiteInfo: () => h.siteInfo,
    usePublicSupportSession: () => h.publicSession,
}));
vi.mock('@/hooks/useAdminSupportMobile', () => ({
    useCanManageSupport: () => h.canManage,
    useAdminSupportSummary: () => h.adminSummary,
    useAdminSupportThreads: () => h.adminThreads,
    useAdminSupportThreadDetail: () => h.adminDetail,
    useAdminQuickReplies: () => h.adminQuickReplies,
    useAdminSupportMutations: () => h.adminMutations,
    useAdminSupportRealtime: (_enabled?: boolean, onDeleted?: (id: number) => void) => {
        if (onDeleted) h.onDeletedCb = onDeleted;
        return h.adminRealtime;
    },
}));
vi.mock('@/hooks/useSupportOutboxMobile', () => ({
    useSupportOutboxMobile: (
        sendCb: (entry: Record<string, unknown>) => Promise<unknown>,
        errCb: (err: unknown) => void,
    ) => {
        h.outboxSendCb = sendCb;
        h.outboxErrorCb = errCb;
        return {
            outbox: h.outboxItems,
            enqueue: h.enqueue,
            retry: h.retry,
            clearScope: h.clearScope,
        };
    },
}));

describe('Support components branch coverage', () => {
    beforeEach(() => {
        resetAuth();
        nav.pathname = '/customer/support';
        nav.params = {};
        h.assistantInfo = {data: {enabled: true}};
        h.siteInfo = {
            data: {
                zaloPhone: '84901234567',
                dispatchHotline: '02412345678',
                email: 'ops@uav.vn',
                address: 'Hòa Lạc, Hà Nội',
            },
            isLoading: false,
        };
        h.publicSession = {
            hydrated: true,
            visitorToken: null,
            session: null,
            wsConnected: false,
            adminTyping: false,
            notifyVisitorTyping: vi.fn(),
            isLoading: false,
            refetch: vi.fn(async () => undefined),
            startThread: {
                ...m({code: 'SUP-01'}),
                mutate: vi.fn((_p: unknown, opts?: { onSuccess?: (r: unknown) => void; onError?: (e: unknown) => void }) => {
                    opts?.onSuccess?.({code: 'SUP-01'});
                    opts?.onError?.(new Error('start failed'));
                }),
            },
            sendMessage: m(),
            resetSession: vi.fn(async () => undefined),
        };
        h.canManage = true;
        h.adminSummary = q({totalThreads: 3, unreadMessages: 2, openThreads: 1, inProgressThreads: 1, resolvedThreads: 1});
        h.adminThreads = q({content: []});
        h.adminDetail = q(undefined);
        h.adminQuickReplies = q([]);
        h.adminMutations = {
            reply: m(),
            updateStatus: {
                ...m(),
                mutate: vi.fn((_v: unknown, opts?: { onSuccess?: () => void; onError?: (e: unknown) => void }) => {
                    opts?.onSuccess?.();
                    opts?.onError?.(new Error('status fail'));
                }),
            },
            deleteThread: m(),
            createQuickReply: m(),
            deleteQuickReply: m(),
        };
        h.adminRealtime = {
            wsConnected: false,
            visitorTypingByThread: {},
            notifyAdminTyping: vi.fn(),
        };
        h.onDeletedCb = null;
        h.outboxItems = [];
        h.enqueue.mockClear();
        h.retry.mockClear();
        h.clearScope.mockClear();
        toast.show.mockClear();
        router.push.mockClear();
        vi.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    });

    test('MobileSupportContactCard covers loading, empty, collapsed shortcuts, expanded channels, and phone formats', () => {
        // 1) Loading without contact -> spinner
        h.siteInfo = {data: undefined, isLoading: true};
        renderWithProviders(<MobileSupportContactCard/>).unmount();

        // 2) Empty contact -> null
        h.siteInfo = {data: {zaloPhone: '', dispatchHotline: '', email: '', address: ''}, isLoading: false};
        renderWithProviders(<MobileSupportContactCard/>).unmount();

        // 3) Full contact with 11-digit 84... zalo, 11-digit 024... hotline, email, address
        h.siteInfo = {
            data: {
                zaloPhone: '84901234567',
                dispatchHotline: '02412345678',
                email: 'ops@uav.vn',
                address: 'Hòa Lạc',
            },
            isLoading: false,
        };
        const {unmount} = renderWithProviders(<MobileSupportContactCard/>);
        // Click collapsed shortcuts (zalo, call, email)
        const collapsedBtns = screen.getAllByRole('button');
        collapsedBtns.slice(1).forEach(b => fireEvent.click(b));
        expect(Linking.openURL).toHaveBeenCalledWith('https://zalo.me/0901234567');
        expect(Linking.openURL).toHaveBeenCalledWith('tel:02412345678');
        expect(Linking.openURL).toHaveBeenCalledWith('mailto:ops@uav.vn');

        // Expand card -> click channel action pills
        fireEvent.click(collapsedBtns[0]);
        screen.getAllByRole('button').slice(1).forEach(b => fireEvent.click(b));
        unmount();

        // 4) 10-digit phone & formatted phone with spaces & unformatted non-0 phone
        h.siteInfo = {
            data: {zaloPhone: '0901234567', dispatchHotline: '+84 90 123', email: '', address: ''},
            isLoading: false,
        };
        const r2 = renderWithProviders(<MobileSupportContactCard/>);
        fireEvent.click(screen.getAllByRole('button')[0]);
        r2.unmount();

        h.siteInfo = {data: {zaloPhone: '19001234', dispatchHotline: '', email: '', address: ''}, isLoading: false};
        const r3 = renderWithProviders(<MobileSupportContactCard/>);
        fireEvent.click(screen.getAllByRole('button')[0]);
        r3.unmount();
    });

    test('PublicSupportSheetScreen covers loading, guest/signed-in start validation/success/error, active session IN_PROGRESS & RESOLVED, typing, outbox retry, and reset', async () => {
        // 1) Loading (!hydrated)
        h.publicSession = {...h.publicSession, hydrated: false};
        renderWithProviders(<PublicSupportSheetScreen/>).unmount();

        // 2) Signed-in start form: toggle contact fields, validation error, then submit success & error, AI card click
        h.publicSession = {...h.publicSession, hydrated: true, session: null};
        const {unmount: uStart} = renderWithProviders(<PublicSupportSheetScreen/>);
        // Click AI card & sender summary toggle
        const btns = screen.getAllByRole('button');
        fireEvent.click(btns[0]); // AI card -> /customer/assistant
        expect(router.push).toHaveBeenCalledWith('/customer/assistant');

        // Submit with empty message -> validation error (lines 82-87)
        const startBtn = screen.getByText(/Gửi yêu cầu|Bắt đầu|Send/i);
        fireEvent.click(startBtn);
        expect(toast.show).toHaveBeenCalled();

        // Expand contact fields, fill org + message, submit -> triggers onSuccess + onError (lines 89-103)
        const toggleContactBtn = screen.getByLabelText(/thông tin liên hệ|liên hệ/i);
        fireEvent.click(toggleContactBtn);
        const textboxes = screen.getAllByRole('textbox');
        textboxes.forEach((box, i) => fireEvent.change(box, {target: {value: i === 2 ? 'test@uav.vn' : 'Cần hỗ trợ bay'}}));
        fireEvent.click(screen.getByText(/Gửi yêu cầu|Bắt đầu|Send/i));
        expect((h.publicSession.startThread as ReturnType<typeof m>).mutate).toHaveBeenCalled();
        uStart();

        // 3) Disabled AI or signed-out guest hides AI banner and shows live chat directly
        h.assistantInfo = {data: {enabled: false}};
        authState.user = null;
        const {unmount: uGuest} = renderWithProviders(<PublicSupportSheetScreen/>);
        expect(screen.queryByLabelText(/Mở trợ lý|Open assistant/i)).toBeNull();
        uGuest();
        h.assistantInfo = {data: {enabled: true}};

        // 4) Active session IN_PROGRESS + adminTyping + outbox sending/failed + send reply + reset session
        authState.user = {id: 1, username: 'u1', fullName: 'Khách'};
        h.outboxItems = [
            {
                clientKey: 'ck-1',
                scopeKey: 'vis-1',
                senderRole: 'VISITOR',
                senderName: 'Khách',
                content: 'Đang gửi...',
                createdAt: '2026-12-06T10:00:00Z',
                deliveryStatus: 'failed',
            },
        ];
        h.publicSession = {
            ...h.publicSession,
            hydrated: true,
            visitorToken: 'vis-1',
            wsConnected: false,
            adminTyping: true,
            session: {
                threadId: 5,
                code: 'SUP-05',
                status: 'IN_PROGRESS',
                topic: 'BILLING',
                fullName: 'Khách',
                contactInfo: 'a@b.vn',
                messages: [
                    {id: 1, senderRole: 'VISITOR', senderName: 'Khách', content: 'Chào shop', createdAt: '2026-12-06T09:50:00Z'},
                    {id: 2, senderRole: 'ADMIN', senderName: '', content: 'Xin chào', createdAt: '2026-12-06T09:51:00Z'},
                ],
            },
        };
        const {unmount: uSess} = renderWithProviders(<PublicSupportSheetScreen/>);
        // Trigger outbox callbacks (lines 107-112)
        await h.outboxSendCb?.({content: 'hello'});
        h.outboxErrorCb?.(new Error('send fail'));

        // Type reply & click Send (lines 115-127)
        const replyBox = screen.getByRole('textbox');
        fireEvent.change(replyBox, {target: {value: 'Cảm ơn nhiều'}});
        fireEvent.click(screen.getByRole('button', {name: /gửi tin nhắn|send message/i}));
        expect(h.enqueue).toHaveBeenCalled();

        // Click retry on failed outbox message & click reset session (lines 129-135, 242)
        const retryBtn = screen.queryByRole('button', {name: /thử lại/i});
        if (retryBtn) fireEvent.click(retryBtn);
        fireEvent.click(screen.getByRole('button', {name: /tạo yêu cầu mới/i}));
        await waitFor(() => expect(h.publicSession.resetSession).toHaveBeenCalled());
        uSess();

        // 5) RESOLVED session status tone
        h.publicSession = {
            ...h.publicSession,
            wsConnected: true,
            adminTyping: false,
            session: {...(h.publicSession.session as Record<string, unknown>), status: 'RESOLVED'},
        };
        renderWithProviders(<PublicSupportSheetScreen/>);
    });

    test('AdminSupportThreadCard & AdminSupportInboxScreen cover loading, error, forbidden, deep-link delete, quick replies, status change, and email/phone contact', async () => {
        // 1) AdminSupportThreadCard loading & error
        const onBack = vi.fn();
        h.adminDetail = loading();
        renderWithProviders(<AdminSupportThreadCard threadId={10} onBack={onBack}/>).unmount();

        h.adminDetail = failed();
        const errCard = renderWithProviders(<AdminSupportThreadCard threadId={10} onBack={onBack}/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        errCard.unmount();

        // 2) AdminSupportThreadCard loaded with email contact, visitor typing, quick replies, outbox retry, status change
        h.adminRealtime = {wsConnected: true, visitorTypingByThread: {10: true}, notifyAdminTyping: vi.fn()};
        h.outboxItems = [
            {
                clientKey: 'adm-ck-1',
                scopeKey: '10',
                senderRole: 'ADMIN',
                senderName: 'Admin',
                content: 'Đang gửi admin',
                createdAt: '2026-12-06T10:05:00Z',
                deliveryStatus: 'sending',
            },
        ];
        h.adminDetail = q({
            thread: {
                id: 10,
                code: 'SUP-10',
                status: 'OPEN',
                topic: 'TECHNICAL',
                source: 'LIVE_WIDGET',
                fullName: 'Nguyễn Minh',
                organization: 'UAV Corp',
                contactInfo: 'minh@uav.vn',
            },
            messages: [
                {id: 1, senderRole: 'VISITOR', senderName: '', content: 'Hỏi giá', createdAt: '2026-12-06T10:00:00Z'},
                {id: 2, senderRole: 'ADMIN', senderName: '', content: 'Chào anh', createdAt: '2026-12-06T10:01:00Z'},
            ],
        });
        h.adminQuickReplies = q([
            {id: 1, title: 'Chào khách', topic: 'TECHNICAL', content: 'Chào {{name}}, tôi hỗ trợ ngay!'},
        ]);
        const {unmount: uCard} = renderWithProviders(<AdminSupportThreadCard threadId={10} onBack={onBack}/>);
        await h.outboxSendCb?.({scopeKey: '10', content: 'reply', requestedThreadStatus: 'IN_PROGRESS'});
        h.outboxErrorCb?.(new Error('reply err'));

        // Click email contact button, status chip (IN_PROGRESS), insert draft, instant send, and send reply
        fireEvent.click(screen.getByRole('button', {name: /email/i}));
        fireEvent.click(screen.getByRole('button', {name: /đang xử lý/i}));
        expect(h.adminMutations.updateStatus.mutate).toHaveBeenCalled();

        // Insert draft & instant send from quick replies (lines 192, 198)
        const quickBtns = screen.getAllByRole('button');
        const draftBtn = quickBtns.find(b => /chèn|nháp/i.test(b.textContent ?? ''));
        const instantBtn = quickBtns.find(b => /gửi nhanh|gửi ngay/i.test(b.textContent ?? ''));
        if (draftBtn) fireEvent.click(draftBtn);
        if (instantBtn) fireEvent.click(instantBtn);
        fireEvent.click(screen.getAllByRole('button').at(-1)!);
        expect(h.enqueue).toHaveBeenCalled();
        uCard();

        // 3) AdminSupportInboxScreen forbidden, deepLink + thread deleted callback, filters, loading/error/empty/populated
        h.canManage = false;
        renderWithProviders(<AdminSupportInboxScreen/>).unmount();

        h.canManage = true;
        nav.params = {threadId: '10'};
        const {unmount: uDeep} = renderWithProviders(<AdminSupportInboxScreen/>);
        // Trigger realtime onThreadDeleted for selected thread 10 (lines 69-74)
        h.onDeletedCb?.(10);
        await waitFor(() => expect(toast.show).toHaveBeenCalled());
        uDeep();

        // Inbox list states: loading, error + retry, empty, populated with OPEN/IN_PROGRESS/RESOLVED & typing & unread
        nav.params = {};
        h.adminThreads = loading();
        renderWithProviders(<AdminSupportInboxScreen/>).unmount();

        h.adminThreads = failed();
        const errInbox = renderWithProviders(<AdminSupportInboxScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        errInbox.unmount();

        h.adminThreads = q({
            content: [
                {id: 1, code: 'S-1', status: 'OPEN', fullName: 'A', contactInfo: 'a@b.c', topic: 'BILLING', unreadForAdmin: 2, updatedAt: '2026-12-06T10:00:00Z', lastMessagePreview: 'Hi'},
                {id: 2, code: 'S-2', status: 'IN_PROGRESS', fullName: 'B', contactInfo: '0901', topic: 'TECHNICAL', unreadForAdmin: 0, updatedAt: '2026-12-06T09:00:00Z', lastMessagePreview: ''},
                {id: 3, code: 'S-3', status: 'RESOLVED', fullName: 'C', contactInfo: 'c@d.e', topic: 'GENERAL_SUPPORT', unreadForAdmin: 0, updatedAt: '2026-12-06T08:00:00Z', lastMessagePreview: 'Done'},
            ],
        });
        h.adminRealtime = {wsConnected: false, visitorTypingByThread: {1: true}, notifyAdminTyping: vi.fn()};
        renderWithProviders(<AdminSupportInboxScreen/>);
        // Toggle quick replies manager & filter chips & search box
        fireEvent.change(screen.getByRole('textbox'), {target: {value: 'S-1'}});
        const filterBtns = screen.getAllByRole('button');
        filterBtns.slice(0, 6).forEach(b => fireEvent.click(b));
    });
});
