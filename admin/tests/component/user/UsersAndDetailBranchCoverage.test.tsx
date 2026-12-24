// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {UserAvatar, UserDetail, Users} from '@/components/user/Users';
import {UserAccountActions, UserActivitySection} from '@/components/user/UserDetailSections';
import type {User} from '@/types/admin';

const state = vi.hoisted(() => ({
    me: {id: 1, role: 'ROLE_ADMIN', username: 'me'} as {id: number; role: string; username: string} | null,
    perms: new Set<string>(['USER_CREATE', 'USER_LOCK', 'USER_UNLOCK', 'USER_UPDATE', 'USER_VIEW', 'USER_PERMISSION_MANAGE', 'MARKETPLACE_MODERATE', 'AUDIT_VIEW']),
    usersQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as {content: User[]; totalPages: number; totalElements: number} | undefined,
    },
    counts: {ALL: 2, ACTIVE: 1, PENDING_APPROVAL: 0, LOCKED: 1},
    userQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as User | undefined,
    },
    auditQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as {content: Array<{id: number; createdAt: string; action: string; entityType: string; entityId: string; actorUsername?: string | null; details?: string}>; totalPages: number; totalElements: number} | undefined,
    },
    mutations: {
        bulkLock: {mutateAsync: vi.fn(), isPending: false, error: null as unknown},
        exportCsv: {mutateAsync: vi.fn(), isPending: false, error: null as unknown},
        resetPassword: {mutateAsync: vi.fn(), isPending: false, error: null as unknown},
        lock: {mutateAsync: vi.fn(), isPending: false, error: null as unknown},
        unlock: {mutateAsync: vi.fn(), isPending: false, error: null as unknown},
        role: {mutateAsync: vi.fn(), isPending: false, error: null as unknown},
    },
    confirmResult: true,
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: state.me,
        permissionsReady: true,
        can: (c: string) => state.perms.has(c),
    }),
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(async () => state.confirmResult),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatDate: (v: string) => v,
    }),
}));

vi.mock('@/hooks/useAdminUsers', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/hooks/useAdminUsers')>();
    return {
        ...actual,
        useAdminUsers: () => state.usersQuery,
        useAdminUserCounts: () => state.counts,
        useAdminUser: () => state.userQuery,
        useAdminMutations: () => state.mutations,
    };
});

vi.mock('@/hooks/useAdminAudit', () => ({
    useAdminAudit: () => state.auditQuery,
}));

vi.mock('@/components/access/PermissionEditor', () => ({PermissionEditor: () => <div data-testid="perm-editor"/>}));
vi.mock('@/components/billing/invoices/CustomerBillingProfileCard', () => ({CustomerBillingProfileCard: () => <div data-testid="billing-card"/>}));
vi.mock('@/components/user/AdminUserProviderCard', () => ({AdminUserProviderCard: () => <div data-testid="provider-card"/>}));
vi.mock('@/components/user/UserFormDrawer', () => ({
    UserFormDrawer: ({onClose, onCreated}: {onClose: () => void; onCreated: (n: string) => void}) => (
        <div role="dialog">
            <button type="button" onClick={onClose}>close-drawer</button>
            <button type="button" onClick={() => onCreated('newuser')}>create-done</button>
        </div>
    ),
}));

const makeUser = (overrides: Partial<User> = {}): User => ({
    id: 2,
    username: 'pilot1',
    fullName: 'Nguyen An',
    email: 'an@uav.vn',
    phoneNumber: '0901234567',
    role: 'ROLE_PILOT',
    status: 'ACTIVE',
    locked: false,
    avatarUrl: null,
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
} as unknown as User);

