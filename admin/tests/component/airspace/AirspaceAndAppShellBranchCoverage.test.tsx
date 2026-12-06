// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import AdminAirspacePanel from '@/components/airspace/AdminAirspacePanel';
import {AppShell, OperationsShellHost} from '@/components/layout/AppShell';
import type {AirspaceZone} from '@/types/airspace.types';

const state = vi.hoisted(() => ({
    pathname: '/operations/overview',
    perms: new Set<string>(['MISSION_VIEW', 'UAV_VIEW', 'STATION_VIEW', 'USER_MANAGE']),
    permissionsReady: true,
    translateOpsNav: false,
    railCollapsed: false,
    drawerOpen: false,
    setOpen: vi.fn(),
    toggleCollapsed: vi.fn(),
    zonesQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: [] as AirspaceZone[],
    },
    toggleOpts: null as {onSettled?: () => void} | null,
    toggleMutateAsync: vi.fn(async () => ({})),
    deleteMutateAsync: vi.fn(async () => ({})),
    deletePending: false,
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('next/image', () => ({
    default: (props: {alt: string; src: string}) => <img alt={props.alt} src={props.src}/>,
}));
vi.mock('next/navigation', () => ({
    usePathname: () => state.pathname,
    useRouter: () => ({push: vi.fn(), replace: vi.fn()}),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, role: 'ROLE_ADMIN', username: 'admin'},
        isAuthenticated: true,
        permissionsReady: state.permissionsReady,
        can: (c: string) => state.perms.has(c),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) => {
            if (state.translateOpsNav && key.startsWith('operationsNav.')) return `TR:${key}`;
            return params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key;
        },
        formatDate: (v: string) => v,
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/hooks/useAirspace', () => ({
    useAirspaceZones: () => state.zonesQuery,
    useUpdateAirspaceZone: (opts?: {onSettled?: () => void}) => {
        state.toggleOpts = opts ?? null;
        return {mutateAsync: state.toggleMutateAsync, isPending: false};
    },
    useDeleteAirspaceZone: () => ({mutateAsync: state.deleteMutateAsync, isPending: state.deletePending}),
}));

vi.mock('@/hooks/useSidebarController', () => ({
    useSidebarController: () => ({
        open: state.drawerOpen,
        setOpen: state.setOpen,
        railCollapsed: state.railCollapsed,
        toggleCollapsed: state.toggleCollapsed,
        shortcut: 'Ctrl+B',
        menuButton: {current: null},
        rail: {current: null},
        navList: {current: null},
    }),
}));

vi.mock('@/components/layout/AdminPage', () => ({AdminPage: ({children}: {children: ReactNode}) => <div>{children}</div>}));
vi.mock('@/components/airspace/AirspaceMapCanvas', () => ({
    AirspaceOverviewMap: ({zones, onSelectZone}: {zones: AirspaceZone[]; onSelectZone: (z: AirspaceZone) => void}) => (
        <div>
            <span>map-zones:{zones.length}</span>
            {zones[0] && <button type="button" onClick={() => onSelectZone(zones[0])}>map-select-0</button>}
        </div>
    ),
    AirspaceDraftMap: () => <div data-testid="draft-map"/>,
}));
vi.mock('@/components/airspace/AirspaceZoneFormCard', () => ({
    AirspaceZoneFormCard: ({onClose, onSaved, renderDraftMap}: {onClose: () => void; onSaved: () => void; renderDraftMap: (d: unknown, cb: () => void, id: number | null) => ReactNode}) => (
        <div role="dialog">
            {renderDraftMap({}, vi.fn(), null)}
            <button type="button" onClick={onClose}>form-close</button>
            <button type="button" onClick={onSaved}>form-saved</button>
        </div>
    ),
}));
vi.mock('@/components/airspace/AirspaceZonesTableCard', () => ({
    AirspaceZonesTableCard: ({
        zones, onTypeFilterChange, onSearchChange, onShowInactiveChange, onToggleActive, onEditZone, onDeleteZone,
    }: {
        zones: AirspaceZone[];
        onTypeFilterChange: (v: 'ALL' | 'PROHIBITED') => void;
        onSearchChange: (v: string) => void;
        onShowInactiveChange: (v: boolean) => void;
        onToggleActive: (z: AirspaceZone) => void;
        onEditZone: (z: AirspaceZone) => void;
        onDeleteZone: (z: AirspaceZone) => void;
    }) => (
        <div>
            <span>table-zones:{zones.length}</span>
            <button type="button" onClick={() => onTypeFilterChange('PROHIBITED')}>filter-prohibited</button>
            <button type="button" onClick={() => onTypeFilterChange('ALL')}>filter-all</button>
            <button type="button" onClick={() => onSearchChange('CAAV')}>search-auth</button>
            <button type="button" onClick={() => onSearchChange('')}>search-clear</button>
            <button type="button" onClick={() => onShowInactiveChange(false)}>hide-inactive</button>
            {zones[0] && (
                <>
                    <button type="button" onClick={() => onToggleActive(zones[0])}>toggle-0</button>
                    <button type="button" onClick={() => onEditZone(zones[0])}>edit-0</button>
                    <button type="button" onClick={() => onDeleteZone(zones[0])}>delete-0</button>
                </>
            )}
        </div>
    ),
}));

