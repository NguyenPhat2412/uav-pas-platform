// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';

const nm = vi.hoisted(() => ({
    locale: 'vi' as 'vi' | 'en' | 'ja',
    isAuthenticated: true,
    user: {id: 5, role: 'ROLE_CUSTOMER', fullName: '', username: 'alice'} as Record<string, unknown> | null,
    quotaQuery: {isPending: false, data: {planCode: 'BASIC', allowSarAi: false} as Record<string, unknown> | undefined},
    sidebarCounts: {missions: 120, notifications: 0, billing: 3} as Record<string, number>,
    forecastResults: [] as {isPending: boolean; data?: Record<string, unknown>}[],
    assistantInfo: {isPending: false, data: {enabled: true, modes: [{mode: 1, label: 'Chế độ 1', model: 'gpt-uav'}]} as Record<string, unknown> | undefined},
    assistantChatOpts: null as {onSuccess?: (r: unknown) => void; onError?: (e: unknown) => void} | null,
    assistantChatState: {isPending: false, mutate: vi.fn()},
    readMediaAttachments: vi.fn(),
    toastError: vi.fn(),
    abVariant: 'treatment' as 'control' | 'treatment',
    searchParamsStr: '',
    listingDetail: {isLoading: false, isError: false, data: null as unknown, refetch: vi.fn()},
}));

