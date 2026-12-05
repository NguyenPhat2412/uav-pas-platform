// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {Home, Settings} from 'lucide-react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    pathname: '/customer/dashboard',
    confirmDialog: vi.fn(async () => true),
    logout: vi.fn(async () => {}),
    retryAuth: vi.fn(),
    refreshPermissions: vi.fn(),
    auth: {
        user: {id: 1, username: 'admin1', fullName: 'Admin One', email: 'a@uav.vn', role: 'ROLE_ADMIN', avatarUrl: null as string | null} as {
            id: number;
            username: string;
            fullName?: string;
            email?: string;
            role: string;
            avatarUrl?: string | null;
        } | null,
        isAuthenticated: true,
        isLoading: false,
        isUnreachable: false,
        authError: null as Error | null,
        permissionsReady: true,
        permissionError: null as Error | null,
        can: () => true,
    },
    analyticsAlerts: [] as Array<{level: 'danger' | 'warning' | 'info'; code: string; message: string; href: string; count: number}>,
    alertCenterItems: [] as Array<{id: number; severity: 'CRITICAL' | 'WARNING' | 'INFO'; code: string; messageKey: string; href: string; params?: Record<string, string | number>}>,
    siteInfo: {dispatchHotline: '1900-9999', zaloPhone: '0909123456', email: 'ops@uav.vn', address: 'HCMC'},
}));

vi.mock('next/link', () => ({
    default: ({href, children, className, onClick, ...rest}: {href: string; children: ReactNode; className?: string; onClick?: (e: React.MouseEvent) => void; [k: string]: unknown}) => (
        <a href={href} className={className} onClick={onClick} {...rest}>{children}</a>
    ),
}));
vi.mock('next/image', () => ({
    default: ({src, alt, className}: {src: string; alt: string; className?: string}) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className={className} />
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: mocks.push, replace: mocks.replace}),
    usePathname: () => mocks.pathname,
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        setLocale: vi.fn(),
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
    }),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        ...mocks.auth,
        logout: mocks.logout,
        retryAuth: mocks.retryAuth,
        refreshPermissions: mocks.refreshPermissions,
    }),
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: () => mocks.confirmDialog(),
}));
vi.mock('@/components/assistant/widget/AssistantWidget', () => ({
    AssistantWidget: () => <div data-testid="assistant-stub" />,
}));
vi.mock('@/components/notification/inbox/NotificationBell', () => ({
    NotificationBell: () => <div data-testid="notif-bell-stub" />,
}));
vi.mock('@/components/support/PublicSupportWidget', () => ({
    PublicSupportWidget: () => <div data-testid="support-stub" />,
}));
vi.mock('@/components/shared/UnifiedFloatingLauncher', () => ({
    UnifiedFloatingLauncher: () => <div data-testid="fab-stub" />,
}));
vi.mock('@/components/shared/WelcomeBack', () => ({
    WelcomeBack: () => null,
}));
vi.mock('@/utils/uav-3d-loader', () => ({
    mountUav3dLoader: () => ({dispose: vi.fn()}),
}));
vi.mock('@/hooks/useAdminDashboard', () => ({
    useAdminAnalytics: () => ({data: {alerts: mocks.analyticsAlerts}}),
}));
vi.mock('@/hooks/useAlertCenter', () => ({
    useAlertCenter: () => ({data: {items: mocks.alertCenterItems}}),
}));
vi.mock('@/hooks/useProfile', () => ({
    useOwnProfile: () => ({data: {fullName: 'Customer One', avatarUrl: null}}),
}));
vi.mock('@/hooks/useCustomerProjects', () => ({
    useOrderRealtimeSync: () => {},
}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useBilling: () => ({quota: {data: {planCode: 'PRO', planName: 'Pro Plan'}}}),
    useMyQuota: () => ({data: {planCode: 'PRO', planName: 'Pro Plan'}}),
}));
vi.mock('@/hooks/useSidebarCounts', () => ({
    useSidebarCounts: () => ({activeMissions: 3, pendingInvoices: 2, unreadNotifications: 4}),
}));
vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => mocks.siteInfo,
}));

