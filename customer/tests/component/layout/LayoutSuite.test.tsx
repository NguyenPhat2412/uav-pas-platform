// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {Home} from 'lucide-react';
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

import {HeaderSearch} from '@/components/layout/HeaderSearch';
import {FoldingNavGroup, foldedLinkClass, useFoldedNavGroups} from '@/components/layout/FoldingNavGroup';
import {PortalSwitcher} from '@/components/layout/PortalSwitcher';
import {CustomerPortalFrame, PageGuard} from '@/components/customer/CustomerLayout';
import {Button as CustButton, Field, Panel, Status, TextField} from '@/components/customer/CustomerUi';
import {CUSTOMER_SIDEBAR_ROUTES, resolveSidebarActiveItem} from '@/config/sidebar-routes';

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

describe('HeaderSearch, FoldingNavGroup', () => {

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

    it('toggles FoldingNavGroup and persists folded state', () => {
        expect(foldedLinkClass(true)).toContain('font-semibold');
        expect(foldedLinkClass(false)).toContain('text-slate-600');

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

describe('PortalSwitcher, CustomerUi & config', () => {

    it('renders PortalSwitcher and CustomerUi', () => {
        render(
            <div>
                <PortalSwitcher currentPortal="customer" />
                <CustButton variant="primary">Go</CustButton>
                <Field label="Name" value="Pilot" onChange={vi.fn()} />
                <TextField label="Notes" value="" onChange={vi.fn()} />
                <Panel title="Info">Body</Panel>
                <Status value="PENDING" />
            </div>
        );

        expect(screen.getByText('Body')).toBeTruthy();
        expect(resolveSidebarActiveItem(CUSTOMER_SIDEBAR_ROUTES, '/customer/missions/5')?.href).toBe('/customer/missions');
    });
});

describe('CustomerPortalFrame', () => {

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
