// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {OfflineConnectionOverlay} from '@/components/shared/OfflineConnectionOverlay';
import {PortalErrorView} from '@/components/shared/PortalErrorView';
import {
    OPEN_ADMIN_SUPPORT_DOCK_EVENT,
    OPEN_ASSISTANT_WIDGET_EVENT,
    UnifiedFloatingLauncher,
} from '@/components/shared/UnifiedFloatingLauncher';
import {DevtoolsGuard, isDevtoolsShortcut} from '@/components/shared/DevtoolsGuard';
import {NotFoundView} from '@/components/shared/NotFoundView';
import {MapLayerToolbar} from '@/components/shared/MapLayerToolbar';
import {WelcomeBack} from '@/components/shared/WelcomeBack';
import {Avatar, avatarSrc, initialsOf} from '@/components/shared/Avatar';
import {LanguageSelect} from '@/components/shared/LanguageSelect';
import {FilterSelect} from '@/components/shared/FilterSelect';
import {LocaleFlag} from '@/components/shared/LocaleFlag';
import {RequiredMark} from '@/components/shared/RequiredMark';
import {UavLoader} from '@/components/ui/UavLoader';
import {ErrorBoundary} from '@/components/ui/ErrorBoundary';
import {PageSkeleton} from '@/components/ui/PageSkeleton';
import {LanguageSwitcher} from '@/components/ui/LanguageSwitcher';
import {Card} from '@/components/ui/Card';
import {DataTable as AdvancedDataTable, options as tableOptions} from '@/components/data/DataTable';
import {Drawer, Metadata, Tabs} from '@/components/data/Drawer';
import {DataTable as SimpleDataTable, Detail, Pagination as ResourcePagination, ResourceState} from '@/components/data/ResourceState';
import {Pagination} from '@/components/data/Pagination';
import {TRANSPORT_EVENT} from '@/lib/api';

const routerMocks = vi.hoisted(() => ({back: vi.fn(), push: vi.fn(), pathname: '/admin/missing'}));
const authState = vi.hoisted(() => ({
    user: {id: 1, username: 'admin1', fullName: 'Admin One'} as {id: number; username: string; fullName?: string} | null,
    isAuthenticated: true,
    permissionsReady: true,
    allowed: new Set<string>(['SUPPORT_MANAGE']),
}));
const supportSummaryMock = vi.hoisted(() => ({data: {unreadMessages: 4} as {unreadMessages: number} | undefined}));
const probeMock = vi.hoisted(() => vi.fn(async () => 'online' as 'online' | 'server_unreachable' | 'maintenance'));
const toastSuccessMock = vi.hoisted(() => vi.fn());
const setLocaleMock = vi.hoisted(() => vi.fn());
const loaderDisposeMock = vi.hoisted(() => vi.fn());

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({back: routerMocks.back, push: routerMocks.push}),
    usePathname: () => routerMocks.pathname,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        isAuthenticated: authState.isAuthenticated,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        setLocale: setLocaleMock,
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {success: (...a: unknown[]) => toastSuccessMock(...a), error: vi.fn(), info: vi.fn(), warning: vi.fn()},
}));
vi.mock('@/hooks/useAdminSupport', () => ({
    useSupportSummary: () => ({data: supportSummaryMock.data}),
}));
vi.mock('@/lib/api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/api')>();
    return {...actual, probeApiHealth: () => probeMock()};
});
vi.mock('@/utils/uav-3d-loader', () => ({
    mountUav3dLoader: () => ({dispose: loaderDisposeMock}),
}));

