// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    back: vi.fn(),
    pathname: '/missing',
    setLocale: vi.fn(),
    locale: 'vi' as 'vi' | 'en' | 'ja',
    can: vi.fn(() => true),
    permissionsReady: true,
    permissionError: null as Error | null,
    refreshPermissions: vi.fn(),
    user: {id: 5, username: 'pilot', fullName: 'Pilot A'} as {id: number; username: string; fullName?: string} | null,
    toastSuccess: vi.fn(),
    mountDispose: vi.fn(),
    uavHealth: {isLoading: false, isError: false, data: null as unknown},
    airspaceCheck: {isPending: false, isError: false, data: null as unknown},
}));

vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: mocks.push, back: mocks.back}),
    usePathname: () => mocks.pathname,
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: mocks.locale,
        setLocale: mocks.setLocale,
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
    }),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: mocks.user,
        isAuthenticated: Boolean(mocks.user),
        can: mocks.can,
        permissionsReady: mocks.permissionsReady,
        permissionError: mocks.permissionError,
        refreshPermissions: mocks.refreshPermissions,
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {success: mocks.toastSuccess, error: vi.fn(), info: vi.fn()},
}));
vi.mock('@/utils/uav-3d-loader', () => ({
    mountUav3dLoader: vi.fn(() => ({dispose: mocks.mountDispose})),
}));
vi.mock('@/hooks/useUavs', () => ({
    useUavHealthAnalytics: () => mocks.uavHealth,
}));
vi.mock('@/hooks/useAirspace', () => ({
    useAirspaceCheck: () => mocks.airspaceCheck,
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <div data-testid="page-guard">{children}</div>,
}));
vi.mock('@/components/marketplace/shop/CustomerShopCatalogView', () => ({
    CustomerShopCatalogView: () => <div data-testid="shop-catalog">catalog</div>,
}));

import {UavLoader} from '@/components/ui/UavLoader';
import {ErrorBoundary} from '@/components/ui/ErrorBoundary';
import {PageSkeleton} from '@/components/ui/PageSkeleton';
import {PasswordInput} from '@/components/ui/PasswordInput';
import {LanguageSwitcher} from '@/components/ui/LanguageSwitcher';
import {KpiCard, MetricStrip} from '@/components/ui/KpiCard';
import {Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle} from '@/components/ui/Card';
import {Switch} from '@/components/ui/Switch';
import {PortalErrorView} from '@/components/shared/PortalErrorView';
import {OPEN_ASSISTANT_WIDGET_EVENT, UnifiedFloatingLauncher} from '@/components/shared/UnifiedFloatingLauncher';
import {NotFoundView} from '@/components/shared/NotFoundView';
import {Avatar, avatarSrc, initialsOf} from '@/components/shared/Avatar';
import {MissionTimeline} from '@/components/shared/MissionTimeline';
import {WelcomeBack} from '@/components/shared/WelcomeBack';
import {MapLayerToolbar} from '@/components/shared/MapLayerToolbar';
import {FilterSelect} from '@/components/shared/FilterSelect';
import {LanguageSelect} from '@/components/shared/LanguageSelect';
import {LocaleFlag} from '@/components/shared/LocaleFlag';
import {FieldLabelMark} from '@/components/shared/RequiredMark';
import {EmptyState, ErrorNotice, LoadingRows, PermissionGate, QueryState} from '@/components/data/WorkspaceState';
import {UavHealthAnalyticsSection} from '@/components/uav/UavHealthAnalyticsSection';
import {AirspaceClearanceBadge, MissionAirspaceAdvisor} from '@/components/airspace/MissionAirspaceAdvisor';
import CustomerServicesCatalog from '@/components/catalog/CustomerServicesCatalog';
import {OPEN_SUPPORT_WIDGET_EVENT} from '@/hooks/usePublicSupport';
import {clearWelcomeFlags} from '@/lib/welcome-flag';