describe('Users, UserAvatar, UserDetail, UserAccountActions, UserActivitySection branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        URL.createObjectURL = vi.fn(() => 'blob:csv');
        URL.revokeObjectURL = vi.fn();
        state.confirmResult = true;
        state.me = {id: 1, role: 'ROLE_ADMIN', username: 'me'};
        state.perms = new Set(['USER_CREATE', 'USER_LOCK', 'USER_UNLOCK', 'USER_UPDATE', 'USER_VIEW', 'USER_PERMISSION_MANAGE', 'MARKETPLACE_MODERATE', 'AUDIT_VIEW']);
        state.mutations = {
            bulkLock: {mutateAsync: vi.fn(async () => ({processed: [2], skipped: [{id: 1, reason: 'SELF'}]})), isPending: false, error: null},
            exportCsv: {mutateAsync: vi.fn(async () => 'id,username\n2,pilot1'), isPending: false, error: null},
            resetPassword: {mutateAsync: vi.fn(async () => ({})), isPending: false, error: null},
            lock: {mutateAsync: vi.fn(async () => ({})), isPending: false, error: null},
            unlock: {mutateAsync: vi.fn(async () => ({})), isPending: false, error: null},
            role: {mutateAsync: vi.fn(async () => ({})), isPending: false, error: null},
        };
    });
    afterEach(cleanup);

    it('covers UserAvatar (initials vs image) and Users list (bulk select/lock/unlock/error, exportCsv ok/error, create drawer, picker mode, empty filtered)', async () => {
        const uSelf = makeUser({id: 1, username: 'me', fullName: '', role: 'ROLE_ADMIN', avatarUrl: 'https://cdn/av.png'});
        const u2 = makeUser({id: 2, username: 'pilot2', fullName: 'Tran B', role: 'ROLE_UNKNOWN' as User['role'], locked: true});
        state.usersQuery.data = {content: [uSelf, u2], totalPages: 2, totalElements: 20};

        const {rerender} = render(<Users/>);
        // Toggle select row & select all
        const checkboxes = screen.getAllByRole('checkbox');
        fireEvent.click(checkboxes[1]); // select u2
        fireEvent.click(checkboxes[1]); // unselect u2
        fireEvent.click(checkboxes[0]); // select all pageIds

        // Bulk lock: confirm false then true (with skipped SELF), then reject
        state.confirmResult = false;
        const lockBtn = screen.getByRole('button', {name: 'admin.users.bulk.lock'});
        fireEvent.click(lockBtn);
        await waitFor(() => expect(state.mutations.bulkLock.mutateAsync).not.toHaveBeenCalled());

        state.confirmResult = true;
        fireEvent.click(lockBtn);
        await waitFor(() => expect(screen.getByText(/skippedSelf/)).toBeTruthy());

        // Select again and bulk unlock with rejection
        fireEvent.click(screen.getAllByRole('checkbox')[0]);
        state.mutations.bulkLock.mutateAsync.mockRejectedValueOnce(new Error('bulk fail'));
        const unlockBtn = screen.getByRole('button', {name: 'admin.users.bulk.unlock'});
        fireEvent.click(unlockBtn);
        await waitFor(() => expect(state.mutations.bulkLock.mutateAsync).toHaveBeenCalledTimes(2));

        // Export CSV success + error
        const exportBtn = screen.getByRole('button', {name: 'admin.users.export'});
        fireEvent.click(exportBtn);
        await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
        state.mutations.exportCsv.mutateAsync.mockRejectedValueOnce(new Error('csv fail'));
        fireEvent.click(exportBtn);
        await waitFor(() => expect(state.mutations.exportCsv.mutateAsync).toHaveBeenCalledTimes(2));

        // Open create drawer -> created callback
        const createBtn = screen.getAllByRole('button').find(b => b.textContent?.includes('create'))!;
        fireEvent.click(createBtn);
        fireEvent.click(screen.getByText('create-done'));
        expect(screen.getByText(/admin\.users\.create\.done/)).toBeTruthy();

        // Picker mode (onSelect)
        const onSelect = vi.fn();
        rerender(<Users onSelect={onSelect}/>);
        fireEvent.click(screen.getAllByRole('button', {name: 'admin.users.select'})[0]);
        expect(onSelect).toHaveBeenCalledWith(uSelf);

        // Empty state with and without filter
        state.usersQuery.data = {content: [], totalPages: 0, totalElements: 0};
        rerender(<Users/>);
        expect(screen.getByText('admin.users.emptyTitle')).toBeTruthy();

        // Avatar standalone
        rerender(<UserAvatar user={uSelf}/>);
    });

    it('offers per-account permission overrides only to permission managers and loads them on first open', () => {
        state.userQuery.data = makeUser({id: 5, username: 'op5', role: 'ROLE_OPERATOR', locked: false});
        const {rerender} = render(<UserDetail id={5}/>);
        const section = screen.getByRole('heading', {name: 'admin.access.col.override'}).closest('details')!;
        expect(screen.queryByTestId('perm-editor')).toBeNull();

        section.open = true;
        fireEvent(section, new Event('toggle'));
        expect(screen.getByTestId('perm-editor')).toBeTruthy();
        // Folding it again must not drop an unsaved draft.
        section.open = false;
        fireEvent(section, new Event('toggle'));
        expect(screen.getByTestId('perm-editor')).toBeTruthy();

        state.perms.delete('USER_PERMISSION_MANAGE');
        rerender(<UserDetail id={5}/>);
        expect(screen.queryByRole('heading', {name: 'admin.access.col.override'})).toBeNull();
    });

    it('covers UserDetail (invalid id, locked/active, PasswordReset confirm/error/success), UserAccountActions (role/lock/unlock), and UserActivitySection (account/actor/empty)', async () => {
        // 1. Invalid ID
        const {rerender} = render(<UserDetail id={0}/>);
        expect(screen.getByText('admin.users.invalidId')).toBeTruthy();

        // 2. Valid user detail + PasswordReset + UserAccountActions + UserActivitySection
        const uActive = makeUser({id: 5, username: 'op5', role: 'ROLE_OPERATOR', locked: false});
        state.userQuery.data = uActive;
        state.auditQuery.data = {
            content: [
                {id: 1, createdAt: '2026-01-01T00:00:00Z', action: 'USER_UPDATED', entityType: 'USER', entityId: '5', actorUsername: null, details: 'Changed role'},
                {id: 2, createdAt: '2026-01-02T00:00:00Z', action: 'USER_LOCKED', entityType: 'USER', entityId: '5', actorUsername: 'admin1', details: 'Locked'},
            ],
            totalPages: 2,
            totalElements: 15,
        };
        rerender(<UserDetail id={5}/>);

        // PasswordReset: invalid short -> submit returns early; valid -> confirm false -> confirm true (reject then succeed)
        const pwInput = document.getElementById('admin-reset-password')!;
        fireEvent.change(pwInput, {target: {value: 'short'}});
        fireEvent.submit(pwInput.closest('form')!);
        expect(state.mutations.resetPassword.mutateAsync).not.toHaveBeenCalled();

        fireEvent.change(pwInput, {target: {value: 'StrongPass123!'}});
        state.confirmResult = false;
        fireEvent.submit(pwInput.closest('form')!);
        await waitFor(() => expect(state.mutations.resetPassword.mutateAsync).not.toHaveBeenCalled());

        state.confirmResult = true;
        state.mutations.resetPassword.mutateAsync.mockRejectedValueOnce(new Error('pw err'));
        fireEvent.submit(pwInput.closest('form')!);
        await waitFor(() => expect(state.mutations.resetPassword.mutateAsync).toHaveBeenCalledTimes(1));

        state.mutations.resetPassword.mutateAsync.mockResolvedValueOnce({});
        fireEvent.submit(pwInput.closest('form')!);
        await waitFor(() => expect(screen.getByText('admin.users.reset.done')).toBeTruthy());

        // UserAccountActions: change role (confirm false, then true error, then true ok) + lock
        fireEvent.change(document.getElementById('account-role-select')!, {target: {value: 'ROLE_COMMANDER'}});
        state.confirmResult = false;
        fireEvent.click(screen.getByRole('button', {name: 'admin.users.saveRole'}));
        await waitFor(() => expect(state.mutations.role.mutateAsync).not.toHaveBeenCalled());

        state.confirmResult = true;
        state.mutations.role.mutateAsync.mockRejectedValueOnce(new Error('role err'));
        fireEvent.click(screen.getByRole('button', {name: 'admin.users.saveRole'}));
        await waitFor(() => expect(state.mutations.role.mutateAsync).toHaveBeenCalledTimes(1));

        state.mutations.role.mutateAsync.mockResolvedValueOnce({});
        fireEvent.click(screen.getByRole('button', {name: 'admin.users.saveRole'}));
        await waitFor(() => expect(screen.getByText('admin.users.saved')).toBeTruthy());

        // Lock button
        fireEvent.click(screen.getByRole('button', {name: 'admin.users.lock'}));
        await waitFor(() => expect(state.mutations.lock.mutateAsync).toHaveBeenCalledWith(5));

        // Switch UserActivitySection to actor mode -> shows entityType · entityId
        fireEvent.click(screen.getByRole('button', {name: 'admin.users.activity.actor'}));
        expect(screen.getAllByText(/· 5/).length).toBeGreaterThan(0);

        // Locked user -> unlock button + empty activity
        state.auditQuery.data = {content: [], totalPages: 0, totalElements: 0};
        const uLocked = makeUser({id: 6, username: 'locked6', locked: true});
        rerender(
            <div>
                <UserAccountActions user={uLocked}/>
                <UserActivitySection user={uLocked}/>
            </div>,
        );
        fireEvent.click(screen.getByRole('button', {name: 'admin.users.unlock'}));
        await waitFor(() => expect(state.mutations.unlock.mutateAsync).toHaveBeenCalledWith(6));
        expect(screen.getByText('admin.users.activity.empty')).toBeTruthy();
    });
});
