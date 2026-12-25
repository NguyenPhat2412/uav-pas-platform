// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError, probeApiHealth, TRANSPORT_EVENT} from '@/lib/api';
import {OfflineConnectionOverlay} from '@/components/shared/OfflineConnectionOverlay';
import {PortalErrorView} from '@/components/shared/PortalErrorView';
import {
    OPEN_ASSISTANT_WIDGET_EVENT,
    OPEN_OPS_SUPPORT_DOCK_EVENT,
    UnifiedFloatingLauncher,
} from '@/components/shared/UnifiedFloatingLauncher';
import {DevtoolsGuard, isDevtoolsShortcut} from '@/components/shared/DevtoolsGuard';
import {PlanUpgradeGate} from '@/components/shared/PlanUpgradeGate';
import {NotFoundView} from '@/components/shared/NotFoundView';
import {Avatar} from '@/components/shared/Avatar';
import {WelcomeBack} from '@/components/shared/WelcomeBack';
import {LanguageSelect} from '@/components/shared/LanguageSelect';
import {FilterSelect} from '@/components/shared/FilterSelect';
import {ErrorBoundary, KpiCard, LanguageSwitcher, PageSkeleton, PasswordInput, Switch} from '@/components/ui';
import {PermissionGate, QueryState} from '@/components/data/WorkspaceState';
import {Pagination} from '@/components/data/ResourceState';
import {DataTable} from '@/components/data/DataTable';
import {useMyQuota} from '@/hooks/useUserQuota';
import {useOpsSupportSummary} from '@/hooks/useOperationsSupport';

const backMock = vi.fn();
const pushMock = vi.fn();
let mockPathname = '/unknown';
let mockAuth = {
    user: {id: 1, fullName: 'Pilot A', username: 'pilot', role: 'ROLE_OPERATOR'} as { id: number; fullName: string; username: string; role: string } | null,
    isAuthenticated: true,
    permissionsReady: true,
    permissionError: null as Error | null,
    refreshPermissions: vi.fn(),
    can: (c: string) => c === 'SUPPORT_MANAGE',
};

vi.mock('next/navigation', () => ({
    useRouter: () => ({back: backMock, push: pushMock}),
    usePathname: () => mockPathname,
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode } & Record<string, unknown>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => mockAuth,
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string) => k,
        locale: 'vi',
        setLocale: vi.fn(),
        toggleLocale: vi.fn(),
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/lib/api', async () => {
    const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
    return {
        ...actual,
        probeApiHealth: vi.fn(),
    };
});

vi.mock('@/hooks/useUserQuota', () => ({useMyQuota: vi.fn()}));
vi.mock('@/hooks/useOperationsSupport', () => ({useOpsSupportSummary: vi.fn()}));