describe('UI primitives suite', () => {
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it('renders UavLoader immediately and after delay and disposes 3D scene on unmount', () => {
        vi.useFakeTimers();
        const {unmount} = render(<UavLoader label="Loading fleet" delayMs={100} fullScreen />);
        expect(screen.getByRole('status')).toBeTruthy();
        act(() => {
            vi.advanceTimersByTime(150);
        });
        unmount();
        expect(mocks.mountDispose).toHaveBeenCalledTimes(1);

        const {unmount: u2} = render(<UavLoader delayMs={0} />);
        u2();
        expect(mocks.mountDispose).toHaveBeenCalledTimes(2);
    });

    it('catches errors in ErrorBoundary with default and custom fallback and resets', () => {
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        let shouldThrow = true;
        function Bomb() {
            if (shouldThrow) throw new Error('Exploded');
            return <div>Recovered</div>;
        }
        render(
            <ErrorBoundary fallbackTitle="Custom Err" fallbackMessage="Try again">
                <Bomb />
            </ErrorBoundary>
        );
        expect(screen.getByText('Custom Err')).toBeTruthy();
        shouldThrow = false;
        fireEvent.click(screen.getByRole('button'));
        expect(screen.getByText('Recovered')).toBeTruthy();

        shouldThrow = true;
        render(
            <ErrorBoundary>
                <Bomb />
            </ErrorBoundary>
        );
        expect(screen.getByText('opsShared.errorBoundary.title')).toBeTruthy();
        errSpy.mockRestore();
    });

    it('renders PageSkeleton, PasswordInput, LanguageSwitcher, KpiCard, Card, Switch, LocaleFlag, RequiredMark', () => {
        render(
            <div>
                <PageSkeleton rows={2} />
                <PasswordInput id="pw" label="Password *" required leftIcon={<span>L</span>} helperText="Min 8" />
                <PasswordInput id="pw2" label="Confirm" error="Mismatch" />
                <LanguageSwitcher />
                <MetricStrip>
                    <KpiCard label="Missions" value={12} meta="+3" tone="blue" icon={<span>I</span>} />
                    <KpiCard label="Pending" tone="amber" />
                </MetricStrip>
                <Card>
                    <CardHeader>
                        <CardTitle>Title</CardTitle>
                        <CardDescription>Desc</CardDescription>
                    </CardHeader>
                    <CardContent>Body</CardContent>
                    <CardFooter>Footer</CardFooter>
                </Card>
                <Switch checked={false} onChange={vi.fn()} aria-label="Toggle" />
                <LocaleFlag locale="vi" />
                <LocaleFlag locale="en" />
                <LocaleFlag locale="ja" />
                <FieldLabelMark required />
                <FieldLabelMark optional optionalLabel="opt" />
            </div>
        );

        const pw = document.getElementById('pw') as HTMLInputElement;
        expect(pw.type).toBe('password');
        const toggleButtons = screen.getAllByRole('button');
        fireEvent.click(toggleButtons[0]);
        expect(pw.type).toBe('text');

        const langSelect = screen.getByRole('button', {name: 'Ngôn ngữ / Language'});
        fireEvent.click(langSelect);
        fireEvent.click(screen.getByRole('option', {name: 'English'}));
        expect(mocks.setLocale).toHaveBeenCalledWith('en');
    });
});

