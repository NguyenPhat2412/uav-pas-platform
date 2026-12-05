// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {LayoutDashboard, Plane, Users} from 'lucide-react';
import {confirmDialog} from '@/providers/ConfirmContext';
import {WorkspaceTabs} from '@/components/layout/WorkspaceTabs';
import {HeaderSearch} from '@/components/layout/HeaderSearch';
import {AppShell, OperationsShellHost} from '@/components/layout/AppShell';
import {AppShell as AdminAppShell} from '@/components/layout/AdminAppShell';
import {AdminAlertsPopover} from '@/components/layout/AdminAlertsPopover';
import {AdminPage, AdminPortalFrame} from '@/components/layout/AdminPage';
import {PortalHomeColumn, PortalHomeHero, PortalHomeRow} from '@/components/layout/PortalHomeHero';
import {PortalSwitcher} from '@/components/layout/PortalSwitcher';
import {AccountMenu} from '@/components/layout/AccountMenu';
import {SectionHeading} from '@/components/layout/PageHeader';
import {OPERATIONS_SIDEBAR_ROUTES} from '@/config/sidebar-routes';
import {useAdminAnalytics} from '@/hooks/useAdminDashboard';
import {useAlertCenter} from '@/hooks/useAlertCenter';
import {useMyQuota} from '@/hooks/useUserQuota';

const pushMock = vi.fn();
const replaceMock = vi.fn();
const logoutMock = vi.fn();
let currentPathname = '/operations/overview';
let authState = {
    user: {id: 1, fullName: 'Admin Ops', username: 'admin', email: 'admin@uav.vn', role: 'ROLE_ADMIN', avatarUrl: null as string | null} as {
        id: number; fullName: string; username: string; email: string; role: string; avatarUrl: string | null;
    } | null,
    isAuthenticated: true,
    isLoading: false,
    permissionsReady: true,
    perms: new Set<string>(['DASHBOARD_VIEW', 'MISSION_VIEW', 'MISSION_VIEW_ALL', 'UAV_VIEW', 'USER_PERMISSION_MANAGE']),
};

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: pushMock, replace: replaceMock}),
    usePathname: () => currentPathname,
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode; scroll?: boolean } & Record<string, unknown>) => {
        const safe = {...rest};
        delete safe.scroll;
        return <a href={href} {...safe}>{children}</a>;
    },
}));

vi.mock('next/image', () => ({
    // eslint-disable-next-line @next/next/no-img-element
    default: ({alt, ...rest}: { alt: string } & Record<string, unknown>) => <img alt={alt} {...rest}/>,
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        isAuthenticated: authState.isAuthenticated,
        isLoading: authState.isLoading,
        permissionsReady: authState.permissionsReady,
        can: (c: string) => authState.perms.has(c),
        logout: logoutMock,
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (key: string) => key, locale: 'vi', setLocale: vi.fn(), toggleLocale: vi.fn()}),
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(),
}));

vi.mock('@/components/assistant/widget/AssistantWidget', () => ({
    AssistantWidget: () => <div data-testid="assistant-widget"/>,
}));

vi.mock('@/components/support/OperationsSupportQuickDock', () => ({
    OperationsSupportQuickDock: () => <div data-testid="support-dock"/>,
}));

vi.mock('@/components/shared/UnifiedFloatingLauncher', () => ({
    UnifiedFloatingLauncher: () => <div data-testid="floating-launcher"/>,
}));

vi.mock('@/components/notification/inbox/NotificationBell', () => ({
    NotificationBell: () => <button type="button" data-testid="notif-bell">Bell</button>,
}));

vi.mock('@/components/shared/WelcomeBack', () => ({
    WelcomeBack: () => null,
}));

vi.mock('@/hooks/useAdminDashboard', () => ({
    useAdminAnalytics: vi.fn(),
}));

vi.mock('@/hooks/useAlertCenter', () => ({
    useAlertCenter: vi.fn(),
}));

vi.mock('@/hooks/useAlertMessage', () => ({
    useAlertMessage: () => (item: { messageKey: string }) => `Alert:${item.messageKey}`,
}));

vi.mock('@/hooks/useUserQuota', () => ({
    useMyQuota: vi.fn(),
}));

class MockResizeObserver {
    cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
}