vi.mock('next/link', () => ({
    default: ({href, children, onClick, className, ...rest}: {href: string; children: ReactNode; onClick?: () => void; className?: string; [k: string]: unknown}) => (
        <a href={href} onClick={onClick} className={className} {...rest}>{children}</a>
    ),
}));
vi.mock('next/image', () => ({
    default: ({src, alt}: {src: string; alt: string}) => <img src={src} alt={alt} />,
}));
vi.mock('next/navigation', () => ({
    useSearchParams: () => new URLSearchParams(nm.searchParamsStr),
    useRouter: () => ({push: vi.fn(), replace: vi.fn()}),
    usePathname: () => '/customer/dashboard',
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: nm.locale,
        t: (k: string, p?: Record<string, unknown>) => (k.startsWith('nav.missing') ? k : p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
        formatCurrency: (n: number) => `${n} ₫`,
        formatDate: (v: Date | string) => String(v).slice(0, 16),
    }),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: nm.user,
        isAuthenticated: nm.isAuthenticated,
        can: () => true,
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {error: (...a: unknown[]) => nm.toastError(...a), success: vi.fn()},
}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useMyQuota: () => nm.quotaQuery,
}));
vi.mock('@/hooks/useSidebarCounts', () => ({
    useSidebarCounts: () => nm.sidebarCounts,
}));
vi.mock('@/components/layout/HeaderSearch', () => ({HeaderSearch: () => <div data-testid="hdr-search" />}));
vi.mock('@/components/layout/PortalSwitcher', () => ({PortalSwitcher: () => <div data-testid="portal-sw" />}));
vi.mock('@/components/ui/LanguageSwitcher', () => ({LanguageSwitcher: () => <div data-testid="lang-sw" />}));
vi.mock('@/components/layout/CollapsedNavFlyout', () => ({
    useCollapsedNavFlyout: () => ({tooltipTriggerProps: () => ({})}),
    CollapsedNavGroupTrigger: ({id, label, onNavigate, items, badge}: {id: string; label: string; onNavigate: () => void; items: {label: string; badge?: ReactNode}[]; badge?: ReactNode}) => (
        <div data-testid={id}>
            <button type="button" onClick={onNavigate}>{label}</button>
            {badge}
            {items.map(i => <span key={i.label}>{i.label}{i.badge}</span>)}
        </div>
    ),
    CollapsedNavFlyoutPortal: ({onNavigate}: {onNavigate: () => void}) => (
        <button type="button" data-testid="flyout-portal-nav" onClick={onNavigate}>portal-nav</button>
    ),
}));
vi.mock('@/lib/map-config', () => ({
    useMapConfig: () => ({config: {defaultCenter: [10.8231, 106.6297]}}),
}));
vi.mock('@/hooks/useWeather', () => ({
    useForecastTimeline: () => nm.forecastResults,
}));
vi.mock('@/hooks/useAssistant', () => ({
    useAssistantInfo: () => nm.assistantInfo,
    useAssistantChat: (opts: typeof nm.assistantChatOpts) => {
        nm.assistantChatOpts = opts;
        return nm.assistantChatState;
    },
}));
vi.mock('@/components/assistant/widget/AssistantWidgetLauncher', () => ({
    CORNER_KEY: 'uav_ast_corner',
    EXPANDED_KEY: 'uav_ast_expanded',
    isCorner: (v: unknown) => v === 'br' || v === 'bl' || v === 'tr' || v === 'tl',
    PANEL_AT: {br: '', bl: '', tr: '', tl: ''},
    PANEL_ORIGIN: {br: '', bl: '', tr: '', tl: ''},
    AssistantWidgetLauncher: ({onToggle, onCornerChange, onDraggingChange}: {onToggle: () => void; onCornerChange: (c: string) => void; onDraggingChange: (d: boolean) => void}) => (
        <div>
            <button type="button" data-testid="ast-toggle" onClick={onToggle}>toggle</button>
            <button type="button" data-testid="ast-corner" onClick={() => onCornerChange('tl')}>corner</button>
            <button type="button" data-testid="ast-drag" onClick={() => onDraggingChange(true)}>drag</button>
        </div>
    ),
}));
vi.mock('@/components/assistant/widget/AssistantWidgetHeader', () => ({
    AssistantWidgetHeader: ({subtitle, onClear, onToggleExpand, onClose}: {subtitle: string; onClear: () => void; onToggleExpand: () => void; onClose: () => void}) => (
        <div data-testid="ast-header">
            <span data-testid="ast-subtitle">{subtitle}</span>
            <button type="button" data-testid="ast-clear" onClick={onClear}>clear</button>
            <button type="button" data-testid="ast-expand" onClick={onToggleExpand}>expand</button>
            <button type="button" data-testid="ast-close" onClick={onClose}>close</button>
        </div>
    ),
}));
vi.mock('@/components/assistant/widget/AssistantWidgetMessageList', () => ({
    AssistantWidgetMessageList: ({messages, onAsk, onRetryMessage, onClose}: {
        messages: {clientKey?: string; status?: string}[];
        onAsk: (q: string) => void;
        onRetryMessage: (k: string) => void;
        onClose: () => void;
    }) => (
        <div data-testid="ast-list" data-count={messages.length}>
            <button type="button" data-testid="ast-ask-quick" onClick={() => onAsk('Xin chào')}>ask</button>
            <button type="button" data-testid="ast-retry-missing" onClick={() => onRetryMessage('none')}>retry-miss</button>
            <button type="button" data-testid="ast-retry-first" onClick={() => {
                const failed = messages.find(x => x.status === 'failed' && x.clientKey);
                if (failed?.clientKey) onRetryMessage(failed.clientKey);
            }}>retry-first</button>
            <button type="button" data-testid="ast-list-close" onClick={onClose}>lclose</button>
        </div>
    ),
}));
vi.mock('@/components/assistant/widget/AssistantWidgetComposer', () => ({
    readMediaAttachments: (...a: unknown[]) => nm.readMediaAttachments(...a),
    AssistantWidgetComposer: ({pending, onDraftChange, onAttachFiles, onRemoveAttachment, onSubmit}: {
        pending: {id: string}[];
        onDraftChange: (v: string) => void;
        onAttachFiles: (f: File[]) => void;
        onRemoveAttachment: (id: string) => void;
        onSubmit: () => void;
    }) => (
        <div data-testid="ast-composer" data-pending={pending.length}>
            <button type="button" data-testid="ast-set-draft" onClick={() => onDraftChange('Câu hỏi')}>draft</button>
            <button type="button" data-testid="ast-attach-txt" onClick={() => onAttachFiles([new File(['a'], 'a.txt', {type: 'text/plain'})])}>att-txt</button>
            <button type="button" data-testid="ast-attach-img" onClick={() => onAttachFiles([new File(['a'], 'a.png', {type: 'image/png'})])}>att-img</button>
            <button type="button" data-testid="ast-rm-att" onClick={() => pending[0] && onRemoveAttachment(pending[0].id)}>rm-att</button>
            <button type="button" data-testid="ast-submit" onClick={onSubmit}>submit</button>
        </div>
    ),
}));
vi.mock('@/lib/experiments/ab-experiments', () => ({
    useAbExperiment: () => nm.abVariant,
    trackAbEvent: vi.fn(),
}));
vi.mock('@/hooks/useMarketplace', () => ({
    usePublicListingDetail: () => nm.listingDetail,
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <div data-testid="pg">{children}</div>,
}));
vi.mock('@/components/marketplace/booking/ProjectSubscriptionWizardDialog', () => ({
    ProjectSubscriptionWizardDialog: ({open, onClose}: {open: boolean; onClose: () => void}) =>
        open ? <div data-testid="svc-wizard"><button type="button" data-testid="svc-wiz-close" onClick={onClose}>close</button></div> : null,
}));

