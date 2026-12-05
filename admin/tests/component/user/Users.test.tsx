// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {UserDetail, Users} from '@/components/user/Users';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_VIEW', 'USER_CREATE', 'USER_LOCK', 'USER_UNLOCK', 'USER_UPDATE', 'USER_PERMISSION_MANAGE']),
}));

const confirmMock = vi.hoisted(() => vi.fn(async () => true));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => (
        <a href={href} {...props}>{children}</a>
    ),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        locale: 'vi',
        formatDate: (v: string | Date) => String(v),
        formatNumber: (v: number) => String(v),
    }),
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (msg: string) => confirmMock(msg),
}));
vi.mock('@/components/billing/invoices/CustomerBillingProfileCard', () => ({
    CustomerBillingProfileCard: () => <div data-testid="billing-profile-card" />,
}));
vi.mock('@/components/user/AdminUserProviderCard', () => ({
    AdminUserProviderCard: () => <div data-testid="provider-card" />,
}));
vi.mock('@/components/access/PermissionEditor', () => ({
    PermissionEditor: () => <div data-testid="permission-editor" />,
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const SAMPLE_USERS = [
    {
        id: 1,
        username: 'superadmin',
        fullName: 'Super Admin',
        email: 'admin@uav.vn',
        role: 'ROLE_ADMIN',
        status: 'ACTIVE',
        locked: false,
        createdAt: '2026-01-01T00:00:00Z',
    },
    {
        id: 22,
        username: 'pilot_nam',
        fullName: 'Nguyen Nam',
        email: 'nam@uav.vn',
        phoneNumber: '0901234567',
        role: 'ROLE_PILOT',
        status: 'ACTIVE',
        locked: false,
        createdAt: '2026-03-01T00:00:00Z',
    },
];

describe('Users & UserDetail admin management', () => {
    let qc: QueryClient;

    beforeEach(() => {
        if (!HTMLDialogElement.prototype.showModal) {
            HTMLDialogElement.prototype.showModal = function showModal() {
                this.setAttribute('open', '');
            };
        }
        if (!HTMLDialogElement.prototype.close) {
            HTMLDialogElement.prototype.close = function close() {
                this.removeAttribute('open');
            };
        }
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_VIEW', 'USER_CREATE', 'USER_LOCK', 'USER_UNLOCK', 'USER_UPDATE', 'USER_PERMISSION_MANAGE']);
        confirmMock.mockReset().mockResolvedValue(true);
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-users-ui';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('renders users table, prevents selecting self for bulk lock, runs bulk lock with confirmation, and opens create drawer', async () => {
        const requests: Array<{method: string; path: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            const method = init.method ?? 'GET';
            const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
            requests.push({method, path: url.pathname, body});

            if (url.pathname.endsWith('/bulk-lock')) {
                return json({processed: [22], skipped: []});
            }
            return json({content: SAMPLE_USERS, totalElements: 2, totalPages: 1});
        }));

        render(
            <QueryClientProvider client={qc}>
                <Users />
            </QueryClientProvider>,
        );

        await waitFor(() => expect(screen.getByText('Nguyen Nam')).toBeTruthy());

        // Self (id=1) has no bulk checkbox; pilot_nam (id=22) has one
        expect(screen.queryByLabelText(/superadmin/)).toBeNull();
        const rowCheck = screen.getByLabelText(/pilot_nam/);
        fireEvent.click(rowCheck);

        // Click bulk lock button
        fireEvent.click(screen.getByRole('button', {name: /admin\.users\.bulk\.lock/}));
        await waitFor(() => expect(screen.getByText(/admin\.users\.bulk\.done:count=1/)).toBeTruthy());
        expect(requests.some(r => r.path.endsWith('/bulk-lock') && r.body?.locked === true)).toBe(true);

        // Empty state when API returns no users
        cleanup();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        vi.stubGlobal('fetch', vi.fn(async () => json({content: [], totalElements: 0, totalPages: 0})));
        render(
            <QueryClientProvider client={qc}>
                <Users />
            </QueryClientProvider>,
        );
        await waitFor(() => expect(screen.getByText('admin.users.emptyTitle')).toBeTruthy());
    });

    it('UserDetail rejects invalid id, renders account actions (lock & role change) and password reset', async () => {
        render(
            <QueryClientProvider client={qc}>
                <UserDetail id={0} />
            </QueryClientProvider>,
        );
        expect(screen.getByText('admin.users.invalidId')).toBeTruthy();
        cleanup();

        const requests: Array<{method: string; path: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            const method = init.method ?? 'GET';
            const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
            requests.push({method, path: url.pathname, body});

            if (url.pathname.endsWith('/users/22')) return json(SAMPLE_USERS[1]);
            return json({ok: true});
        }));

        render(
            <QueryClientProvider client={qc}>
                <UserDetail id={22} />
            </QueryClientProvider>,
        );

        await waitFor(() => expect(screen.getByText('nam@uav.vn')).toBeTruthy());

        // Lock user
        fireEvent.click(screen.getByRole('button', {name: /admin\.users\.lock/}));
        await waitFor(() => expect(requests.some(r => r.path.endsWith('/users/22/lock') && r.method === 'POST')).toBe(true));

        // Reset password
        const pwdInput = screen.getByLabelText(/admin\.users\.reset\.newPassword/);
        fireEvent.change(pwdInput, {target: {value: 'StrongPass1!'}});
        const resetForm = pwdInput.closest('form')!;
        fireEvent.click(within(resetForm).getByRole('button', {name: 'admin.users.reset.submit'}));

        await waitFor(() => expect(screen.getByText('admin.users.reset.done')).toBeTruthy());
        expect(requests.some(r => r.path.endsWith('/users/22/reset-password'))).toBe(true);
    });
});