describe('SharedDataUiSuite', () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        mockPathname = '/unknown';
        mockAuth = {
            user: {id: 1, fullName: 'Pilot A', username: 'pilot', role: 'ROLE_OPERATOR'},
            isAuthenticated: true,
            permissionsReady: true,
            permissionError: null,
            refreshPermissions: vi.fn(),
            can: (c: string) => c === 'SUPPORT_MANAGE',
        };
        vi.clearAllMocks();
        vi.mocked(probeApiHealth).mockResolvedValue('online');
        vi.mocked(useMyQuota).mockReturnValue({data: {planCode: 'FREE', planName: 'Free', allowSarAi: false}, isPending: false} as never);
        vi.mocked(useOpsSupportSummary).mockReturnValue({data: {unreadMessages: 5}} as never);
    });

    afterEach(cleanup);

    it('exercises OfflineConnectionOverlay across maintenance, server_unreachable, dismiss pill, and reconnect', async () => {
        localStorage.setItem('uav_locale', 'en');
        render(<OfflineConnectionOverlay/>);

        // Maintenance event
        act(() => {
            window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'maintenance'}}));
        });
        expect(screen.getByText('We are upgrading the system')).toBeTruthy();

        // Dismiss -> compact pill -> reopen
        fireEvent.click(screen.getByRole('button', {name: 'Later'}));
        fireEvent.click(screen.getByRole('button', {name: /System upgrade in progress/i}));
        expect(screen.getByRole('alertdialog')).toBeTruthy();

        // Switch to server_unreachable in Japanese
        localStorage.setItem('uav_locale', 'ja');
        act(() => {
            window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'server_unreachable'}}));
        });
        expect(screen.getByText('システムをアップグレード中です')).toBeTruthy();

        // Retry -> probe returns online -> overlay hides
        vi.mocked(probeApiHealth).mockResolvedValueOnce('online');
        fireEvent.click(screen.getByRole('button', {name: '今すぐ再試行'}));
        await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    });

    it('exercises PortalErrorView for multiple HTTP/runtime error kinds and actions', () => {
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const reset = vi.fn();

        const kinds: Array<Error & { status?: number; code?: string }> = [
            Object.assign(new Error('Boom 500'), {status: 500, code: 'INTERNAL'}),
            Object.assign(new Error('Maint'), {status: 503}),
            Object.assign(new Error('Rate'), {status: 429}),
            Object.assign(new Error('Forb'), {status: 403}),
            Object.assign(new Error('NF'), {status: 404}),
            Object.assign(new Error('Unauth'), {status: 401}),
            Object.assign(new Error('NetworkError failed to fetch'), {status: 0, code: 'NETWORK_ERROR'}),
        ];

        for (const err of kinds) {
            const {unmount} = render(
                <PortalErrorView error={err} reset={reset} area="operations" homeHref="/operations/overview" inShell/>,
            );
            expect(screen.getByRole('alert')).toBeTruthy();
            const retry = screen.queryByRole('button', {name: 'errorPage.retry'});
            if (retry) fireEvent.click(retry);
            unmount();
        }
        expect(reset).toHaveBeenCalled();
        errSpy.mockRestore();
    });

    it('exercises UnifiedFloatingLauncher (menu, support, assistant, direct mode) and DevtoolsGuard', () => {
        const assistantSpy = vi.fn();
        const supportSpy = vi.fn();
        window.addEventListener(OPEN_ASSISTANT_WIDGET_EVENT, assistantSpy);
        window.addEventListener(OPEN_OPS_SUPPORT_DOCK_EVENT, supportSpy);

        const {rerender} = render(
            <div>
                <UnifiedFloatingLauncher/>
                <DevtoolsGuard/>
            </div>,
        );

        // Open menu -> click AI assistant
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.fabMenuLabel'}));
        fireEvent.click(screen.getByRole('menuitem', {name: 'opsMarketplace.common.fabAiAssistant'}));
        expect(assistantSpy).toHaveBeenCalledTimes(1);

        // Open menu -> click Live Support
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.fabMenuLabel'}));
        fireEvent.click(screen.getByRole('menuitem', {name: /opsMarketplace\.common\.fabLiveSupport/}));
        expect(supportSpy).toHaveBeenCalledTimes(1);

        // Open menu -> Escape closes
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.fabMenuLabel'}));
        fireEvent.keyDown(window, {key: 'Escape'});
        expect(screen.queryByRole('menu')).toBeNull();

        // Without SUPPORT_MANAGE -> clicking FAB fires assistant directly
        mockAuth = {...mockAuth, can: () => false};
        rerender(<UnifiedFloatingLauncher/>);
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.fabAiAssistant'}));
        expect(assistantSpy).toHaveBeenCalledTimes(2);

        window.removeEventListener(OPEN_ASSISTANT_WIDGET_EVENT, assistantSpy);
        window.removeEventListener(OPEN_OPS_SUPPORT_DOCK_EVENT, supportSpy);

        // Devtools shortcut checks
        expect(isDevtoolsShortcut({key: 'F12', code: 'F12', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false})).toBe(true);
        expect(isDevtoolsShortcut({key: 'I', code: 'KeyI', ctrlKey: true, metaKey: false, shiftKey: true, altKey: false})).toBe(true);
        expect(isDevtoolsShortcut({key: 'U', code: 'KeyU', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false})).toBe(true);
        expect(isDevtoolsShortcut({key: 'I', code: 'KeyI', ctrlKey: false, metaKey: true, shiftKey: false, altKey: true})).toBe(true);
        expect(isDevtoolsShortcut({key: 'C', code: 'KeyC', ctrlKey: false, metaKey: true, shiftKey: true, altKey: false})).toBe(true);
        expect(isDevtoolsShortcut({key: 'a', code: 'KeyA', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false})).toBe(false);
    });

    it('exercises PlanUpgradeGate, NotFoundView, Avatar, WelcomeBack, LanguageSelect, FilterSelect, and UI primitives', () => {
        // 1. PlanUpgradeGate locked PRO & ENTERPRISE + allowed passthrough
        const {rerender} = render(
            <PlanUpgradeGate requiredPlan="PRO" featureKey="featureSarCockpit" requiresSarAi>
                <div>Unlocked</div>
            </PlanUpgradeGate>,
        );
        expect(screen.getByText('planGate.lockedTitle')).toBeTruthy();

        rerender(
            <PlanUpgradeGate requiredPlan="ENTERPRISE" featureKey="featureSimulation">
                <div>Unlocked</div>
            </PlanUpgradeGate>,
        );
        expect(screen.getByText('planGate.benefitEnterprise1')).toBeTruthy();

        vi.mocked(useMyQuota).mockReturnValue({data: {planCode: 'ENTERPRISE', allowSarAi: true}, isPending: false} as never);
        rerender(
            <PlanUpgradeGate requiredPlan="PRO" featureKey="featureSarCockpit" requiresSarAi>
                <div>Unlocked Content</div>
            </PlanUpgradeGate>,
        );
        expect(screen.getByText('Unlocked Content')).toBeTruthy();

        // 2. NotFoundView
        mockPathname = '/public/missing';
        render(
            <NotFoundView
                title="Page not found"
                detail="Lost route"
                homeHref="/"
                homeLabel="Home"
                backLabel="Go Back"
                links={[{href: '/contact', label: 'Contact'}]}
                linksLabel="Helpful links"
                fullScreen
                portalHomes={[{prefix: '/operations', href: '/operations/overview', label: 'Ops Home'}]}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'Go Back'}));
        expect(screen.getByText('Contact')).toBeTruthy();

        // 3. Avatar image error fallback + WelcomeBack + LanguageSelect + FilterSelect + UI primitives
        const onSwitch = vi.fn();
        const {container} = render(
            <div>
                <Avatar name="Nguyen Van A" avatarUrl="https://bad.img/x.png"/>
                <WelcomeBack/>
                <LanguageSelect value="vi" onChange={vi.fn()} options={[{value: 'vi', label: 'Tiếng Việt'}, {value: 'en', label: 'English'}]}/>
                <LanguageSwitcher variant="full"/>
                <FilterSelect label="Status" value="ALL" onChange={vi.fn()} options={[{value: 'ALL', label: 'All', count: 2}]}/>
                <KpiCard label="Missions" value={12} helper="Today"/>
                <PageSkeleton/>
                <Switch checked={false} onCheckedChange={onSwitch} label="Alerts"/>
                <PasswordInput value="secret" onChange={vi.fn()}/>
            </div>,
        );
        const img = container.querySelector('img[src="https://bad.img/x.png"]');
        if (img) fireEvent.error(img);
        fireEvent.click(screen.getByRole('switch'));
        expect(onSwitch).toHaveBeenCalledWith(true);

        // Toggle PasswordInput visibility
        const pwToggle = container.querySelector('input[type="password"]')?.parentElement?.querySelector('button');
        if (pwToggle) fireEvent.click(pwToggle);

        // 4. ErrorBoundary catching render error
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        function Thrower(): ReactNode {
            throw new Error('Render crash');
        }
        render(<ErrorBoundary><Thrower/></ErrorBoundary>);
        expect(screen.queryByText('Render crash')).toBeNull();
        expect(screen.getByText('opsShared.errorBoundary.detail')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.errorBoundary.reset'}));
        errSpy.mockRestore();
    });

    it('exercises DataTable, PermissionGate, QueryState, and Pagination', () => {
        const rows = Array.from({length: 15}, (_, i) => ({id: i + 1, name: `UAV ${i + 1}`, status: i % 2 === 0 ? 'AVAILABLE' : 'MAINTENANCE'}));
        const onPage = vi.fn();
        render(
            <div>
                <DataTable
                    label="Fleet"
                    data={rows}
                    columns={[
                        {accessorKey: 'name', header: 'Name'},
                        {accessorKey: 'status', header: 'Status'},
                    ]}
                    filters={[{column: 'status', label: 'Status', options: [{value: 'AVAILABLE', label: 'Available'}]}]}
                />
                <Pagination page={1} pages={3} onPage={onPage}/>
                <QueryState query={{isPending: true, error: null, data: undefined, refetch: vi.fn()}}><div>Ok</div></QueryState>
                <QueryState query={{isPending: false, error: new ApiError(500, 'ERR', 'Fail'), data: undefined, refetch: vi.fn()}}><div>Ok</div></QueryState>
                <PermissionGate code="MISSING_PERM"><div>Secret</div></PermissionGate>
            </div>,
        );
        expect(screen.queryByText('Secret')).toBeNull();

        // Filter, search, density & page size in DataTable
        fireEvent.change(screen.getByPlaceholderText('console.table.search…'), {target: {value: 'UAV 1'}});
        fireEvent.change(screen.getByPlaceholderText('console.table.search…'), {target: {value: ''}});
        fireEvent.click(screen.getByRole('button', {name: 'console.table.densityStandard'}));
        const selects = screen.getAllByRole('combobox');
        if (selects[0]) fireEvent.change(selects[0], {target: {value: 'AVAILABLE'}});
        if (selects[1]) fireEvent.change(selects[1], {target: {value: '5'}});

        // Pagination clicks
        const pageBtns = screen.getAllByRole('button');
        pageBtns.forEach(btn => {
            if (btn.textContent?.includes('3') || btn.getAttribute('aria-label')?.includes('next')) {
                fireEvent.click(btn);
            }
        });
    });
});