vi.mock('@/components/shared/WelcomeBack', () => ({WelcomeBack: () => null}));
vi.mock('@/components/assistant/widget/AssistantWidget', () => ({AssistantWidget: () => null}));
vi.mock('@/components/ui/LanguageSwitcher', () => ({LanguageSwitcher: () => null}));
vi.mock('@/components/notification/inbox/NotificationBell', () => ({NotificationBell: () => null}));
vi.mock('@/components/layout/AccountMenu', () => ({AccountMenu: () => null}));
vi.mock('@/components/layout/PortalSwitcher', () => ({PortalSwitcher: () => null}));
vi.mock('@/components/layout/HeaderSearch', () => ({HeaderSearch: () => null}));

beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open');
    };
});

describe('AdminAirspacePanel branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.deletePending = false;
        state.toggleMutateAsync = vi.fn(async () => ({}));
        state.deleteMutateAsync = vi.fn(async () => ({}));
        state.zonesQuery = {
            isPending: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
            data: [
                {id: 1, code: 'P-01', name: 'Airport', authority: 'CAAV', zoneType: 'PROHIBITED', active: true, minAltitudeM: 0, maxAltitudeM: 500, geometryType: 'CIRCLE', centerLat: 21, centerLng: 105, radiusM: 500},
                {id: 2, code: 'R-02', name: 'Base', authority: 'MOD', zoneType: 'RESTRICTED', active: false, minAltitudeM: 0, maxAltitudeM: 300, geometryType: 'CIRCLE', centerLat: 20, centerLng: 105, radiusM: 400},
                {id: 3, code: 'W-03', name: 'School', authority: 'LOCAL', zoneType: 'WARNING', active: true, minAltitudeM: 0, maxAltitudeM: 120, geometryType: 'CIRCLE', centerLat: 19, centerLng: 105, radiusM: 200},
            ] as unknown as AirspaceZone[],
        };
    });
    afterEach(cleanup);

    it('covers filters (type, inactive, search), create/edit/map-select form, toggle active ok & errors, and delete confirm/cancel/errors', async () => {
        render(<AdminAirspacePanel/>);

        // Filters
        fireEvent.click(screen.getByText('filter-prohibited'));
        expect(screen.getByText('table-zones:1')).toBeTruthy();
        fireEvent.click(screen.getByText('filter-all'));
        fireEvent.click(screen.getByText('hide-inactive'));
        expect(screen.getByText('table-zones:2')).toBeTruthy();
        fireEvent.click(screen.getByText('search-auth'));
        expect(screen.getByText('table-zones:1')).toBeTruthy();
        fireEvent.click(screen.getByText('search-clear'));

        // Create button -> form modal with draft map -> close; Map select -> form-saved; Table edit -> close
        fireEvent.click(screen.getByRole('button', {name: /airspace\.admin\.create/}));
        expect(screen.getByTestId('draft-map')).toBeTruthy();
        fireEvent.click(screen.getByText('form-close'));
        fireEvent.click(screen.getByText('map-select-0'));
        fireEvent.click(screen.getByText('form-saved'));
        fireEvent.click(screen.getByText('edit-0'));
        fireEvent.click(screen.getByText('form-close'));

        // Toggle active: ok, Error, non-Error + onSettled
        fireEvent.click(screen.getByText('toggle-0'));
        await waitFor(() => expect(state.toggleMutateAsync).toHaveBeenCalledTimes(1));
        act(() => state.toggleOpts?.onSettled?.());

        state.toggleMutateAsync.mockRejectedValueOnce(new Error('toggle boom'));
        fireEvent.click(screen.getByText('toggle-0'));
        await waitFor(() => expect(screen.getByText('toggle boom')).toBeTruthy());

        state.toggleMutateAsync.mockRejectedValueOnce('raw-toggle');
        fireEvent.click(screen.getByText('toggle-0'));
        await waitFor(() => expect(screen.getByText('airspace.admin.errors.saveFailed')).toBeTruthy());

        // Delete: open -> cancel -> open -> confirm ok -> open -> confirm Error -> open -> confirm non-Error
        fireEvent.click(screen.getByText('delete-0'));
        fireEvent.click(screen.getAllByRole('button', {name: 'common.cancel'})[0]);

        fireEvent.click(screen.getByText('delete-0'));
        fireEvent.click(screen.getByRole('button', {name: 'airspace.admin.actions.delete'}));
        await waitFor(() => expect(state.deleteMutateAsync).toHaveBeenCalledTimes(1));

        state.deleteMutateAsync.mockRejectedValueOnce(new Error('del boom'));
        fireEvent.click(screen.getByText('delete-0'));
        fireEvent.click(screen.getByRole('button', {name: 'airspace.admin.actions.delete'}));
        await waitFor(() => expect(screen.getByText('del boom')).toBeTruthy());

        state.deleteMutateAsync.mockRejectedValueOnce('raw-del');
        fireEvent.click(screen.getByText('delete-0'));
        fireEvent.click(screen.getByRole('button', {name: 'airspace.admin.actions.delete'}));
        await waitFor(() => expect(screen.getByText('airspace.admin.errors.saveFailed')).toBeTruthy());
    });
});