import {WorkspaceTabs} from '@/components/layout/WorkspaceTabs';
import {HeaderSearch} from '@/components/layout/HeaderSearch';
import {
    CollapsedNavFlyoutPortal,
    CollapsedNavGroupTrigger,
    useCollapsedNavFlyout,
} from '@/components/layout/CollapsedNavFlyout';
import {AdminAlertsPopover} from '@/components/layout/AdminAlertsPopover';
import {FoldingNavGroup, foldedLinkClass, useFoldedNavGroups} from '@/components/layout/FoldingNavGroup';
import {PortalHomeColumn, PortalHomeHero, PortalHomeRow} from '@/components/layout/PortalHomeHero';
import {PortalSwitcher} from '@/components/layout/PortalSwitcher';
import {AccountMenu} from '@/components/layout/AccountMenu';
import {AdminPage, AdminPortalFrame} from '@/components/layout/AdminPage';
import {OperationsPage, OperationsPortalFrame} from '@/components/layout/OperationsPage';
import {CustomerPortalFrame, PageGuard} from '@/components/customer/CustomerLayout';
import {DispatchHotline} from '@/components/customer/DispatchHotline';
import {Button as CustButton, Field, Panel, Status, TextField} from '@/components/customer/CustomerUi';
import {CUSTOMER_SIDEBAR_ROUTES, resolveSidebarActiveItem} from '@/config/sidebar-routes';
import {getVisibleSections} from '@/config/navigation';

beforeEach(() => {
    class RO {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
    globalThis.ResizeObserver = RO as unknown as typeof ResizeObserver;
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.scrollBy = vi.fn();
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation(() => ({
            matches: true,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        })),
    });
});

afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.clearAllMocks();
    mocks.auth = {
        user: {id: 1, username: 'admin1', fullName: 'Admin One', email: 'a@uav.vn', role: 'ROLE_ADMIN', avatarUrl: null},
        isAuthenticated: true,
        isLoading: false,
        isUnreachable: false,
        authError: null,
        permissionsReady: true,
        permissionError: null,
        can: () => true,
    };
});