import {CustomerNavSidebar} from '@/components/customer/CustomerNavSidebar';
import {HomeWeatherWidget} from '@/components/weather/HomeWeatherWidget';
import {AssistantWidget} from '@/components/assistant/widget/AssistantWidget';
import {OPEN_ASSISTANT_WIDGET_EVENT} from '@/components/shared/UnifiedFloatingLauncher';
import {localizeOfficialListingTitle, MarketplaceListingCard, resolveListingPhoto} from '@/components/marketplace/catalog/MarketplaceListingCard';
import CustomerServiceDetailPage from '@/components/marketplace/booking/CustomerServiceDetailView';

describe('CustomerNavSidebar branch coverage', () => {
    beforeEach(() => {
        nm.quotaQuery = {isPending: false, data: {planCode: 'BASIC', allowSarAi: false}};
        nm.sidebarCounts = {missions: 120, notifications: 0, billing: 3};
    });
    afterEach(cleanup);

    it('covers expanded + open drawer + collapsed rail, 99+ badges, PRO/ENTERPRISE crowns, group toggles, and close clicks', () => {
        const setOpen = vi.fn();
        const toggleCollapsed = vi.fn();
        const visibleNav = [
            {href: '/customer/dashboard', key: 'dashboard', defaultLabel: 'Dashboard', group: 'overview'},
            {href: '/customer/missions', key: 'missions', defaultLabel: 'Missions', group: 'missions', badge: 'missions', requiredPlan: 'PRO'},
            {href: '/customer/analytics', key: 'missingKey', defaultLabel: 'Analytics', group: 'missions', requiredPlan: 'ENTERPRISE'},
            {href: '/customer/billing', key: 'billing', defaultLabel: 'Billing', group: 'services', badge: 'billing'},
        ] as never;

        // Expanded + mobile drawer open
        const r1 = render(
            <CustomerNavSidebar
                sidebar={{
                    open: true,
                    setOpen,
                    railCollapsed: false,
                    peeking: false,
                    peekProps: {},
                    toggleCollapsed,
                    shortcut: 'Ctrl+B',
                    rail: {current: null},
                    navList: vi.fn(),
                }}
                visibleNav={visibleNav}
                activeNav={visibleNav[1]}
                searchItems={[]}
            />,
        );
        expect(screen.getByText('99+')).toBeTruthy();
        expect(screen.getByText('ENT')).toBeTruthy();
        // Brand link click, close button click, backdrop click, nav link click, group toggle
        fireEvent.click(screen.getByLabelText('UAV PAS'));
        const closeBtns = screen.getAllByLabelText('shell.closeNavigation');
        closeBtns.forEach(btn => fireEvent.click(btn));
        fireEvent.click(screen.getByText('Missions'));
        fireEvent.click(screen.getByText('nav.groups.missions'));
        expect(setOpen).toHaveBeenCalledWith(false);
        r1.unmount();

        // Mobile-only drawer (desktop uses horizontal topbar in CustomerLayout)
        render(
            <CustomerNavSidebar
                sidebar={{
                    open: false,
                    setOpen,
                    railCollapsed: true,
                    peeking: false,
                    peekProps: {},
                    toggleCollapsed,
                    shortcut: 'Ctrl+B',
                    rail: {current: null},
                    navList: vi.fn(),
                }}
                visibleNav={visibleNav}
                activeNav={visibleNav[0]}
                searchItems={[]}
            />,
        );
        expect(screen.queryByLabelText('shell.expandSidebar')).toBeNull();
        expect(document.getElementById('customer-navigation')?.className).toContain('lg:hidden');
    });
});