describe('LayoutSuite', () => {
    beforeEach(() => {
        localStorage.clear();
        pushMock.mockReset();
        replaceMock.mockReset();
        logoutMock.mockReset();
        currentPathname = '/operations/overview';
        authState = {
            user: {id: 1, fullName: 'Admin Ops', username: 'admin', email: 'admin@uav.vn', role: 'ROLE_ADMIN', avatarUrl: null},
            isAuthenticated: true,
            isLoading: false,
            permissionsReady: true,
            perms: new Set(['DASHBOARD_VIEW', 'MISSION_VIEW', 'MISSION_VIEW_ALL', 'UAV_VIEW', 'USER_PERMISSION_MANAGE']),
        };
        vi.stubGlobal('ResizeObserver', MockResizeObserver);
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: vi.fn().mockReturnValue({matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn()}),
        });
        Element.prototype.scrollIntoView = vi.fn();
        HTMLElement.prototype.scrollBy = vi.fn();
        vi.mocked(confirmDialog).mockResolvedValue(true);
        vi.mocked(useAdminAnalytics).mockReturnValue({
            data: {alerts: [{level: 'warning', code: 'LOW_BAT', message: 'Low battery', href: '/admin/uavs', count: 2}]},
        } as never);
        vi.mocked(useAlertCenter).mockReturnValue({
            data: {items: [{id: 'c1', severity: 'CRITICAL', messageKey: 'fleet.down', href: '/admin/alerts'}]},
        } as never);
        vi.mocked(useMyQuota).mockReturnValue({data: {planCode: 'FREE', allowSarAi: false}, isPending: false} as never);
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it('exercises WorkspaceTabs switching, dirty confirmation, middle click, context menu, and all-tabs dropdown', async () => {
        const onClose = vi.fn(() => '/admin/dashboard');
        const onCloseOthers = vi.fn(() => '/admin/dashboard');
        const tabs = [
            {href: '/admin/dashboard', path: '/admin/dashboard'},
            {href: '/admin/users', path: '/admin/users'},
            {href: '/admin/uavs', path: '/admin/uavs'},
        ];
        const describeTab = (href: string) => {
            if (href === '/admin/dashboard') return {label: 'Dashboard', icon: LayoutDashboard};
            if (href === '/admin/users') return {label: 'Users', icon: Users};
            if (href === '/admin/uavs') return {label: 'UAVs', icon: Plane};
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
            />,
        );

        // Click another tab when active is dirty -> asks confirmDialog -> pushes
        fireEvent.click(screen.getByRole('tab', {name: 'Dashboard'}));
        await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
        await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/admin/dashboard'));

        // Right-click context menu on Users tab -> close others
        fireEvent.contextMenu(screen.getByRole('tab', {name: /Users/}));
        fireEvent.click(screen.getByRole('menuitem', {name: 'shell.tabs.closeOthers'}));
        await waitFor(() => expect(onCloseOthers).toHaveBeenCalledWith('/admin/users'));

        // Right-click -> close all
        fireEvent.contextMenu(screen.getByRole('tab', {name: 'UAVs'}));
        fireEvent.click(screen.getByRole('menuitem', {name: 'shell.tabs.closeAll'}));
        await waitFor(() => expect(onCloseOthers).toHaveBeenCalledWith(undefined));

        // Middle click on unpinned tab -> close
        fireEvent.click(screen.getAllByRole('button', {name: 'shell.tabs.close'})[0]);
        await waitFor(() => expect(onClose).toHaveBeenCalled());

        // Open all-tabs dropdown and click UAVs
        fireEvent.click(screen.getByRole('button', {name: 'shell.tabs.all'}));
        fireEvent.click(screen.getByRole('menuitem', {name: 'UAVs'}));
        await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/admin/uavs'));
    });

    it('exercises HeaderSearch in header and hero variants (Ctrl+K, diacritic folding, keyboard nav, mouse select)', () => {
        const items = [
            {href: '/operations/uavs', label: 'Đội bay UAV', group: 'Tài sản'},
            {href: '/operations/stations', label: 'Trạm mặt đất', group: 'Tài sản'},
        ];
        const {rerender} = render(<HeaderSearch items={items} variant="header"/>);

        // Trigger Cmd/Ctrl+K
        fireEvent.keyDown(window, {key: 'k', ctrlKey: true});
        const input = screen.getByRole('combobox');
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: 'doi bay'}});
        expect(screen.getByRole('option', {name: /Đội bay UAV/})).toBeTruthy();

        fireEvent.keyDown(input, {key: 'ArrowDown'});
        fireEvent.keyDown(input, {key: 'ArrowUp'});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(pushMock).toHaveBeenCalledWith('/operations/uavs');

        // Empty result + Escape
        fireEvent.change(input, {target: {value: 'zzzzz'}});
        expect(screen.getByText('shell.search.empty')).toBeTruthy();
        fireEvent.keyDown(input, {key: 'Escape'});

        // Hero variant with recent items + mousedown select
        rerender(<HeaderSearch items={items} recent={[items[1]]} variant="hero"/>);
        const heroInput = screen.getByRole('combobox');
        fireEvent.focus(heroInput);
        const recentOpt = screen.getByRole('option', {name: /Trạm mặt đất/});
        fireEvent.mouseEnter(recentOpt);
        fireEvent.mouseDown(recentOpt);
        expect(pushMock).toHaveBeenCalledWith('/operations/stations');
    });

    it('exercises OperationsShellHost, AppShell (expanded + collapsed flyout + mobile drawer), AccountMenu, PortalSwitcher', () => {
        render(
            <OperationsShellHost>
                <AppShell activeResource="overview">
                    <div data-testid="ops-content">Ops Body</div>
                </AppShell>
            </OperationsShellHost>,
        );
        expect(screen.getByTestId('ops-content')).toBeTruthy();
        expect(document.documentElement.dataset.portal).toBe('operations');

        // Toggle folding nav group
        const groupBtn = screen.getByRole('button', {name: 'operationsNavGroups.command'});
        fireEvent.click(groupBtn);

        // Collapse sidebar -> activates CollapsedNavGroupTrigger + flyout portal
        fireEvent.click(screen.getByRole('button', {name: 'shell.collapseSidebar'}));
        const flyoutTrigger = screen.getByRole('link', {name: 'operationsNavGroups.command'});
        fireEvent.mouseEnter(flyoutTrigger);
        expect(screen.getByRole('region', {name: 'operationsNavGroups.command'})).toBeTruthy();
        fireEvent.mouseLeave(flyoutTrigger);
        fireEvent.keyDown(document, {key: 'Escape'});

        // Tooltip trigger on brand
        const brandLink = screen.getByRole('link', {name: /shell\.brandName/i});
        fireEvent.mouseEnter(brandLink);
        expect(screen.getByRole('tooltip')).toBeTruthy();
        fireEvent.mouseLeave(brandLink);

        // Open mobile drawer and close via backdrop
        fireEvent.click(screen.getByRole('button', {name: 'shell.openNavigation'}));
        fireEvent.click(screen.getAllByRole('button', {name: 'shell.closeNavigation'})[0]);

        // AccountMenu open & logout
        fireEvent.click(screen.getByRole('button', {name: 'admin.account.open'}));
        fireEvent.click(screen.getByRole('menuitem', {name: 'common.logout'}));
        expect(logoutMock).toHaveBeenCalled();

        // PortalSwitcher hidden for single-portal role
        authState.user = {...authState.user!, role: 'ROLE_CUSTOMER'};
        const {container} = render(<PortalSwitcher currentPortal="customer"/>);
        expect(container.firstChild).toBeNull();
    });

    it('exercises AdminAppShell, AdminAlertsPopover, AdminPage, AdminPortalFrame, PortalHomeHero, and SectionHeading', () => {
        currentPathname = '/admin/dashboard';
        render(
            <AdminPortalFrame>
                <AdminPage title="Admin Dash" permission="DASHBOARD_VIEW" activeResource="dashboard">
                    <SectionHeading title="Section Title" meta="3 items" action={<button type="button">Act</button>}/>
                    <PortalHomeHero
                        question="Where to?"
                        placeholder="Search..."
                        routes={OPERATIONS_SIDEBAR_ROUTES}
                        recentKey="test_recent"
                        homeHref="/operations/overview"
                        labelOf={i => i.key}
                        groupOf={i => i.group}
                        recentTitle="Recent"
                        recentEmpty="None"
                        banner={<div>Banner</div>}
                    >
                        <PortalHomeColumn title="Col 1" count={1} href="/operations/uavs" empty="Empty">
                            {[
                                <PortalHomeRow key="r1" href="/operations/uavs" icon={<Plane size={14}/>} label="UAV 1" meta="Ready"/>,
                            ]}
                        </PortalHomeColumn>
                    </PortalHomeHero>
                </AdminPage>
            </AdminPortalFrame>,
        );

        expect(screen.getByText('Section Title')).toBeTruthy();
        expect(screen.getByText('Where to?')).toBeTruthy();
        expect(screen.getByText('Banner')).toBeTruthy();

        // Open AdminAlertsPopover
        fireEvent.click(screen.getByRole('button', {name: 'admin.analytics.alertsCount'}));
        expect(screen.getByRole('dialog')).toBeTruthy();
        expect(screen.getByText('Alert:fleet.down')).toBeTruthy();
        expect(screen.getByText('Low battery')).toBeTruthy();

        // Collapse AdminAppShell sidebar to test collapsed admin flyout
        fireEvent.click(screen.getByRole('button', {name: 'shell.collapseSidebar'}));
        fireEvent.click(screen.getByRole('button', {name: 'admin.account.open'}));
        expect(screen.getByRole('menuitem', {name: 'admin.account.settings'})).toBeTruthy();

        // AdminPortalFrame redirect when unauthenticated
        cleanup();
        authState.isAuthenticated = false;
        authState.user = null;
        render(<AdminPortalFrame><div>Hidden</div></AdminPortalFrame>);
        expect(replaceMock).toHaveBeenCalled();

        // AdminAppShell direct render with pageTitle & AccountMenu standalone
        cleanup();
        currentPathname = '/admin/profile';
        authState.isAuthenticated = true;
        authState.user = {id: 1, fullName: 'Admin', username: 'admin', email: 'a@b.c', role: 'ROLE_ADMIN', avatarUrl: null};
        render(<AdminAppShell pageTitle="Custom Profile"><div>Prof</div></AdminAppShell>);
        expect(screen.getByText('Custom Profile')).toBeTruthy();
        render(<AccountMenu portal="admin"/>);
        act(() => {
            vi.mocked(useAdminAnalytics).mockReturnValue({data: {alerts: []}} as never);
            vi.mocked(useAlertCenter).mockReturnValue({data: {items: []}} as never);
        });
        render(<AdminAlertsPopover/>);
        fireEvent.click(screen.getByRole('button', {name: 'admin.analytics.alertsNone'}));
        expect(screen.getByText('admin.analytics.alertsEmpty')).toBeTruthy();
    });
});