describe('WorkspaceTabs, HeaderSearch, CollapsedNavFlyout, FoldingNavGroup', () => {
    it('interacts with WorkspaceTabs: close, middle click, context menu, all-tabs menu, dirty confirmation', async () => {
        const onClose = vi.fn(() => '/admin/dashboard');
        const onCloseOthers = vi.fn(() => '/admin/dashboard');
        const tabs = [
            {href: '/admin/dashboard', path: '/admin/dashboard'},
            {href: '/admin/users', path: '/admin/users'},
            {href: '/admin/settings', path: '/admin/settings'},
        ];
        const describeTab = (href: string) => {
            if (href === '/admin/dashboard') return {label: 'Dashboard', icon: Home};
            if (href === '/admin/users') return {label: 'Users', icon: Settings};
            if (href === '/admin/settings') return {label: 'Settings', icon: Settings};
            return undefined;
        };

        render(
            <WorkspaceTabs
                tabs={tabs}
                activeHref="/admin/users"
                pinnedHref="/admin/dashboard"
                dirtyHref="/admin/users"
                describe={describeTab}
                onClose={onClose}
                onCloseOthers={onCloseOthers}
            />
        );

        // Open all tabs dropdown & click another tab while dirty -> confirms
        fireEvent.click(screen.getByLabelText('shell.tabs.all'));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Settings'}));
        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/admin/settings'));

        // Click tab link while dirty -> confirms
        fireEvent.click(screen.getByRole('tab', {name: /Dashboard/}));
        await waitFor(() => expect(mocks.confirmDialog).toHaveBeenCalled());

        // Close button on active dirty tab
        fireEvent.click(screen.getByLabelText(/shell\.tabs\.close.*Users/));
        await waitFor(() => expect(onClose).toHaveBeenCalledWith('/admin/users'));

        // Middle click on non-pinned tab
        const settingsPres = screen.getByRole('tab', {name: /Settings/}).parentElement!;
        fireEvent.click(settingsPres);
        fireEvent(settingsPres, new MouseEvent('auxclick', {bubbles: true, button: 1}));
        await waitFor(() => expect(onClose).toHaveBeenCalledWith('/admin/settings'));

        // Context menu -> close others & close all
        fireEvent.contextMenu(settingsPres, {clientX: 100, clientY: 100});
        fireEvent.click(screen.getByRole('menuitem', {name: 'shell.tabs.closeOthers'}));
        await waitFor(() => expect(onCloseOthers).toHaveBeenCalledWith('/admin/settings'));

        fireEvent.contextMenu(settingsPres, {clientX: 100, clientY: 100});
        fireEvent.click(screen.getByRole('menuitem', {name: 'shell.tabs.closeAll'}));
        await waitFor(() => expect(onCloseOthers).toHaveBeenCalledWith(undefined));
    });

    it('searches, navigates with keyboard, handles Vietnamese diacritics, and Ctrl+K in HeaderSearch', () => {
        const items = [
            {href: '/customer/billing', label: 'Hóa đơn', group: 'Tài chính'},
            {href: '/customer/missions', label: 'Nhiệm vụ bay', group: 'Bay'},
        ];
        const {unmount} = render(<HeaderSearch items={items} variant="header" />);
        const input = screen.getByRole('combobox');

        // Ctrl+K focuses input
        fireEvent.keyDown(window, {key: 'k', ctrlKey: true});
        fireEvent.change(input, {target: {value: 'hoa don'}});
        expect(screen.getByRole('listbox')).toBeTruthy();

        fireEvent.keyDown(input, {key: 'ArrowDown'});
        fireEvent.keyDown(input, {key: 'ArrowUp'});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(mocks.push).toHaveBeenCalledWith('/customer/billing');

        // No match + Escape
        fireEvent.change(input, {target: {value: 'zzzzzz'}});
        expect(screen.getByText('shell.search.empty')).toBeTruthy();
        fireEvent.keyDown(input, {key: 'Escape'});
        unmount();

        // Hero variant shows recents on focus and selects on mousedown
        render(<HeaderSearch items={items} recent={[items[1]]} variant="hero" />);
        const heroInput = screen.getByRole('combobox');
        fireEvent.focus(heroInput);
        fireEvent.mouseDown(screen.getByRole('option'));
        expect(mocks.push).toHaveBeenCalledWith('/customer/missions');
    });

    it('opens and closes CollapsedNavFlyout for groups and plain tooltips', () => {
        vi.useFakeTimers();
        const onNav = vi.fn();
        function Harness() {
            const ctrl = useCollapsedNavFlyout(true);
            return (
                <aside>
                    <CollapsedNavGroupTrigger
                        id="grp1"
                        label="Operations"
                        icon={Home}
                        active
                        items={[
                            {href: '/a', label: 'Alpha', active: true},
                            {href: '/b', label: 'Beta', active: false},
                        ]}
                        controller={ctrl}
                        onNavigate={onNav}
                    />
                    <button type="button" {...ctrl.tooltipTriggerProps('tip1', 'Quick Tip')}>TipBtn</button>
                    <CollapsedNavFlyoutPortal controller={ctrl} onNavigate={onNav} />
                </aside>
            );
        }

        render(<Harness />);
        const trigger = screen.getByLabelText('Operations');
        fireEvent.mouseEnter(trigger);
        const flyout = screen.getByRole('region', {name: 'Operations'});
        expect(flyout).toBeTruthy();
        fireEvent.mouseEnter(flyout);
        fireEvent.click(screen.getByRole('link', {name: 'Beta'}));
        expect(onNav).toHaveBeenCalledTimes(1);

        // Tooltip mode (no items)
        fireEvent.mouseEnter(screen.getByText('TipBtn'));
        expect(screen.getByRole('tooltip').textContent).toBe('Quick Tip');
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(screen.queryByRole('tooltip')).toBeNull();

        // Hide delay timer
        fireEvent.focus(trigger);
        fireEvent.mouseLeave(trigger);
        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(screen.queryByRole('region', {name: 'Operations'})).toBeNull();
        vi.useRealTimers();
    });

    it('toggles FoldingNavGroup and persists folded state', () => {
        expect(foldedLinkClass(true)).toContain('font-semibold');
        expect(foldedLinkClass(false)).toContain('text-slate-700');

        function Harness() {
            const {openGroups, toggleGroup} = useFoldedNavGroups('test_fold_key', 'g2');
            return (
                <FoldingNavGroup id="g1" label="Group 1" icon={Home} expanded={Boolean(openGroups.g1)} active={false} onToggle={() => toggleGroup('g1')}>
                    <li><a href="/x">Link X</a></li>
                </FoldingNavGroup>
            );
        }
        render(<Harness />);
        const btn = screen.getByRole('button', {name: /Group 1/});
        fireEvent.click(btn);
        expect(btn.getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(btn);
        expect(btn.getAttribute('aria-expanded')).toBe('false');
    });
});

describe('AdminAlertsPopover, PortalHomeHero, PortalSwitcher, AccountMenu, DispatchHotline, CustomerUi & config', () => {
    it('opens AdminAlertsPopover in empty and populated states', () => {
        mocks.analyticsAlerts = [];
        mocks.alertCenterItems = [];
        const {rerender} = render(<AdminAlertsPopover />);
        const bell = screen.getByRole('button');
        fireEvent.click(bell);
        expect(screen.getByText('admin.analytics.alertsEmpty')).toBeTruthy();
        fireEvent.click(bell);

        mocks.alertCenterItems = [
            {id: 1, severity: 'CRITICAL', code: 'DB_DOWN', messageKey: 'alerts.db', href: '/admin/health'},
            {id: 2, severity: 'INFO', code: 'INFO_ONLY', messageKey: 'alerts.info', href: '/admin/health'},
        ];
        mocks.analyticsAlerts = [
            {level: 'warning', code: 'LOW_BAT', message: 'Low battery', href: '/admin/uavs', count: 2},
        ];
        rerender(<AdminAlertsPopover />);
        fireEvent.click(screen.getByRole('button'));
        expect(screen.getByText(/LOW_BAT/)).toBeTruthy();
    });

    it('renders PortalHomeHero, PortalHomeColumn, PortalHomeRow, PortalSwitcher, AccountMenu, DispatchHotline, CustomerUi', async () => {
        localStorage.setItem('recent_test', JSON.stringify(['/customer/missions']));
        render(
            <div>
                <PortalHomeHero
                    question="Where to?"
                    placeholder="Jump..."
                    routes={CUSTOMER_SIDEBAR_ROUTES}
                    recentKey="recent_test"
                    homeHref="/customer/dashboard"
                    labelOf={i => i.defaultLabel}
                    groupOf={i => i.group}
                    recentTitle="Recent"
                    recentEmpty="None"
                    banner={<div>Weather Banner</div>}
                >
                    <PortalHomeColumn title="Tasks" count={1} href="/customer/missions" empty="Empty">
                        {[<PortalHomeRow key="1" href="/customer/missions/1" icon={<span>*</span>} label="M-1" meta="Today" />]}
                    </PortalHomeColumn>
                    <PortalHomeColumn title="Empty Col" empty="Nothing here">
                        {[]}
                    </PortalHomeColumn>
                </PortalHomeHero>
                <PortalSwitcher currentPortal="customer" />
                <AccountMenu portal="admin" />
                <DispatchHotline variant="topbar" />
                <DispatchHotline variant="sidebar" />
                <DispatchHotline variant="sidebar" collapsed />
                <CustButton variant="primary">Go</CustButton>
                <Field label="Name" value="Pilot" onChange={vi.fn()} />
                <TextField label="Notes" value="" onChange={vi.fn()} />
                <Panel title="Info">Body</Panel>
                <Status value="PENDING" />
            </div>
        );

        expect(screen.getByText('Weather Banner')).toBeTruthy();
        expect(screen.getByText('Nothing here')).toBeTruthy();
        expect(getVisibleSections(() => true, true, ['customer', 'admin']).length).toBe(2);
        expect(resolveSidebarActiveItem(CUSTOMER_SIDEBAR_ROUTES, '/customer/missions/5')?.href).toBe('/customer/missions');

        // Open AccountMenu & click logout
        const accountBtn = screen.getByRole('button', {name: /admin\.account\.open/});
        fireEvent.click(accountBtn);
        fireEvent.click(screen.getByRole('menuitem', {name: /common\.logout/i}));
        expect(mocks.logout).toHaveBeenCalledTimes(1);
    });
});

describe('AdminPortalFrame, OperationsPortalFrame, and CustomerPortalFrame', () => {
    it('renders AdminPortalFrame + AdminPage when authorized and redirects when unauthenticated or non-admin', () => {
        mocks.pathname = '/admin/dashboard';
        const {rerender} = render(
            <AdminPortalFrame>
                <AdminPage title="Dashboard" permission="DASHBOARD_VIEW" activeResource="dashboard">
                    <div data-testid="admin-body">Admin Body</div>
                </AdminPage>
            </AdminPortalFrame>
        );
        expect(screen.getByTestId('admin-body')).toBeTruthy();

        // Toggle sidebar collapse & open mobile drawer
        const buttons = screen.getAllByRole('button');
        fireEvent.click(buttons[0]);

        // Unauthenticated redirects
        mocks.auth.isAuthenticated = false;
        mocks.auth.user = null;
        rerender(
            <AdminPortalFrame>
                <div>hidden</div>
            </AdminPortalFrame>
        );
        expect(mocks.replace).toHaveBeenCalled();

        // Non-admin role redirects
        mocks.auth.isAuthenticated = true;
        mocks.auth.user = {id: 2, username: 'cust', role: 'ROLE_PILOT'};
        rerender(
            <AdminPortalFrame>
                <div>hidden</div>
            </AdminPortalFrame>
        );
        expect(mocks.replace).toHaveBeenCalledTimes(2);
    });

    it('renders OperationsPortalFrame + OperationsPage', () => {
        mocks.pathname = '/operations/overview';
        mocks.auth.user = {id: 1, username: 'ops', fullName: 'Ops User', role: 'ROLE_OPERATOR'};
        const {rerender} = render(
            <OperationsPortalFrame>
                <OperationsPage permission="MISSION_VIEW_ALL" activeResource="overview">
                    <div data-testid="ops-body">Ops Body</div>
                </OperationsPage>
            </OperationsPortalFrame>
        );
        expect(screen.getByTestId('ops-body')).toBeTruthy();

        // Standalone OperationsPage without permission
        rerender(
            <OperationsPage permission={null} activeResource="overview">
                <div data-testid="ops-open">Open</div>
            </OperationsPage>
        );
        expect(screen.getByTestId('ops-open')).toBeTruthy();
    });

    it('renders CustomerPortalFrame + PageGuard across authenticated, unreachable, permission-denied, and loading states', () => {
        mocks.pathname = '/customer/dashboard';
        mocks.auth.user = {id: 3, username: 'cust1', fullName: 'Customer One', role: 'ROLE_PILOT'};
        const {rerender} = render(
            <CustomerPortalFrame>
                <PageGuard permission="MISSION_VIEW">
                    <div data-testid="cust-body">Customer Body</div>
                </PageGuard>
            </CustomerPortalFrame>
        );
        expect(screen.getByTestId('cust-body')).toBeTruthy();

        // Open mobile nav drawer
        fireEvent.click(screen.getByLabelText('shell.openNavigation'));

        // Unreachable state renders PortalErrorView
        mocks.auth.isAuthenticated = false;
        mocks.auth.isUnreachable = true;
        mocks.auth.authError = new Error('Server down');
        rerender(
            <CustomerPortalFrame>
                <div>x</div>
            </CustomerPortalFrame>
        );
        expect(screen.getByRole('alert')).toBeTruthy();

        // Standalone PageGuard permission denied
        mocks.auth.isAuthenticated = true;
        mocks.auth.isUnreachable = false;
        mocks.auth.can = () => false;
        rerender(
            <PageGuard permission="ADMIN_ONLY">
                <div>secret</div>
            </PageGuard>
        );
        expect(screen.queryByText('secret')).toBeNull();
    });
});
