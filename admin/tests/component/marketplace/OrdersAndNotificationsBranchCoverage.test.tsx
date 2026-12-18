// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminMarketplaceOrders} from '@/components/marketplace/AdminMarketplaceOrders';
import {AdminNotificationsPanel} from '@/components/notification/inbox/AdminNotificationsPanel';
import {ApiError} from '@/lib/api';
import type {AdminMarketplaceOrder, AdminProviderProfile} from '@/types/marketplace.types';
import type {NotificationRecord} from '@/types/notification.types';

const state = vi.hoisted(() => ({
    perms: new Set<string>(['USER_MANAGE', 'MISSION_CANCEL', 'MARKETPLACE_MODERATE']),
    wsConnected: false,
    searchParams: new URLSearchParams(''),
    providersQuery: {
        data: {content: [{id: 10, displayName: 'SkyOps', province: 'Hanoi'}]} as {content: AdminProviderProfile[]} | undefined,
    },
    ordersQuery: {
        isLoading: false,
        isError: false,
        isPlaceholderData: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as {content: AdminMarketplaceOrder[]; size?: number; totalElements?: number} | undefined,
    },
    notifQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as {content: NotificationRecord[]; totalPages: number; totalElements: number} | undefined,
    },
    markOne: {mutate: vi.fn(), isPending: false, error: null as unknown},
    markAll: {mutate: vi.fn(), isPending: false, error: null as unknown},
    recipientSearch: {
        data: undefined as {content: Array<{id: number; username: string; fullName?: string}>} | undefined,
        isFetched: false,
    },
    sendNotif: {mutateAsync: vi.fn(), isPending: false, error: null as unknown},
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));

vi.mock('next/navigation', () => ({
    useSearchParams: () => state.searchParams,
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, role: 'ROLE_ADMIN'},
        permissionsReady: true,
        can: (c: string) => state.perms.has(c),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatDate: (v: string) => v,
    }),
}));

vi.mock('@/hooks/useAdminMarketplace', () => ({
    useAdminMarketplaceRealtime: () => ({wsConnected: state.wsConnected}),
    useAdminProviders: () => state.providersQuery,
    useAdminMarketplaceOrders: () => state.ordersQuery,
    useAdminMarketplaceOrderDetail: () => ({data: undefined}),
    useCancelMarketplaceOrder: () => ({mutate: vi.fn(), isPending: false, isError: false, error: null}),
}));

vi.mock('@/hooks/useNotifications', () => ({
    useNotificationPage: () => state.notifQuery,
    useNotificationReadActions: () => ({markOne: state.markOne, markAll: state.markAll}),
    useRecipientSearch: () => state.recipientSearch,
    useSendNotification: () => state.sendNotif,
}));

vi.mock('@/components/notification/policy/UserNotificationPreferencesCard', () => ({
    UserNotificationPreferencesCard: () => <div data-testid="prefs-card"/>,
}));

beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open');
    };
});