describe('AppShell & OperationsShellHost branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.pathname = '/operations/overview';
        state.railCollapsed = false;
        state.drawerOpen = false;
        state.translateOpsNav = false;
    });
    afterEach(cleanup);

    it('covers expanded, collapsed rail, mobile drawer open/close, translated vs default labels, and OperationsShellHost slot', () => {
        // 1. OperationsShellHost wrapping AppShell (hits `if (report) return <>{children}</>;`)
        const {rerender} = render(
            <OperationsShellHost>
                <AppShell activeResource="overview">
                    <div>inner-page</div>
                </AppShell>
            </OperationsShellHost>,
        );
        expect(screen.getByText('inner-page')).toBeTruthy();

        // Click open navigation & close navigation & brand link & nav link
        fireEvent.click(screen.getByRole('button', {name: 'shell.openNavigation'}));
        expect(state.setOpen).toHaveBeenCalledWith(true);
        fireEvent.click(screen.getByRole('button', {name: 'shell.closeNavigation'}));
        expect(state.setOpen).toHaveBeenCalledWith(false);

        // 2. Standalone AppShell with drawerOpen=true + translated nav labels
        state.drawerOpen = true;
        state.translateOpsNav = true;
        rerender(<AppShell activeResource="missions"><div>standalone</div></AppShell>);
        const closeBtns = screen.getAllByRole('button', {name: 'shell.closeNavigation'});
        fireEvent.click(closeBtns[closeBtns.length - 1]); // backdrop button

        // 3. Collapsed rail mode (renders CollapsedNavGroupTrigger)
        state.drawerOpen = false;
        state.railCollapsed = true;
        rerender(<AppShell activeResource="uavs"><div>collapsed</div></AppShell>);
        fireEvent.click(screen.getByRole('button', {name: 'shell.expandSidebar'}));
        expect(state.toggleCollapsed).toHaveBeenCalled();
    });
});
