// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AccessHub} from '@/components/access/AccessHub';
import {AccessControl, PermissionEditor, TemplateEditor} from '@/components/access/PermissionEditor';
import {RoleMatrix} from '@/components/access/RoleMatrix';
import type {User} from '@/types/admin';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_VIEW', 'USER_PERMISSION_MANAGE']),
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
        t: (key: string, params?: Record<string, string | number>) => {
            if (!params) return key;
            return `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}`;
        },
        locale: 'vi',
        formatDate: (v: string) => v,
        formatNumber: (v: number) => String(v),
    }),
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (msg: string) => confirmMock(msg),
}));
vi.mock('@/components/user/Users', () => ({
    Users: ({onSelect}: {onSelect?: (u: User) => void}) => (
        <button
            type="button"
            onClick={() => onSelect?.({id: 55, username: 'pilot_suspended', role: 'ROLE_PILOT', status: 'SUSPENDED'} as User)}
        >
            Pick pilot_suspended
        </button>
    ),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const PERMISSIONS = [
    {code: 'USER_VIEW', description: 'View users'},
    {code: 'MISSION_VIEW', description: 'View missions'},
    {code: 'MISSION_DELETE', description: 'Delete missions'},
];

const TEMPLATES = [
    {role: 'ROLE_ADMIN', name: 'Admin', permissions: ['USER_VIEW', 'MISSION_VIEW', 'MISSION_DELETE']},
    {role: 'ROLE_PILOT', name: 'Pilot', permissions: ['MISSION_VIEW']},
];

describe('RBAC components (AccessHub, AccessControl, PermissionEditor, TemplateEditor, RoleMatrix)', () => {
    let qc: QueryClient;

    const renderWithQuery = (ui: ReactNode) =>
        render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

    beforeEach(() => {
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_VIEW', 'USER_PERMISSION_MANAGE']);
        confirmMock.mockReset().mockResolvedValue(true);
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-rbac';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('AccessControl blocks user picker when USER_VIEW is missing and shows warning alert', () => {
        authState.allowed = new Set(['USER_PERMISSION_MANAGE']);
        renderWithQuery(<AccessControl />);
        expect(screen.getByText('admin.access.needUserRead')).toBeTruthy();
        expect(screen.queryByRole('button', {name: 'Pick pilot_suspended'})).toBeNull();
    });

    it('PermissionEditor shows inactive warning, saves overrides with partial-failure preservation, and reloads', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/permissions')) return json(PERMISSIONS);
            if (path.endsWith('/role-templates')) return json(TEMPLATES);
            if (path.endsWith('/permissions/users/55')) return json([{code: 'USER_VIEW', granted: false}]);
            if (path.includes('MISSION_DELETE') && init.method === 'PUT') {
                return json({message: 'Cannot grant delete'}, 403);
            }
            return json({ok: true});
        }));

        renderWithQuery(<AccessControl />);
        fireEvent.click(screen.getByRole('button', {name: 'Pick pilot_suspended'}));

        await waitFor(() => expect(screen.getByText('admin.access.effectiveMatrix')).toBeTruthy());
        // Inactive user warning rendered
        expect(screen.getByText(/admin\.access\.inactiveWarning/)).toBeTruthy();

        const userViewSelect = screen.getByLabelText(/USER_VIEW/);
        const missionDeleteSelect = screen.getByLabelText(/MISSION_DELETE/);

        fireEvent.change(userViewSelect, {target: {value: 'true'}});
        fireEvent.change(missionDeleteSelect, {target: {value: 'true'}});
        expect(screen.getByRole('status').textContent).toContain('count=2');

        fireEvent.click(screen.getByRole('button', {name: 'admin.access.reviewAndSave'}));

        await waitFor(() => {
            expect(screen.getByText(/admin\.access\.saved:codes=USER_VIEW/)).toBeTruthy();
            expect(screen.getByText(/admin\.access\.failedItem:code=MISSION_DELETE/)).toBeTruthy();
        });

        fireEvent.click(screen.getByRole('button', {name: 'admin.access.reloadActual'}));
        await waitFor(() => expect(screen.queryByText(/admin\.access\.saved/)).toBeNull());

        // Leaving returns to user picker after confirm
        fireEvent.click(screen.getByRole('button', {name: 'admin.access.chooseOtherUser'}));
        await waitFor(() => expect(screen.getByRole('button', {name: 'Pick pilot_suspended'})).toBeTruthy());
    });

    it('TemplateEditor switches roles, saves changes, and handles empty templates state', async () => {
        let emptyTemplates = false;
        const putCalls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            const path = new URL(url).pathname;
            if (init.method === 'PUT') {
                putCalls.push(url);
                return json({ok: true});
            }
            if (path.endsWith('/permissions')) return json(PERMISSIONS);
            if (path.endsWith('/role-templates')) return json(emptyTemplates ? [] : TEMPLATES);
            return json({});
        }));

        renderWithQuery(<TemplateEditor />);
        await waitFor(() => expect(screen.getByText('admin.access.rolePermissions')).toBeTruthy());

        // Switch template to ROLE_PILOT
        const roleSelect = screen.getByLabelText('admin.access.roleTemplate');
        fireEvent.change(roleSelect, {target: {value: 'ROLE_PILOT'}});
        await waitFor(() => expect((roleSelect as HTMLSelectElement).value).toBe('ROLE_PILOT'));

        // Grant USER_VIEW on ROLE_PILOT and save
        fireEvent.change(screen.getByLabelText(/USER_VIEW/), {target: {value: 'true'}});
        fireEvent.click(screen.getByRole('button', {name: 'admin.access.reviewAndSave'}));
        await waitFor(() => expect(putCalls.some(u => u.includes('ROLE_PILOT') && u.includes('USER_VIEW'))).toBe(true));

        // Empty templates fallback
        cleanup();
        emptyTemplates = true;
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        renderWithQuery(<TemplateEditor />);
        await waitFor(() => expect(screen.getByText('admin.access.noTemplates')).toBeTruthy());
    });

    it('RoleMatrix toggles permissions, saves via role-templates API, switches view, filters, and renders error state', async () => {
        let failApi = false;
        const putCalls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            if (failApi) return json({message: 'Access service down'}, 500);
            const url = String(input);
            const path = new URL(url).pathname;
            if (init?.method === 'PUT') {
                putCalls.push(url);
                return new Response(null, {status: 204});
            }
            if (path.endsWith('/permissions')) return json(PERMISSIONS);
            if (path.endsWith('/role-templates')) return json(TEMPLATES);
            return json([]);
        }));

        renderWithQuery(<AccessHub tab="matrix" />);
        await waitFor(() => expect(screen.getByText('Xem người dùng')).toBeTruthy());

        // Toggle USER_VIEW for ROLE_PILOT and save
        const pilotCheckbox = screen.getByRole('checkbox', {name: /Xem người dùng — Khách hàng \/ Phi công/});
        fireEvent.click(pilotCheckbox);
        fireEvent.click(screen.getByRole('button', {name: /Lưu \(1\)/}));
        await waitFor(() => expect(putCalls.some(u => u.includes('ROLE_PILOT') && u.includes('USER_VIEW'))).toBe(true));

        // Switch to "Theo vai trò" view and back
        fireEvent.click(screen.getByRole('tab', {name: 'Theo vai trò'}));
        expect(screen.getByRole('tab', {name: 'Theo vai trò'}).getAttribute('aria-selected')).toBe('true');
        fireEvent.click(screen.getByRole('tab', {name: 'Ma trận'}));

        // Filter to non-matching keyword shows empty state
        fireEvent.change(screen.getByPlaceholderText('admin.access.matrix.search'), {target: {value: 'NONEXISTENT_PERM'}});
        expect(screen.getByText('admin.access.matrix.empty')).toBeTruthy();

        // Error state when permissions API fails
        cleanup();
        failApi = true;
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        renderWithQuery(<RoleMatrix />);
        await waitFor(() => expect(screen.getByText(/Access service down/)).toBeTruthy());
    });

    it('PermissionEditor renders direct target cleanly and discards unsaved draft', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/permissions')) return json(PERMISSIONS);
            if (path.endsWith('/role-templates')) return json(TEMPLATES);
            if (path.endsWith('/permissions/users/7')) return json([]);
            return json([]);
        }));

        renderWithQuery(<PermissionEditor target={{id: 7, username: 'active_op', role: 'ROLE_PILOT', status: 'ACTIVE'} as User} />);
        await waitFor(() => expect(screen.getByLabelText(/USER_VIEW/)).toBeTruthy());

        fireEvent.change(screen.getByLabelText(/USER_VIEW/), {target: {value: 'true'}});
        expect(screen.getByRole('status').textContent).toContain('count=1');

        fireEvent.click(screen.getByRole('button', {name: 'admin.access.discardChanges'}));
        expect(screen.getByRole('status').textContent).toContain('count=0');
    });
});