describe('AdminMarketplaceOrders full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.wsConnected = false;
        state.searchParams = new URLSearchParams('');
        state.ordersQuery = {isLoading: false, isError: false, isPlaceholderData: false, error: null, refetch: vi.fn(), data: undefined};
    });
    afterEach(cleanup);

    it('covers loading, error+retry, empty+clearFilter+refresh, client-side project/provider filtering, rich/sparse orders, wsConnected true/false, and drawer open/close', () => {
        // 1. Loading + wsConnected=false
        state.ordersQuery = {isLoading: true, isError: false, isPlaceholderData: false, error: null, refetch: vi.fn(), data: undefined};
        const {rerender} = render(<AdminMarketplaceOrders/>);
        expect(screen.getByText('adminCommerce.marketplace.dispatch.liveReconnecting')).toBeTruthy();

        // 2. Error + retry
        const refetch = vi.fn();
        state.ordersQuery = {isLoading: false, isError: true, isPlaceholderData: false, error: new Error('orders fail'), refetch, data: undefined};
        rerender(<AdminMarketplaceOrders/>);
        fireEvent.click(screen.getByRole('button', {name: /retry/i}));
        expect(refetch).toHaveBeenCalledTimes(1);

        // 3. Populated orders (one rich, one sparse) + wsConnected=true + isPlaceholderData=true
        state.wsConnected = true;
        const order1 = {
            id: 1, code: 'ORD-1', title: 'Spray Rice', status: 'CONFIRMED', statusGroup: 'ACTIVE',
            providerResponseStatus: 'ACCEPTED', customerName: 'An', customerId: 11,
            projectName: 'Delta', projectId: 5, providerId: 10, providerDisplayName: 'SkyOps',
            locationName: 'Can Tho', requestedDate: '2026-05-01', quotedSubtotalVnd: 1200000,
        } as unknown as AdminMarketplaceOrder;
        const order2 = {
            id: 2, code: 'ORD-2', title: 'Inspect Tower', status: 'PENDING_CONFIRMATION', statusGroup: 'ACTIVE',
            providerResponseStatus: 'NOT_APPLICABLE', customerName: '', customerId: 0,
            projectName: '', projectId: 9, providerId: 20, providerDisplayName: '',
            locationName: '', requestedDate: '', quotedSubtotalVnd: null,
        } as unknown as AdminMarketplaceOrder;
        state.ordersQuery = {
            isLoading: false, isError: false, isPlaceholderData: true, error: null, refetch,
            data: {content: [order1, order2], size: 20, totalElements: 2},
        };
        rerender(<AdminMarketplaceOrders/>);
        expect(screen.getByText('adminCommerce.marketplace.dispatch.liveConnected')).toBeTruthy();

        // Open OrderTwoSidedDrawer and close it
        fireEvent.click(screen.getAllByRole('button', {name: /detailBtn/})[0]);
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.state.close'}));

        // Filter by search, projectId (filters out order2), providerId (filters out all -> empty with hasFilter=true)
        fireEvent.change(screen.getByLabelText('adminCommerce.marketplace.orders.searchPlaceholder'), {target: {value: 'Spray'}});
        fireEvent.change(screen.getByLabelText('adminCommerce.marketplace.orders.projectFilter'), {target: {value: '5'}});
        expect(screen.queryByText('ORD-2')).toBeNull();

        fireEvent.change(screen.getByLabelText('adminCommerce.marketplace.orders.providerFilter'), {target: {value: '10'}});
        // Set projectId to 999 so client-side filter produces empty list while hasFilter=true
        fireEvent.change(screen.getByLabelText('adminCommerce.marketplace.orders.projectFilter'), {target: {value: '999'}});
        expect(screen.getByText('adminCommerce.marketplace.orders.emptyTitle')).toBeTruthy();

        // Clear filter button + status tab click
        const clearBtn = screen.getAllByRole('button').find(b => b.textContent?.includes('clear'));
        if (clearBtn) fireEvent.click(clearBtn);
        fireEvent.click(screen.getAllByRole('tab')[1]);
    });
});

