// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AppShell, CustomerPortalFrame, PageGuard} from '@/components/customer/CustomerLayout';
import {DispatchHotline} from '@/components/customer/DispatchHotline';
import {CustomerAccountMenu} from '@/components/customer/CustomerAccountMenu';
import {useSiteInfo} from '@/hooks/useSiteInfo';

const replaceMock = vi.fn();
const logoutMock = vi.fn();
const refreshPermissionsMock = vi.fn();
let authState = {
    user: {id: 5, fullName: 'Khách hàng A', username: 'cust', email: 'cust@uav.vn', role: 'ROLE_ADMIN', avatarUrl: null as string | null} as {
        id: number; fullName: string; username: string; email: string; role: string; avatarUrl: string | null;
    } | null,
    isAuthenticated: true,
    isLoading: false,
    permissionsReady: true,
    permissionError: null as Error | null,
    perms: new Set<string>(['MISSION_VIEW', 'MISSION_CREATE']),
};

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: vi.fn(), replace: replaceMock}),
    usePathname: () => '/customer/dashboard',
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
        permissionError: authState.permissionError,
        refreshPermissions: refreshPermissionsMock,
        can: (c: string) => authState.perms.has(c),
        logout: logoutMock,
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k, locale: 'vi', setLocale: vi.fn(), toggleLocale: vi.fn()}),
}));

vi.mock('@/hooks/useProfile', () => ({
    useOwnProfile: () => ({data: {fullName: 'Khách hàng Profile'}}),
}));

vi.mock('@/hooks/useSidebarCounts', () => ({
    useSidebarCounts: () => ({unreadNotifications: 120, activeMissions: 3, pendingInvoices: 0}),
}));

vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: vi.fn(),
}));

vi.mock('@/components/assistant/widget/AssistantWidget', () => ({
    AssistantWidget: () => <div data-testid="cust-assistant"/>,
}));

vi.mock('@/components/notification/inbox/NotificationBell', () => ({
    NotificationBell: () => <button type="button" data-testid="cust-bell">Bell</button>,
}));

vi.mock('@/components/shared/WelcomeBack', () => ({
    WelcomeBack: () => null,
}));

describe('CustomerLayoutSuite', () => {
    beforeEach(() => {
        localStorage.clear();
        replaceMock.mockReset();
        logoutMock.mockReset();
        refreshPermissionsMock.mockReset();
        Element.prototype.scrollIntoView = vi.fn();
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: vi.fn().mockReturnValue({matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn()}),
        });
        authState = {
            user: {id: 5, fullName: 'Khách hàng A', username: 'cust', email: 'cust@uav.vn', role: 'ROLE_ADMIN', avatarUrl: null},
            isAuthenticated: true,
            isLoading: false,
            permissionsReady: true,
            permissionError: null,
            perms: new Set(['MISSION_VIEW', 'MISSION_CREATE']),
        };
        vi.mocked(useSiteInfo).mockReturnValue({dispatchHotline: '1900 6868'} as never);
    });

    afterEach(cleanup);

    it('renders CustomerPortalFrame + PageGuard + CustomerNavSidebar (expanded, collapsed flyout, badges, drawer)', () => {
        render(
            <CustomerPortalFrame>
                <PageGuard permission="MISSION_VIEW">
                    <div data-testid="cust-page">Dashboard Body</div>
                </PageGuard>
            </CustomerPortalFrame>,
        );

        expect(screen.getByTestId('cust-page')).toBeTruthy();
        expect(screen.getByText('99+')).toBeTruthy();
        expect(document.documentElement.dataset.portal).toBe('customer');

        // Collapse sidebar & hover flyout
        fireEvent.click(screen.getByRole('button', {name: 'shell.collapseSidebar'}));
        const trigger = screen.getByRole('link', {name: 'nav.groups.overview'});
        fireEvent.mouseEnter(trigger);
        expect(screen.getByRole('region', {name: 'nav.groups.overview'})).toBeTruthy();
        fireEvent.mouseLeave(trigger);

        // Open mobile menu and close via backdrop
        fireEvent.click(screen.getByRole('button', {name: 'shell.openNavigation'}));
        fireEvent.click(screen.getAllByRole('button', {name: 'shell.closeNavigation'})[0]);

        // Account menu open & logout
        fireEvent.click(screen.getByRole('button', {name: 'account.open'}));
        expect(screen.getByRole('menuitem', {name: 'account.billing'})).toBeTruthy();
        fireEvent.click(screen.getByRole('menuitem', {name: 'common.logout'}));
        expect(logoutMock).toHaveBeenCalled();
    });

    it('handles PageGuard permission states (error, checking, denied) and unauthenticated redirect', () => {
        // Permission error
        authState.permissionError = new Error('Perm fail');
        const {rerender} = render(<PageGuard permission="MISSION_VIEW"><div>Secret</div></PageGuard>);
        fireEvent.click(screen.getByRole('button', {name: 'common.retry'}));
        expect(refreshPermissionsMock).toHaveBeenCalled();

        // Checking permissions
        authState.permissionError = null;
        authState.permissionsReady = false;
        rerender(<PageGuard permission="MISSION_VIEW"><div>Secret</div></PageGuard>);
        expect(screen.getByRole('status').textContent).toBe('common.checkingPermissions');

        // Denied
        authState.permissionsReady = true;
        authState.perms = new Set();
        rerender(<PageGuard permission="MISSION_VIEW"><div>Secret</div></PageGuard>);
        expect(screen.getByText('common.permissionDenied')).toBeTruthy();

        // Unauthenticated
        authState.isAuthenticated = false;
        rerender(<CustomerPortalFrame><div>Hidden</div></CustomerPortalFrame>);
        expect(replaceMock).toHaveBeenCalled();
    });

    it('renders DispatchHotline in sidebar, collapsed sidebar, topbar, and hidden when unconfigured', () => {
        const {rerender} = render(
            <div>
                <DispatchHotline variant="topbar"/>
                <DispatchHotline variant="sidebar"/>
                <DispatchHotline variant="sidebar" collapsed/>
                <AppShell><div>Direct</div></AppShell>
                <CustomerAccountMenu name="Test"/>
            </div>,
        );
        expect(screen.getAllByRole('link', {name: 'hotline.call'}).length).toBeGreaterThanOrEqual(3);

        vi.mocked(useSiteInfo).mockReturnValue({dispatchHotline: undefined} as never);
        rerender(<DispatchHotline variant="topbar"/>);
        expect(screen.queryByRole('link', {name: 'hotline.call'})).toBeNull();
    });
});