describe('HomeWeatherWidget branch coverage', () => {
    afterEach(cleanup);

    it('covers loading, error, night/dark sky with null metrics, day/light sky with slot selection & day offsets', () => {
        // 1. Pending skeleton
        nm.forecastResults = [{isPending: true}];
        const r1 = render(<HomeWeatherWidget detailsHref="/customer/weather" />);
        expect(screen.getByLabelText('common.loading')).toBeTruthy();
        r1.unmount();

        // 2. Error / !data
        nm.forecastResults = [{isPending: false, data: undefined}];
        const r2 = render(<HomeWeatherWidget detailsHref="/customer/weather" />);
        expect(screen.getByRole('alert')).toBeTruthy();
        r2.unmount();

        // 3. Night dark sky + null wind/rain/vis/temp + mixed loaded/loading slots
        const nightSlot = {
            clearance: 'NO_GO',
            weatherCode: 0,
            evaluatedTime: '2026-05-10T22:00:00',
            temperatureC: null,
            windSpeed80mMs: null,
            windSpeed10mMs: null,
            effectiveMaxWindMs: 10,
            windDirectionDeg: null,
            precipitationProbabilityPct: null,
            precipitationMm: null,
            visibilityMeters: null,
        };
        const daySlot = {
            clearance: 'GO',
            weatherCode: 2,
            evaluatedTime: '2026-05-10T10:00:00',
            temperatureC: 29.4,
            windSpeed80mMs: 4,
            windSpeed10mMs: 3,
            effectiveMaxWindMs: 12,
            windDirectionDeg: 90,
            precipitationProbabilityPct: 10,
            precipitationMm: 0,
            visibilityMeters: 10000,
        };
        nm.forecastResults = [
            {isPending: false, data: nightSlot},
            {isPending: false, data: nightSlot},
            {isPending: false, data: daySlot},
            {isPending: false, data: undefined},
            {isPending: false, data: {...daySlot, clearance: 'CAUTION'}},
        ];
        const r3 = render(<HomeWeatherWidget detailsHref="/customer/weather" />);
        // Step days: yesterday (-1), tomorrow (+1), nextDay (+2 -> titleDate), prevDay
        fireEvent.click(screen.getByText('weather.workspace.yesterday'));
        fireEvent.click(screen.getByText('weather.workspace.tomorrowDay'));
        fireEvent.click(screen.getByLabelText('weather.workspace.nextDay'));
        fireEvent.click(screen.getByLabelText('weather.workspace.prevDay'));
        // Click a slot tile twice to select then deselect
        const slotButtons = screen.getAllByRole('button').filter(b => b.getAttribute('aria-pressed') !== null);
        const lastSlotBtn = slotButtons[slotButtons.length - 1];
        fireEvent.click(lastSlotBtn);
        fireEvent.click(lastSlotBtn);
        r3.unmount();

        // 4. Daytime light sky with non-null metrics
        nm.forecastResults = [
            {isPending: false, data: daySlot},
            {isPending: false, data: daySlot},
        ];
        render(<HomeWeatherWidget detailsHref="/customer/weather" />);
        expect(screen.getAllByText('29°').length).toBeGreaterThanOrEqual(1);
    });
});