describe('Shared components suite', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
        clearWelcomeFlags();
    });

    it('renders PortalErrorView across error kinds and handles reset', () => {
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const reset = vi.fn();
        const cases: Array<Error & {status?: number; code?: string; digest?: string}> = [
            Object.assign(new Error('503'), {status: 503}),
            Object.assign(new Error('429'), {status: 429}),
            Object.assign(new Error('403'), {status: 403}),
            Object.assign(new Error('404'), {status: 404}),
            Object.assign(new Error('401'), {status: 401}),
            Object.assign(new Error('Network down'), {code: 'NETWORK_ERROR'}),
            Object.assign(new Error('Runtime fail'), {digest: 'abc123'}),
        ];
        for (const err of cases) {
            const {unmount} = render(
                <PortalErrorView error={err} reset={reset} area="customer" homeHref="/customer" inShell={false} />
            );
            const retryBtn = screen.queryByRole('button', {name: /errorPage\.retry/i});
            if (retryBtn) fireEvent.click(retryBtn);
            unmount();
        }
        expect(reset).toHaveBeenCalled();
        errSpy.mockRestore();
    });

    it('opens UnifiedFloatingLauncher menu, dispatches assistant & support events, closes on Escape/outside click', () => {
        const assistantSpy = vi.fn();
        const supportSpy = vi.fn();
        window.addEventListener(OPEN_ASSISTANT_WIDGET_EVENT, assistantSpy);
        window.addEventListener(OPEN_SUPPORT_WIDGET_EVENT, supportSpy);

        render(<UnifiedFloatingLauncher />);
        const trigger = screen.getByRole('button', {name: 'marketplaceShop.fabMenuLabel'});
        fireEvent.click(trigger);
        expect(screen.getByRole('menu')).toBeTruthy();

        fireEvent.click(screen.getByRole('menuitem', {name: /fabAiAssistant/}));
        expect(assistantSpy).toHaveBeenCalledTimes(1);

        fireEvent.click(trigger);
        fireEvent.click(screen.getByRole('menuitem', {name: /fabLiveSupport/}));
        expect(supportSpy).toHaveBeenCalledTimes(1);

        fireEvent.click(trigger);
        fireEvent.keyDown(window, {key: 'Escape'});
        expect(screen.queryByRole('menu')).toBeNull();

        fireEvent.click(trigger);
        fireEvent.mouseDown(document.body);
        expect(screen.queryByRole('menu')).toBeNull();

        window.removeEventListener(OPEN_ASSISTANT_WIDGET_EVENT, assistantSpy);
        window.removeEventListener(OPEN_SUPPORT_WIDGET_EVENT, supportSpy);
    });

    it('renders NotFoundView with public links and portalHomes match', () => {
        mocks.pathname = '/unknown';
        const {unmount} = render(
            <NotFoundView
                title="Not Found"
                detail="Missing"
                homeHref="/"
                homeLabel="Home"
                backLabel="Back"
                links={[{href: '/services', label: 'Services'}]}
                linksLabel="Useful"
                fullScreen
            />
        );
        expect(screen.getByText('Services')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /Back/}));
        unmount();

        mocks.pathname = '/customer/xyz';
        render(
            <NotFoundView
                title="Not Found"
                detail="Missing"
                homeHref="/"
                homeLabel="Home"
                backLabel="Back"
                links={[{href: '/services', label: 'Services'}]}
                portalHomes={[{prefix: '/customer', href: '/customer', label: 'Customer Home'}]}
            />
        );
        expect(screen.getByText('Customer Home')).toBeTruthy();
        expect(screen.queryByText('Services')).toBeNull();
    });

    it('renders Avatar, MissionTimeline, WelcomeBack, MapLayerToolbar, FilterSelect, LanguageSelect', () => {
        expect(avatarSrc(null)).toBeUndefined();
        expect(avatarSrc('/api/v1/users/1/avatar')).toContain('/api/v1/users/1/avatar');
        expect(avatarSrc('https://cdn.example.com/a.png')).toBe('https://cdn.example.com/a.png');
        expect(initialsOf('Nguyen Van A')).toBe('VA');
        expect(initialsOf('')).toBe('?');

        const onBasemap = vi.fn();
        const onReset = vi.fn();
        const onToggleRadius = vi.fn();
        const onFilter = vi.fn();
        const onLang = vi.fn();

        const events = Array.from({length: 6}, (_, i) => ({
            id: i + 1,
            type: 'STATUS_CHANGED',
            title: `Event ${i + 1}`,
            note: `Note ${i + 1}`,
            actor: 'Ops',
            createdAt: `2026-05-0${i + 1}T10:00:00Z`,
        }));

        render(
            <div>
                <Avatar name="Nguyen A" avatarUrl="https://cdn/a.png" size={40} />
                <MissionTimeline events={[]} />
                <MissionTimeline events={events as never} showActor />
                <WelcomeBack />
                <MapLayerToolbar
                    basemap="satellite"
                    onBasemapChange={onBasemap}
                    onResetView={onReset}
                    showStationRadius
                    onToggleStationRadius={onToggleRadius}
                    variant="overlay"
                />
                <FilterSelect
                    label="Status"
                    value="ALL"
                    onChange={onFilter}
                    options={[{value: 'ALL', label: 'All', count: 5}, {value: 'OPEN', label: 'Open'}]}
                />
                <LanguageSelect
                    value="vi"
                    onChange={onLang}
                    options={[{value: 'vi', label: 'VI'}, {value: 'en', label: 'EN'}]}
                />
                <CustomerServicesCatalog />
            </div>
        );

        // Trigger avatar error fallback
        const img = document.querySelector('img');
        if (img) fireEvent.error(img);

        // Expand timeline
        fireEvent.click(screen.getByRole('button', {name: /showAllEvents/}));
        expect(screen.getByRole('button', {name: /collapseHistory/})).toBeTruthy();

        // WelcomeBack fired once
        expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);

        // MapLayerToolbar actions
        fireEvent.click(screen.getByTitle('planner.controls.stationRadius'));
        expect(onToggleRadius).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByLabelText('planner.controls.resetView'));
        expect(onReset).toHaveBeenCalledTimes(1);

        // FilterSelect & LanguageSelect (custom flag dropdown)
        fireEvent.change(screen.getByDisplayValue('All (5)'), {target: {value: 'OPEN'}});
        expect(onFilter).toHaveBeenCalledWith('OPEN');
        const langTrigger = screen.getByRole('button', {name: 'Ngôn ngữ / Language'});
        fireEvent.click(langTrigger);
        fireEvent.keyDown(document, {key: 'Escape'});
        fireEvent.click(langTrigger);
        fireEvent.mouseDown(document.body);
        fireEvent.click(langTrigger);
        fireEvent.click(screen.getByRole('option', {name: 'EN'}));
        expect(onLang).toHaveBeenCalledWith('en');

        expect(screen.getByTestId('shop-catalog')).toBeTruthy();
    });
});

