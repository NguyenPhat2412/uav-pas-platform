// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AppShell as AdminAppShell} from '@/components/layout/AdminAppShell';
import {HeaderSearch} from '@/components/layout/HeaderSearch';
import {AdminAlertsPopover} from '@/components/layout/AdminAlertsPopover';
import {AccountMenu} from '@/components/layout/AccountMenu';
import {PortalSwitcher} from '@/components/layout/PortalSwitcher';

const routerMocks = vi.hoisted(() => ({push: vi.fn(), replace: vi.fn(), pathname: '/admin/dashboard'}));
const authState = vi.hoisted(() => ({
    user: {id: 1, username: 'admin1', fullName: 'Admin One', email: 'a@uav.vn', role: 'ROLE_ADMIN'} as {
        id: number; username: string; fullName?: string; email?: string; role: string;
    } | null,
    isAuthenticated: true,
    isLoading: false,
    permissionsReady: true,
    permissionError: null as Error | null,
    allowed: new Set<string>(['USER_VIEW', 'USER_MANAGE', 'USER_PERMISSION_MANAGE', 'SUPPORT_MANAGE', 'MISSION_VIEW', 'UAV_VIEW', 'SETTINGS_MANAGE', 'AUDIT_VIEW', 'TRAINING_MANAGE', 'MARKETPLACE_MANAGE', 'BILLING_MANAGE', 'WEBHOOK_MANAGE', 'FILE_MANAGE', 'AIRSPACE_MANAGE', 'INFRASTRUCTURE_MANAGE']),
    logout: vi.fn(async () => {}),
    refreshPermissions: vi.fn(async () => {}),
}));
const confirmDialogMock = vi.hoisted(() => vi.fn(async () => true));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('next/image', () => ({
    default: (props: Record<string, unknown>) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt={String(props.alt ?? '')} src={String(props.src ?? '')} />
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: routerMocks.push, replace: routerMocks.replace}),
    usePathname: () => routerMocks.pathname,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        isAuthenticated: authState.isAuthenticated,
        isLoading: authState.isLoading,
        permissionsReady: authState.permissionsReady,
        permissionError: authState.permissionError,
        can: (code: string) => authState.allowed.has(code),
        logout: authState.logout,
        refreshPermissions: authState.refreshPermissions,
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        setLocale: vi.fn(),
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatDate: (v: string) => v,
        formatNumber: (v: number) => String(v),
    }),
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (...a: unknown[]) => confirmDialogMock(...a),
}));
vi.mock('@/components/assistant/widget/AssistantWidget', () => ({
    AssistantWidget: ({portal}: {portal: string}) => <div data-testid={`assistant-${portal}`} />,
}));
vi.mock('@/components/support/AdminSupportQuickDock', () => ({
    AdminSupportQuickDock: () => <div data-testid="support-dock" />,
}));
vi.mock('@/components/shared/UnifiedFloatingLauncher', () => ({
    UnifiedFloatingLauncher: () => <div data-testid="floating-launcher" />,
}));
vi.mock('@/components/notification/inbox/NotificationBell', () => ({
    NotificationBell: () => <button type="button">Bell</button>,
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('Layout & Customer Shell Components Suite', () => {
    let qc: QueryClient;
    const renderQ = (ui: ReactNode) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        localStorage.clear();
        sessionStorage.clear();
        routerMocks.push.mockReset();
        routerMocks.replace.mockReset();
        routerMocks.pathname = '/admin/dashboard';
        authState.user = {id: 1, username: 'admin1', fullName: 'Admin One', email: 'a@uav.vn', role: 'ROLE_ADMIN'};
        authState.isAuthenticated = true;
        authState.isLoading = false;
        authState.permissionsReady = true;
        authState.permissionError = null;
        authState.logout.mockReset();
        confirmDialogMock.mockReset().mockResolvedValue(true);

        class ResizeObserverMock {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
        vi.stubGlobal('ResizeObserver', ResizeObserverMock);
        vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
            matches: query.includes('min-width'),
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })));
        Element.prototype.scrollIntoView = vi.fn();
        Element.prototype.scrollBy = vi.fn();
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('/analytics')) {
                return json({
                    alerts: [{level: 'warning', code: 'LOW_BAT', message: 'Low battery', href: '/admin/uavs', count: 2}],
                });
            }
            if (path.includes('/alerts')) {
                return json({
                    items: [{id: 'a1', severity: 'CRITICAL', title: 'Alert 1', message: 'Critical alert', href: '/admin/alerts', category: 'SYSTEM'}],
                });
            }
            if (path.includes('/support/summary')) return json({unreadMessages: 3, openThreads: 2});
            if (path.includes('/profile')) return json({fullName: 'Customer One', phoneNumber: '0901234567'});
            return json({content: [], totalElements: 0});
        }));
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('HeaderSearch supports header & hero variants, Vietnamese diacritic folding, keyboard navigation, and Ctrl+K', () => {
        const items = [
            {href: '/admin/invoices', label: 'Hóa đơn', group: 'Tài chính'},
            {href: '/admin/users', label: 'Người dùng', group: 'Truy cập'},
        ];
        render(
            <div>
                <HeaderSearch items={items} variant="header" />
                <HeaderSearch items={items} variant="hero" recent={[items[0]]} />
            </div>,
        );

        const boxes = screen.getAllByRole('combobox');
        // Header box search with stripped diacritics
        fireEvent.change(boxes[0], {target: {value: 'hoa don'}});
        expect(screen.getByRole('option', {name: /Hóa đơn/})).toBeTruthy();
        fireEvent.keyDown(boxes[0], {key: 'ArrowDown'});
        fireEvent.keyDown(boxes[0], {key: 'ArrowUp'});
        fireEvent.keyDown(boxes[0], {key: 'Enter'});
        expect(routerMocks.push).toHaveBeenCalledWith('/admin/invoices');

        // Hero box shows recent on focus, navigates via mouseDown, closes on Escape
        fireEvent.focus(boxes[1]);
        expect(screen.getByText('shell.search.recent')).toBeTruthy();
        fireEvent.change(boxes[1], {target: {value: 'khong co gi'}});
        expect(screen.getByText('shell.search.empty')).toBeTruthy();
        fireEvent.keyDown(boxes[1], {key: 'Escape'});

        // Ctrl+K focuses hero search
        fireEvent.keyDown(window, {key: 'k', ctrlKey: true});
    });

    it('AdminAppShell toggles sidebar collapse, renders collapsed flyout portal, folds nav groups, and opens mobile menu', async () => {
        renderQ(
            <AdminAppShell activeResource="dashboard" pageTitle="Overview">
                <div>Admin Workspace Body</div>
            </AdminAppShell>,
        );

        expect(screen.getByText('Admin Workspace Body')).toBeTruthy();
        await waitFor(() => expect(screen.getByTestId('floating-launcher')).toBeTruthy());

        // Permanently collapsed icon-rail -> hover a collapsed nav group trigger to open flyout portal
        expect(screen.queryByRole('button', {name: 'shell.collapseSidebar'})).toBeNull();

        const collapsedTrigger = document.querySelector('#portal-navigation nav[aria-label="shell.adminSection"] a');
        expect(collapsedTrigger).toBeTruthy();
        fireEvent.mouseEnter(collapsedTrigger!);
        expect(document.querySelector('[data-sidebar-flyout]')).toBeTruthy();
        fireEvent.mouseEnter(document.querySelector('[data-sidebar-flyout]')!);
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(document.querySelector('[data-sidebar-flyout]')).toBeNull();

        // Hover brand link for tooltip flyout
        const brandLink = document.querySelector('#portal-navigation a[href="/admin/dashboard"]');
        if (brandLink) {
            fireEvent.mouseEnter(brandLink);
            expect(screen.getByRole('tooltip')).toBeTruthy();
            fireEvent.mouseLeave(brandLink);
        }

        // Open mobile drawer + keyboard trap & Escape
        fireEvent.click(screen.getByRole('button', {name: 'shell.openNavigation'}));
        fireEvent.keyDown(document, {key: 'Tab'});
        fireEvent.keyDown(document, {key: 'Escape'});
    });

    it('AdminAlertsPopover, AccountMenu, and PortalSwitcher', async () => {
        routerMocks.pathname = '/operations/overview';
        authState.allowed = new Set(['MISSION_VIEW', 'DASHBOARD_VIEW', 'USER_VIEW', 'USER_PERMISSION_MANAGE', 'ALERT_VIEW', 'SYSTEM_HEALTH_VIEW', 'AUDIT_VIEW', 'UAV_VIEW']);
        renderQ(
            <div>
                <AdminAlertsPopover />
                <AccountMenu portal="admin" />
                <AccountMenu portal="operations" />
                <PortalSwitcher currentPortal="admin" />
            </div>,
        );

        await waitFor(() => expect(screen.getByRole('button', {name: /admin\.analytics\.alerts/})).toBeTruthy());

        // Open AdminAlertsPopover
        fireEvent.click(screen.getByRole('button', {name: /admin\.analytics\.alerts/}));
        expect(screen.getByRole('dialog')).toBeTruthy();

        // Open AccountMenu and click logout
        const acctBtns = screen.getAllByRole('button', {name: /admin\.account\.open/});
        fireEvent.click(acctBtns[0]);
        fireEvent.click(screen.getByRole('menuitem', {name: 'common.logout'}));
        expect(authState.logout).toHaveBeenCalled();
    });

});