describe('AdminNotificationsPanel & SendDialog full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.perms = new Set(['USER_MANAGE']);
        state.markOne = {mutate: vi.fn(), isPending: false, error: null};
        state.markAll = {mutate: vi.fn(), isPending: false, error: null};
        state.recipientSearch = {data: undefined, isFetched: false};
        state.sendNotif = {mutateAsync: vi.fn(async () => ({})), isPending: false, error: null};
        state.notifQuery = {isPending: false, isError: false, error: null, refetch: vi.fn(), data: undefined};
    });
    afterEach(cleanup);

    it('covers all referenceHref cases (SUPPORT, MISSION, INVOICE, USER, UNKNOWN, null), read/type/search filters, empty vs noMatch, and SendDialog', async () => {
        const records: NotificationRecord[] = [
            {id: 1, title: 'Support Ping', content: 'Help', type: 'SYSTEM', isRead: false, referenceType: 'SUPPORT', referenceId: null, createdAt: '2026-01-01T00:00:00Z'},
            {id: 2, title: 'Mission Go', content: 'Fly', type: 'MISSION_ASSIGNED', isRead: false, referenceType: 'MISSION', referenceId: 42, createdAt: '2026-01-02T00:00:00Z'},
            {id: 3, title: 'Invoice Paid', content: 'Paid', type: 'PAYMENT', isRead: true, referenceType: 'INVOICE', referenceId: 10, createdAt: '2026-01-03T00:00:00Z'},
            {id: 4, title: 'User Created', content: 'New', type: null as unknown as NotificationRecord['type'], isRead: true, referenceType: 'USER', referenceId: 7, createdAt: '2026-01-04T00:00:00Z'},
            {id: 5, title: 'Other Ref', content: 'Misc', type: 'QUOTA_WARNING', isRead: true, referenceType: 'OTHER', referenceId: 99, createdAt: '2026-01-05T00:00:00Z'},
            {id: 6, title: 'No Ref', content: 'Plain', type: 'SAR_TARGET_FOUND', isRead: true, referenceType: null, referenceId: null, createdAt: '2026-01-06T00:00:00Z'},
        ] as unknown as NotificationRecord[];

        state.notifQuery.data = {content: records, totalPages: 2, totalElements: 25};
        const {rerender} = render(<AdminNotificationsPanel/>);

        // Click markOne and markAll
        fireEvent.click(screen.getAllByRole('button', {name: 'admin.notifications.markRead'})[0]);
        expect(state.markOne.mutate).toHaveBeenCalledWith(1);
        fireEvent.click(screen.getByRole('button', {name: 'admin.notifications.markAll'}));
        expect(state.markAll.mutate).toHaveBeenCalled();

        // Filter by read, unread, type, search (hitting noMatch)
        const selects = screen.getAllByRole('combobox');
        fireEvent.change(selects[0], {target: {value: 'read'}});
        fireEvent.change(selects[0], {target: {value: 'unread'}});
        fireEvent.change(selects[1], {target: {value: 'PAYMENT'}});
        expect(screen.getByText('admin.notifications.noMatch')).toBeTruthy();

        fireEvent.change(selects[0], {target: {value: 'all'}});
        fireEvent.change(selects[1], {target: {value: ''}});
        fireEvent.change(screen.getByPlaceholderText('admin.notifications.search'), {target: {value: 'Mission'}});
        expect(screen.getByText('Mission Go')).toBeTruthy();

        // Open SendDialog -> empty recipient search, select recipient, change recipient, field errors, generic error, success
        fireEvent.click(screen.getByRole('button', {name: 'admin.notifications.send'}));
        const dialog = screen.getByRole('dialog');

        // Empty search -> shows noRecipient
        state.recipientSearch = {data: {content: []}, isFetched: true};
        rerender(<AdminNotificationsPanel/>);
        fireEvent.change(screen.getByPlaceholderText('admin.notifications.recipientSearch'), {target: {value: 'zz'}});
        expect(screen.getByText('admin.notifications.noRecipient')).toBeTruthy();

        // Submit incomplete -> early return
        fireEvent.submit(dialog);
        expect(state.sendNotif.mutateAsync).not.toHaveBeenCalled();

        // Recipient results -> select -> change -> re-select
        state.recipientSearch = {data: {content: [{id: 8, username: 'u8', fullName: ''}, {id: 9, username: 'u9', fullName: 'User Nine'}]}, isFetched: true};
        rerender(<AdminNotificationsPanel/>);
        fireEvent.click(screen.getByText('@u8'));
        fireEvent.click(screen.getByRole('button', {name: 'admin.notifications.change'}));
        fireEvent.click(screen.getByText('User Nine'));

        // Change type, title, content
        const dialogSelect = dialog.querySelector('select')!;
        fireEvent.change(dialogSelect, {target: {value: 'PAYMENT'}});
        const dialogInputs = dialog.querySelectorAll('input');
        fireEvent.change(dialogInputs[dialogInputs.length - 1], {target: {value: 'Hello Title'}});
        fireEvent.change(dialog.querySelector('textarea')!, {target: {value: 'Hello Content'}});

        // Submit fails with field errors then generic error then succeeds
        state.sendNotif.mutateAsync.mockRejectedValueOnce(new Error('send fail'));
        state.sendNotif.error = new ApiError(400, 'Bad', 'Invalid', '/notif', 'VAL', {userId: 'Bad user', title: 'Bad title', content: 'Bad content'});
        fireEvent.submit(dialog);
        rerender(<AdminNotificationsPanel/>);
        await waitFor(() => expect(screen.getByText('Bad title')).toBeTruthy());

        state.sendNotif.error = new Error('generic send fail');
        rerender(<AdminNotificationsPanel/>);

        state.sendNotif.error = null;
        state.sendNotif.mutateAsync.mockResolvedValueOnce({});
        fireEvent.submit(dialog);
        await waitFor(() => expect(screen.getByText(/admin\.notifications\.sent/)).toBeTruthy());

        // Empty inbox (totalElements = 0)
        state.notifQuery.data = {content: [], totalPages: 0, totalElements: 0};
        rerender(<AdminNotificationsPanel/>);
        expect(screen.getByText('admin.notifications.empty')).toBeTruthy();
    });
});