describe('Shared, UI, and Data Components Suite', () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        authState.user = {id: 1, username: 'admin1', fullName: 'Admin One'};
        authState.isAuthenticated = true;
        authState.permissionsReady = true;
        authState.allowed = new Set(['SUPPORT_MANAGE']);
        supportSummaryMock.data = {unreadMessages: 4};
        probeMock.mockReset().mockResolvedValue('online');
        routerMocks.back.mockReset();
        routerMocks.push.mockReset();
        routerMocks.pathname = '/admin/missing';
        toastSuccessMock.mockReset();
        setLocaleMock.mockReset();
        loaderDisposeMock.mockReset();
        HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
            this.open = true;
        };
        HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
            this.open = false;
        };
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('OfflineConnectionOverlay handles transport events, dismiss pill, retry, and locales', async () => {
        localStorage.setItem('uav_locale', 'en');
        render(<OfflineConnectionOverlay />);
        expect(screen.queryByRole('alertdialog')).toBeNull();

        act(() => {
            window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'maintenance'}}));
        });
        expect(screen.getByRole('alertdialog')).toBeTruthy();
        expect(screen.getByRole('heading', {name: /We are upgrading/i})).toBeTruthy();

        // Dismiss to pill and reopen
        fireEvent.click(screen.getByRole('button', {name: /Later/i}));
        const pill = screen.getByRole('button', {name: /System upgrade in progress/i});
        fireEvent.click(pill);
        expect(screen.getByRole('alertdialog')).toBeTruthy();

        // Switch to server_unreachable then retry to recover
        act(() => {
            window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'server_unreachable'}}));
        });
        expect(screen.getByText(/We are upgrading the system/i)).toBeTruthy();

        probeMock.mockResolvedValueOnce('online');
        fireEvent.click(screen.getByRole('button', {name: /Try again now/i}));
        await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    });

    it('PortalErrorView renders all exception kinds and triggers reset', () => {
        const reset = vi.fn();
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const cases: Array<Error & {status?: number; code?: string}> = [
            Object.assign(new Error('Unauthorized'), {status: 401}),
            Object.assign(new Error('Forbidden'), {status: 403}),
            Object.assign(new Error('Not Found'), {status: 404}),
            Object.assign(new Error('Rate Limited'), {status: 429}),
            Object.assign(new Error('Maint'), {status: 503}),
            Object.assign(new Error('Network fail'), {code: 'NETWORK_ERROR'}),
            new Error('Generic crash'),
        ];

        for (const err of cases) {
            const {unmount} = render(<PortalErrorView error={err} reset={reset} area="admin" homeHref="/dashboard" inShell />);
            expect(screen.getByRole('alert')).toBeTruthy();
            const retryBtn = screen.queryByRole('button', {name: /errorPage\.retry/});
            if (retryBtn) fireEvent.click(retryBtn);
            unmount();
        }
        expect(reset).toHaveBeenCalled();
        errSpy.mockRestore();
    });

    it('UnifiedFloatingLauncher opens menu with support badge, dispatches events, and handles non-support mode', () => {
        const onAssistant = vi.fn();
        const onSupport = vi.fn();
        window.addEventListener(OPEN_ASSISTANT_WIDGET_EVENT, onAssistant);
        window.addEventListener(OPEN_ADMIN_SUPPORT_DOCK_EVENT, onSupport);

        const {rerender} = render(<UnifiedFloatingLauncher />);
        expect(screen.getByText('4')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'shell.fab.menuLabel'}));
        expect(screen.getByRole('menu')).toBeTruthy();
        fireEvent.click(screen.getByRole('menuitem', {name: /shell\.fab\.aiAssistant/}));
        expect(onAssistant).toHaveBeenCalledTimes(1);

        // Reopen and click support
        fireEvent.click(screen.getByRole('button', {name: 'shell.fab.menuLabel'}));
        fireEvent.click(screen.getByRole('menuitem', {name: /shell\.fab\.liveSupport/}));
        expect(onSupport).toHaveBeenCalledTimes(1);

        // Escape and outside click close menu
        fireEvent.click(screen.getByRole('button', {name: 'shell.fab.menuLabel'}));
        fireEvent.keyDown(window, {key: 'Escape'});
        expect(screen.queryByRole('menu')).toBeNull();

        // Without SUPPORT_MANAGE, clicking directly opens assistant
        authState.allowed = new Set();
        rerender(<UnifiedFloatingLauncher />);
        fireEvent.click(screen.getByRole('button', {name: 'shell.fab.aiAssistant'}));
        expect(onAssistant).toHaveBeenCalledTimes(2);

        // Unauthenticated renders null
        authState.isAuthenticated = false;
        rerender(<UnifiedFloatingLauncher />);
        expect(screen.queryByRole('button')).toBeNull();

        window.removeEventListener(OPEN_ASSISTANT_WIDGET_EVENT, onAssistant);
        window.removeEventListener(OPEN_ADMIN_SUPPORT_DOCK_EVENT, onSupport);
    });

    it('DevtoolsGuard & isDevtoolsShortcut detect all devtools key combinations', () => {
        render(<DevtoolsGuard />);
        expect(isDevtoolsShortcut({key: 'F12', code: 'F12', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false})).toBe(true);
        expect(isDevtoolsShortcut({key: 'I', code: 'KeyI', ctrlKey: true, metaKey: false, shiftKey: true, altKey: false})).toBe(true);
        expect(isDevtoolsShortcut({key: 'u', code: 'KeyU', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false})).toBe(true);
        expect(isDevtoolsShortcut({key: 'j', code: 'KeyJ', ctrlKey: false, metaKey: true, shiftKey: false, altKey: true})).toBe(true);
        expect(isDevtoolsShortcut({key: 'c', code: 'KeyC', ctrlKey: false, metaKey: true, shiftKey: true, altKey: false})).toBe(true);
        expect(isDevtoolsShortcut({key: 'a', code: 'KeyA', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false})).toBe(false);
    });

    it('NotFoundView resolves portal home, navigates back, and displays links', () => {
        routerMocks.pathname = '/unknown';
        render(
            <NotFoundView
                title="Page Missing"
                detail="Lost route"
                homeHref="/"
                homeLabel="Home"
                backLabel="Go Back"
                fullScreen
                links={[{href: '/dashboard', label: 'Dash'}]}
                linksLabel="Quick links"
                portalHomes={[{prefix: '/admin', href: '/dashboard', label: 'Admin Home'}]}
            />,
        );
        expect(screen.getByText('Page Missing')).toBeTruthy();
        expect(screen.getByText('Dash')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Go Back'}));

        cleanup();
        routerMocks.pathname = '/admin/bad';
        render(
            <NotFoundView
                title="Admin 404"
                detail="Not found"
                homeHref="/"
                homeLabel="Home"
                backLabel="Back"
                links={[{href: '/public', label: 'Public'}]}
                portalHomes={[{prefix: '/admin', href: '/dashboard', label: 'Admin Home'}]}
            />,
        );
        expect(screen.getByText('Admin Home')).toBeTruthy();
        expect(screen.queryByText('Public')).toBeNull();
    });

    it('MapLayerToolbar, WelcomeBack, Avatar, LanguageSelect, LanguageSwitcher, FilterSelect, LocaleFlag, RequiredMark', () => {
        const onBasemap = vi.fn();
        const onToggleRadius = vi.fn();
        const onReset = vi.fn();
        render(
            <div>
                <MapLayerToolbar
                    basemap="satellite"
                    onBasemapChange={onBasemap}
                    showStationRadius
                    onToggleStationRadius={onToggleRadius}
                    onResetView={onReset}
                    variant="overlay"
                />
                <WelcomeBack />
                <Avatar name="Nguyen Van An" avatarUrl="/api/v1/users/1/avatar" size={32} />
                <LanguageSwitcher />
                <LanguageSelect value="en" onChange={setLocaleMock} options={[{value: 'vi', label: 'VI'}, {value: 'en', label: 'EN'}]} />
                <FilterSelect value="A" onChange={vi.fn()} options={[{value: 'A', label: 'Alpha'}]} label="Filter" />
                <LocaleFlag code="vi" />
                <LocaleFlag code="en" />
                <LocaleFlag code="ja" />
                <RequiredMark />
            </div>,
        );

        expect(avatarSrc('/api/v1/x')).toContain('/api/v1/x');
        expect(avatarSrc('https://cdn.example/a.png')).toBe('https://cdn.example/a.png');
        expect(avatarSrc(null)).toBeUndefined();
        expect(initialsOf('Nguyen Van An')).toBe('VA');
        expect(initialsOf('')).toBe('?');

        fireEvent.click(screen.getByRole('button', {name: 'planner.controls.stationRadius'}));
        expect(onToggleRadius).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByRole('button', {name: 'planner.controls.resetView'}));
        expect(onReset).toHaveBeenCalledTimes(1);
        expect(toastSuccessMock).toHaveBeenCalled();

        // Trigger avatar image error fallback
        const img = document.querySelector('img');
        if (img) fireEvent.error(img);

        // Switch language via custom flag dropdown
        const langTriggers = screen.getAllByRole('button', {name: 'Ngôn ngữ / Language'});
        fireEvent.click(langTriggers[0]);
        fireEvent.click(screen.getByRole('option', {name: 'English'}));
        expect(setLocaleMock).toHaveBeenCalledWith('en');
    });

    it('UavLoader, ErrorBoundary, PageSkeleton, and Card render and recover', () => {
        vi.useFakeTimers();
        const {unmount} = render(<UavLoader label="Loading Fleet" fullScreen delayMs={100} />);
        act(() => {
            vi.advanceTimersByTime(150);
        });
        expect(screen.getByRole('status', {name: 'Loading Fleet'})).toBeTruthy();
        unmount();
        expect(loaderDisposeMock).toHaveBeenCalled();

        let shouldThrow = true;
        function Bomb() {
            if (shouldThrow) throw new Error('Exploded widget');
            return <div>Recovered!</div>;
        }
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        render(
            <div>
                <ErrorBoundary fallbackTitle="Widget Failed">
                    <Bomb />
                </ErrorBoundary>
                <PageSkeleton rows={3} label="Loading Page" />
                <Card title="Stats" subtitle="Summary" action={<span>Act</span>}>Body</Card>
            </div>,
        );
        expect(screen.getByText('Widget Failed')).toBeTruthy();
        expect(screen.queryByText('Exploded widget')).toBeNull();
        shouldThrow = false;
        fireEvent.click(screen.getByRole('button', {name: /opsShared\.errorBoundary\.reset/}));
        expect(screen.getByText('Recovered!')).toBeTruthy();
        errSpy.mockRestore();
    });

    it('DataTable (advanced), Drawer, Tabs, Metadata, ResourceState, SimpleDataTable, Detail, Pagination', () => {
        const rows = Array.from({length: 7}, (_, i) => ({id: i + 1, name: `Drone ${i + 1}`, status: i % 2 === 0 ? 'ACTIVE' : 'IDLE'}));
        const onTabChange = vi.fn();
        const onCloseDrawer = vi.fn();
        const onPage = vi.fn();
        const refetch = vi.fn();

        expect(tableOptions(['ACTIVE', 'IDLE', undefined, 'ACTIVE'])).toHaveLength(2);

        render(
            <div>
                <AdvancedDataTable
                    data={rows}
                    columns={[
                        {accessorKey: 'name', header: 'Name'},
                        {accessorKey: 'status', header: 'Status'},
                    ]}
                    label="Drones"
                    pageSize={5}
                    filters={[{column: 'status', label: 'Status', options: [{value: 'ACTIVE', label: 'Active'}]}]}
                />
                <Drawer title="Inspect Drone" onClose={onCloseDrawer} wide>
                    <Tabs items={[{id: 'a', label: 'Tab A'}, {id: 'b', label: 'Tab B'}]} value="a" onChange={onTabChange} />
                    <Metadata items={[['Model', 'DJI M350'], ['Notes', null]]} />
                </Drawer>
                <ResourceState query={{isPending: false, error: new Error('Fetch boom'), refetch}}>
                    <span>ok</span>
                </ResourceState>
                <ResourceState query={{isPending: true, error: null, refetch}}>
                    <span>ok</span>
                </ResourceState>
                <SimpleDataTable headers={['Col1']} rows={[]} />
                <SimpleDataTable headers={['Col1']} rows={[['Val1']]} />
                <ResourcePagination page={0} pages={3} onPage={onPage} />
                <Pagination page={1} totalPages={3} onChange={onPage} />
                <Detail title="Detail Box" onClose={onCloseDrawer}>Inner</Detail>
            </div>,
        );

        // Sort, filter, search, clear filters, toggle density, paginate
        fireEvent.click(screen.getAllByRole('button', {name: /console\.table\.sort/i})[0]);
        fireEvent.click(screen.getAllByRole('button', {name: /console\.table\.sort/i})[0]);
        fireEvent.click(screen.getByRole('button', {name: 'console.table.densityStandard'}));
        fireEvent.change(screen.getByRole('combobox', {name: 'Status'}), {target: {value: 'ACTIVE'}});
        fireEvent.click(screen.getByRole('checkbox', {name: 'Status'}));
        fireEvent.click(screen.getByRole('checkbox', {name: 'Status'}));
        fireEvent.change(screen.getByPlaceholderText('console.table.search…'), {target: {value: 'NO_MATCH'}});
        expect(screen.getByText('console.table.noResults')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'console.table.clearFilters'}));
        fireEvent.click(screen.getByRole('button', {name: 'console.table.next'}));
        fireEvent.click(screen.getByRole('button', {name: 'console.table.previous'}));
        fireEvent.change(screen.getByLabelText('console.table.rowsPerPage'), {target: {value: '10'}});

        // Tabs keyboard navigation
        const tabA = screen.getByRole('tab', {name: 'Tab A'});
        fireEvent.keyDown(tabA, {key: 'ArrowRight'});
        expect(onTabChange).toHaveBeenCalledWith('b');
        fireEvent.keyDown(tabA, {key: 'End'});
        fireEvent.keyDown(tabA, {key: 'Home'});

        // ResourceState retry & Pagination
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.state.retry'}));
        expect(refetch).toHaveBeenCalled();
        const nextBtns = screen.getAllByRole('button', {name: 'opsShared.state.nextPage'});
        nextBtns.forEach(btn => fireEvent.click(btn));
        expect(onPage).toHaveBeenCalledWith(1);
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.state.closeDetail'}));
        expect(onCloseDrawer).toHaveBeenCalled();
    });

    it('DataTable renders emptyAction in EmptyState when data is empty', () => {
        const onAdd = vi.fn();
        render(
            <AdvancedDataTable
                data={[]}
                columns={[{accessorKey: 'name', header: 'Name'}]}
                label="Empty Drones"
                emptyAction={<button type="button" onClick={onAdd}>Add drone</button>}
            />,
        );

        expect(screen.getByText('console.table.noData')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Add drone'}));
        expect(onAdd).toHaveBeenCalledTimes(1);
    });
});
