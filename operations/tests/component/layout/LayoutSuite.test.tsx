// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Plane} from 'lucide-react';
import {confirmDialog} from '@/providers/ConfirmContext';
import {HeaderSearch} from '@/components/layout/HeaderSearch';
import {AppShell, OperationsShellHost} from '@/components/layout/AppShell';
import {PortalHomeColumn, PortalHomeHero, PortalHomeRow} from '@/components/layout/PortalHomeHero';
import {PortalSwitcher} from '@/components/layout/PortalSwitcher';
import {SectionHeading} from '@/components/layout/PageHeader';
import {OPERATIONS_SIDEBAR_ROUTES} from '@/config/sidebar-routes';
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
        vi.mocked(useMyQuota).mockReturnValue({data: {planCode: 'FREE', allowSarAi: false}, isPending: false} as never);
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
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

        // Permanently compact hover icon-rail on desktop -> flyout opens on hover without toggling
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

    it('exercises PortalHomeHero and SectionHeading', () => {
        render(
            <>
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
            </>,
        );

        expect(screen.getByText('Section Title')).toBeTruthy();
        expect(screen.getByText('Where to?')).toBeTruthy();
        expect(screen.getByText('Banner')).toBeTruthy();

    });
});