describe('AssistantWidget branch coverage', () => {
    beforeEach(() => {
        sessionStorage.clear();
        localStorage.clear();
        nm.isAuthenticated = true;
        nm.user = {id: 5, role: 'ROLE_CUSTOMER', fullName: '', username: 'alice'};
        nm.assistantInfo = {isPending: false, data: {enabled: true, modes: [{mode: 1, label: 'Trợ lý', model: 'gpt-uav'}]}};
        nm.assistantChatState = {isPending: false, mutate: vi.fn()};
        nm.readMediaAttachments.mockReset();
        nm.toastError.mockReset();
    });
    afterEach(cleanup);

    it('covers unauthenticated, history/thread hydration, drag/drop, attach limit/unreadable, ask, retry, callbacks, expand, clear, Escape', async () => {
        // 1. Unauthenticated -> null
        nm.isAuthenticated = false;
        const r0 = render(<AssistantWidget portal="CUSTOMER" />);
        expect(r0.container.firstChild).toBeNull();
        r0.unmount();

        // 2. Seed localStorage corner/expanded & sessionStorage history (with 'sending' -> converted to 'failed' & an image message)
        nm.isAuthenticated = true;
        localStorage.setItem('uav_ast_corner', 'bl');
        localStorage.setItem('uav_ast_expanded', '1');
        sessionStorage.setItem('uav_assistant_thread:ADMIN:5', '42');
        sessionStorage.setItem(
            'uav_assistant_history:ADMIN:5',
            JSON.stringify([
                {role: 'user', content: 'Old', clientKey: 'k1', status: 'sending', images: [{kind: 'image', name: 'a.png', src: 's', thumb: 't'}]},
            ]),
        );

        render(<AssistantWidget portal="ADMIN" />);
        // Open via window event
        act(() => {
            window.dispatchEvent(new Event(OPEN_ASSISTANT_WIDGET_EVENT));
        });
        expect(screen.getByTestId('ast-subtitle').textContent).toBe('gpt-uav');

        // Retry missing key (ignored) & retry failed k1 (mutates)
        fireEvent.click(screen.getByTestId('ast-retry-missing'));
        fireEvent.click(screen.getByTestId('ast-retry-first'));
        expect(nm.assistantChatState.mutate).toHaveBeenCalledTimes(1);

        // Trigger onError (ApiError with code & plain Error) and onSuccess
        act(() => {
            nm.assistantChatOpts?.onError?.(new ApiError(429, 'Lim', 'rate', '/a', 'QUOTA_EXCEEDED'));
            nm.assistantChatOpts?.onError?.(new Error('net'));
            nm.assistantChatOpts?.onSuccess?.({reply: 'Trả lời AI', conversationId: 99});
        });

        // Attach non-media (ignored), attach media (invokes limit & unreadable callbacks + returns pending item)
        fireEvent.click(screen.getByTestId('ast-attach-txt'));
        nm.readMediaAttachments.mockImplementationOnce(async (_files: File[], _len: number, onLimit: () => void, onUnreadable: (n: string) => void) => {
            onLimit();
            onUnreadable('bad.png');
            return [{id: 'att-1', kind: 'image', name: 'a.png', src: 's', thumb: 't', data: 'd'}];
        });
        fireEvent.click(screen.getByTestId('ast-attach-img'));
        await waitFor(() => expect(screen.getByTestId('ast-composer').getAttribute('data-pending')).toBe('1'));
        expect(nm.toastError).toHaveBeenCalled();

        // Submit attachment-only (empty draft -> uses attachmentOnly text)
        fireEvent.click(screen.getByTestId('ast-submit'));
        expect(nm.assistantChatState.mutate).toHaveBeenCalledTimes(2);

        // Attach & remove attachment
        nm.readMediaAttachments.mockResolvedValueOnce([{id: 'att-2', kind: 'image', name: 'b.png', src: 's', thumb: 't', data: 'd'}]);
        fireEvent.click(screen.getByTestId('ast-attach-img'));
        await waitFor(() => expect(screen.getByTestId('ast-composer').getAttribute('data-pending')).toBe('1'));
        fireEvent.click(screen.getByTestId('ast-rm-att'));
        expect(screen.getByTestId('ast-composer').getAttribute('data-pending')).toBe('0');

        // Drag over, drag leave, drop, expand, clear, Escape
        const dialog = screen.getByRole('dialog');
        fireEvent.dragOver(dialog);
        fireEvent.dragLeave(dialog);
        fireEvent.drop(dialog, {dataTransfer: {files: []}});
        fireEvent.click(screen.getByTestId('ast-expand'));
        fireEvent.click(screen.getByTestId('ast-clear'));
        fireEvent.keyDown(dialog, {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();

        // Launcher toggle, corner, drag
        fireEvent.click(screen.getByTestId('ast-toggle'));
        fireEvent.click(screen.getByTestId('ast-corner'));
        fireEvent.click(screen.getByTestId('ast-drag'));
        fireEvent.click(screen.getByTestId('ast-close'));
    });

    it('covers corrupted sessionStorage history fallback', () => {
        sessionStorage.setItem('uav_assistant_history:CUSTOMER:5', '{bad-json');
        sessionStorage.setItem('uav_assistant_thread:CUSTOMER:5', 'abc');
        render(<AssistantWidget portal="CUSTOMER" hideLauncher />);
        expect(screen.queryByTestId('ast-toggle')).toBeNull();
    });
});

describe('MarketplaceListingCard & CustomerServiceDetailView branch coverage', () => {
    beforeEach(() => {
        nm.locale = 'vi';
        nm.abVariant = 'treatment';
        nm.searchParamsStr = '';
        nm.quotaQuery = {isPending: false, data: {planCode: 'BASIC', allowSarAi: false}};
        nm.listingDetail = {isLoading: false, isError: false, data: null, refetch: vi.fn()};
    });
    afterEach(cleanup);

    it('covers MarketplaceListingCard helpers, card clicks, image error fallback, all lease/pricing variants', () => {
        expect(localizeOfficialListingTitle('Data Collection', 'vi')).toContain('Thu thập');
        expect(localizeOfficialListingTitle('Data Collection', 'ja')).toContain('UAV');
        expect(localizeOfficialListingTitle('Data Collection', 'en')).toBe('Data Collection');
        expect(localizeOfficialListingTitle('Custom Title', 'vi')).toBe('Custom Title');

        expect(resolveListingPhoto({coverImageUrl: '/images/usgs-plum-island-team.jpg', missionType: 'AREA_INSPECTION', title: 'X'}, false)).toBeNull();
        expect(resolveListingPhoto({coverImageUrl: '', missionType: 'UNKNOWN' as never, title: 'X'}, true)?.src).toBe('/images/hero-slides/uav-hero-1.webp');
        expect(resolveListingPhoto({coverImageUrl: 'https://cdn.uav.vn/c.jpg', missionType: 'AREA_INSPECTION', title: 'X'}, false)?.src).toBe('https://cdn.uav.vn/c.jpg');
        expect(resolveListingPhoto({coverImageUrl: '/api/v1/public/marketplace/covers/77', missionType: 'AREA_INSPECTION', title: 'X'}, false)?.src).toContain('/api/v1/public/marketplace/covers/77');

        // Card 1: WET_LEASE, PER_DAY, deliverySlaHours=null, reviewCount=0, official title, img onError, clicks on image/title/cta
        const r1 = render(
            <MarketplaceListingCard
                mode="public"
                item={{
                    id: 1,
                    slug: 'wet-lease-1',
                    title: '3D Mapping',
                    listingType: 'WET_LEASE',
                    missionType: 'DATA_COLLECTION',
                    pricingModel: 'PER_DAY',
                    basePriceVnd: 2_000_000,
                    province: 'Hà Nội',
                    coverImageUrl: 'https://cdn.uav.vn/ok.jpg',
                    deliverySlaHours: null,
                    ratingAvg: 0,
                    reviewCount: 0,
                    providerVerificationStatus: 'VERIFIED',
                } as never}
            />,
        );
        const img = screen.getByRole('img');
        fireEvent.error(img);
        const links = screen.getAllByRole('link');
        links.forEach(l => fireEvent.click(l));
        r1.unmount();

        // Card 2: DRY_LEASE, PER_PACKAGE, control variant, deliverySlaHours=24, reviews > 0, portal mode
        nm.abVariant = 'control';
        render(
            <MarketplaceListingCard
                mode="portal"
                item={{
                    id: 2,
                    slug: 'dry-2',
                    title: 'Thuê UAV',
                    listingType: 'DRY_LEASE',
                    missionType: 'EMERGENCY_SAR',
                    pricingModel: 'PER_PACKAGE',
                    basePriceVnd: 5_000_000,
                    province: 'TP.HCM',
                    coverImageUrl: null,
                    deliverySlaHours: 24,
                    ratingAvg: 4.8,
                    reviewCount: 12,
                    providerVerificationStatus: 'PENDING',
                } as never}
            />,
        );
        expect(screen.getByText('24h')).toBeTruthy();
        expect(screen.getByText('4.8 (12)')).toBeTruthy();
    });

    it('covers CustomerServiceDetailView loading, error+retry, notFound, carousel keys/buttons, img error, reviews, plan lock, and wizard open/close', () => {
        // Loading
        nm.listingDetail.isLoading = true;
        const r1 = render(<CustomerServiceDetailPage slug="s1" />);
        expect(screen.getByLabelText('common.loading')).toBeTruthy();
        r1.unmount();

        // Error + retry
        nm.listingDetail.isLoading = false;
        nm.listingDetail.isError = true;
        const r2 = render(<CustomerServiceDetailPage slug="s1" />);
        fireEvent.click(screen.getByText('common.retry'));
        expect(nm.listingDetail.refetch).toHaveBeenCalled();
        r2.unmount();

        // Not found
        nm.listingDetail.isError = false;
        nm.listingDetail.data = {listing: null, reviews: []};
        const r3 = render(<CustomerServiceDetailPage slug="s1" />);
        expect(screen.getByText('marketplaceShop.notFoundTitle')).toBeTruthy();
        r3.unmount();

        // Populated unlocked with subscribe=1&units=3&projectId=7, custom deliverablesSummary, reviews populated
        nm.searchParamsStr = 'subscribe=1&units=3&projectId=7';
        nm.quotaQuery = {isPending: false, data: {planCode: 'ENTERPRISE', allowSarAi: true}};
        nm.listingDetail.data = {
            listing: {
                id: 9,
                slug: 's1',
                title: 'Area Inspection',
                summary: 'Mô tả gói bay',
                listingType: 'FLIGHT_SERVICE',
                missionType: 'AREA_INSPECTION',
                pricingModel: 'PER_HECTARE',
                basePriceVnd: 1_200_000,
                province: 'Đồng Nai',
                serviceRadiusKm: 50,
                deliverySlaHours: null,
                minBookingUnits: 2,
                deliverablesSummary: 'Ảnh trực giao; Mô hình 3D',
                ratingAvg: 4.9,
                reviewCount: 3,
                providerVerificationStatus: 'VERIFIED',
            },
            reviews: [{id: 1, customerName: 'Minh', overallRating: 5, comment: 'Rất chuyên nghiệp'}],
        };
        const r4 = render(<CustomerServiceDetailPage slug="s1" />);
        expect(screen.getByText('Ảnh trực giao')).toBeTruthy();
        expect(screen.getByTestId('svc-wizard')).toBeTruthy();
        fireEvent.click(screen.getByTestId('svc-wiz-close'));
        expect(screen.queryByTestId('svc-wizard')).toBeNull();

        // Carousel keyboard + button clicks + image error
        const carousel = document.querySelector('[aria-roledescription="carousel"]')!;
        fireEvent.keyDown(carousel, {key: 'ArrowRight'});
        fireEvent.keyDown(carousel, {key: 'ArrowLeft'});
        fireEvent.click(screen.getByLabelText('publicSite.catalog.nextPage'));
        fireEvent.click(screen.getByLabelText('publicSite.catalog.prevPage'));
        fireEvent.error(screen.getByRole('img'));
        r4.unmount();

        // Locked plan (EMERGENCY_SAR on BASIC plan) + empty reviews with provider reviewCount > 0
        nm.searchParamsStr = '';
        nm.quotaQuery = {isPending: false, data: {planCode: 'BASIC', allowSarAi: false}};
        nm.listingDetail.data = {
            listing: {
                id: 10,
                slug: 'sar-1',
                title: 'SAR Emergency',
                listingType: 'FLIGHT_SERVICE',
                missionType: 'EMERGENCY_SAR',
                pricingModel: 'PER_HOUR',
                basePriceVnd: 3_000_000,
                province: 'Đà Nẵng',
                serviceRadiusKm: 100,
                deliverySlaHours: 6,
                minBookingUnits: 1,
                deliverablesSummary: '',
                ratingAvg: 4.7,
                reviewCount: 5,
                providerVerificationStatus: 'VERIFIED',
            },
            reviews: [],
        };
        render(<CustomerServiceDetailPage slug="sar-1" />);
        expect(screen.getByText(/marketplaceShop\.reviewsEmptyWithProviderRating/)).toBeTruthy();
    });
});