describe('WorkspaceState, UavHealthAnalyticsSection & MissionAirspaceAdvisor', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
        mocks.can.mockReturnValue(true);
        mocks.permissionsReady = true;
        mocks.permissionError = null;
    });

    it('renders WorkspaceState variants: EmptyState, LoadingRows, ErrorNotice, QueryState, PermissionGate', () => {
        const refetch = vi.fn();
        render(
            <div>
                <EmptyState detail="No rows" action={<button type="button">Add</button>} />
                <LoadingRows />
                <ErrorNotice error={null} />
                <ErrorNotice error={new ApiError(403, 'FORBIDDEN', 'Denied')} />
                <ErrorNotice error={new Error('MISSION_MEDIA_LOCKED')} />
                <ErrorNotice error={new ApiError(400, 'BAD_REQUEST', 'Invalid', undefined, undefined, {a: 'Err A', b: 'Err B'})} />
                <ErrorNotice error={new Error('Generic error')} />
                <QueryState query={{isPending: true, error: null, refetch}}><div>loaded</div></QueryState>
                <QueryState query={{isPending: false, error: new Error('Boom'), refetch}}><div>loaded</div></QueryState>
                <QueryState query={{isPending: false, error: null, refetch}}><div>loaded-ok</div></QueryState>
                <PermissionGate code="UAV_VIEW"><div>permitted</div></PermissionGate>
            </div>
        );
        expect(screen.getByText('loaded-ok')).toBeTruthy();
        expect(screen.getByText('permitted')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.state.retry'}));
        expect(refetch).toHaveBeenCalledTimes(1);

        // Permission denied / loading / error states
        mocks.can.mockReturnValue(false);
        const {rerender} = render(<PermissionGate code="SECRET"><div>no</div></PermissionGate>);
        expect(screen.getByText('opsShared.state.noAccessTitle')).toBeTruthy();

        mocks.permissionsReady = false;
        rerender(<PermissionGate code="SECRET"><div>no</div></PermissionGate>);

        mocks.permissionError = new Error('Perm fail');
        rerender(<PermissionGate code="SECRET"><div>no</div></PermissionGate>);
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.state.recheckPermissions'}));
        expect(mocks.refreshPermissions).toHaveBeenCalledTimes(1);
    });

    it('renders UavHealthAnalyticsSection loading, error, and populated tiers', () => {
        mocks.uavHealth = {isLoading: true, isError: false, data: null};
        const {rerender} = render(<UavHealthAnalyticsSection />);
        mocks.uavHealth = {isLoading: false, isError: true, data: null};
        rerender(<UavHealthAnalyticsSection />);

        const onSelect = vi.fn();
        mocks.locale = 'en';
        mocks.uavHealth = {
            isLoading: false,
            isError: false,
            data: {
                averageHealthScore: 84.6,
                optimalCount: 2,
                attentionCount: 1,
                criticalCount: 1,
                profiles: [
                    {uavId: 1, model: 'M350 RTK', serialNumber: 'SN-1', airframeClass: 'QUADCOPTER_RTK', healthScore: 90, batteryStateOfHealthPct: 95, motorHealthPct: 94, totalFlightHours: 120, completedMissionsCount: 40, estimatedBatteryCycles: 80, healthTier: 'OPTIMAL', predictedRemainingHours: 50, recommendation: 'Good'},
                    {uavId: 2, model: 'Heavy 6', serialNumber: 'SN-2', airframeClass: 'HEXACOPTER_SAR', healthScore: 72, batteryStateOfHealthPct: 80, motorHealthPct: 78, totalFlightHours: 210, completedMissionsCount: 65, estimatedBatteryCycles: 150, healthTier: 'ATTENTION', predictedRemainingHours: 12, recommendation: 'Check props'},
                    {uavId: 3, model: 'Wing X', serialNumber: 'SN-3', airframeClass: 'VTOL_FIXED_WING', healthScore: 55, batteryStateOfHealthPct: 60, motorHealthPct: 62, totalFlightHours: 400, completedMissionsCount: 99, estimatedBatteryCycles: 300, healthTier: 'CRITICAL', predictedRemainingHours: 2, recommendation: 'Service now'},
                ],
            },
        };
        rerender(<UavHealthAnalyticsSection onSelectUav={onSelect} />);
        expect(screen.getByText('M350 RTK')).toBeTruthy();
        fireEvent.click(screen.getAllByRole('button', {name: /Inspect 3D/})[0]);
        expect(onSelect).toHaveBeenCalledWith(1, 'overview');
        mocks.locale = 'vi';
    });

    it('renders MissionAirspaceAdvisor across unlocated, loading, error, clear, blocked, and permit-required states', () => {
        vi.useFakeTimers();
        const onChange = vi.fn();
        mocks.airspaceCheck = {isPending: false, isError: false, data: null};
        const {rerender} = render(<MissionAirspaceAdvisor form={{latitude: undefined, longitude: undefined, flightPlan: undefined} as never} />);
        expect(screen.getByText('airspace.advisor.pickLocation')).toBeTruthy();

        // Error state
        mocks.airspaceCheck = {isPending: false, isError: true, data: null};
        rerender(<MissionAirspaceAdvisor form={{latitude: 10.7, longitude: 106.6, flightPlan: {areaType: 'POINT', altitudeAglMeters: 80, radiusMeters: 200}} as never} />);
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(screen.getByText('airspace.advisor.loadError')).toBeTruthy();

        // PERMIT_REQUIRED with violations & enable permit button
        mocks.airspaceCheck = {
            isPending: false,
            isError: false,
            data: {
                clearance: 'PERMIT_REQUIRED',
                requiresPermit: true,
                violations: [
                    {zoneId: 1, code: 'VVTS-CTR', name: 'Tan Son Nhat', zoneType: 'RESTRICTED', authority: 'CAAV', maxAltitudeAglM: 50, distanceMeters: 0},
                    {zoneId: 2, code: 'MIL-01', name: 'Defense Zone', zoneType: 'PROHIBITED', authority: 'MOD', maxAltitudeAglM: null, distanceMeters: 450},
                ],
            },
        };
        rerender(
            <MissionAirspaceAdvisor
                form={{latitude: 10.7, longitude: 106.6, flightPlan: {areaType: 'POINT', altitudeAglMeters: 80, radiusMeters: 200, permitSupport: false}} as never}
                onChange={onChange}
            />
        );
        expect(screen.getByText('VVTS-CTR')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'airspace.advisor.enablePermitSupport'}));
        expect(onChange).toHaveBeenCalledTimes(1);
        const updater = onChange.mock.calls[0][0] as (v: {flightPlan?: {permitSupport?: boolean}}) => {flightPlan?: {permitSupport?: boolean}};
        expect(updater({flightPlan: undefined}).flightPlan?.permitSupport).toBe(true);

        // CLEAR & BLOCKED badge
        rerender(<AirspaceClearanceBadge clearance="BLOCKED" />);
        expect(screen.getByText('airspace.clearance.BLOCKED')).toBeTruthy();
        vi.useRealTimers();
    });
});
