// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {Home} from 'lucide-react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import {defaultFlightPlan} from '@/types/flight-plan.types';

const sm = vi.hoisted(() => ({
    canViewMission: true,
    routerPush: vi.fn(),
    routerReplace: vi.fn(),
    logout: vi.fn(async () => undefined),
    toastSuccess: vi.fn(),
    confirmVal: true,
    sitesQuery: {data: [] as unknown[]},
    createSite: {isPending: false, mutateAsync: vi.fn()},
    deleteSite: {isPending: false, mutateAsync: vi.fn()},
    analyticsQuery: {isPending: false, isError: false, data: null as unknown},
    deletionPolicy: {isPending: false, isError: false, data: null as unknown, refetch: vi.fn()},
    deleteOpts: null as {onSuccess?: (r: {message?: string}) => Promise<void> | void; onError?: (e: unknown) => void} | null,
    deleteMutation: {isPending: false, mutate: vi.fn()},
}));

vi.mock('next/link', () => ({
    default: ({href, children, onClick, className, ...rest}: {href: string; children: ReactNode; onClick?: (e: React.MouseEvent) => void; className?: string; [k: string]: unknown}) => (
        <a href={href} onClick={onClick} className={className} {...rest}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: sm.routerPush, replace: sm.routerReplace}),
}));
vi.mock('next/dynamic', () => ({
    default: () => ({points}: {points: unknown[]}) => <div data-testid="mission-map">{points.length}</div>,
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
        formatDate: (v: Date | string) => String(v).slice(0, 10),
    }),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({can: () => sm.canViewMission, logout: sm.logout}),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {success: (...a: unknown[]) => sm.toastSuccess(...a)},
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(async () => sm.confirmVal),
}));
vi.mock('@/hooks/useDialogFocusTrap', () => ({useDialogFocusTrap: vi.fn()}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useSavedFlightSites: () => sm.sitesQuery,
    useMissionActions: () => ({createSite: sm.createSite, deleteSite: sm.deleteSite}),
}));
vi.mock('@/hooks/useCustomerAnalytics', () => ({
    useCustomerAnalytics: () => sm.analyticsQuery,
}));
vi.mock('@/hooks/useProfile', () => ({
    useAccountDeletionPolicy: () => sm.deletionPolicy,
    useDeleteOwnAccount: (opts: typeof sm.deleteOpts) => {
        sm.deleteOpts = opts;
        return sm.deleteMutation;
    },
}));

import {SavedFlightSitesBar} from '@/components/mission/customer/SavedFlightSitesBar';
import {
    CustomerAnalytics,
    CustomerOperationalInsights,
    CustomerUpcomingStrip,
} from '@/components/dashboard/CustomerAnalytics';
import {AccountDeletionCard} from '@/components/profile/AccountDeletionCard';
import {WorkspaceTabs} from '@/components/layout/WorkspaceTabs';

describe('SavedFlightSitesBar branch coverage', () => {
    beforeEach(() => {
        sm.sitesQuery = {data: []};
        sm.createSite = {isPending: false, mutateAsync: vi.fn()};
        sm.deleteSite = {isPending: false, mutateAsync: vi.fn()};
    });
    afterEach(cleanup);

    it('covers missingCoords, save dialog validation/error/non-Error/success/cancel, apply, and confirm delete success/error', async () => {
        const onApply = vi.fn();

        // 1. No coords -> missingCoords error
        const r0 = render(<SavedFlightSitesBar form={{title: '', locationName: '', missionType: 'MAPPING'} as never} onApply={onApply} />);
        fireEvent.click(screen.getByText('capabilities.flightSites.saveCurrent'));
        expect(screen.getByText('capabilities.flightSites.missingCoords')).toBeTruthy();
        r0.unmount();

        // 2. With coords & populated sites (with & without flightPlan)
        sm.sitesQuery.data = [
            {id: 1, name: 'Bãi A', locationName: 'Đồng Nai', defaultMissionType: 'MAPPING', flightPlan: {areaType: 'POLYGON', altitudeAglMeters: 100}},
            {id: 2, name: 'Bãi B', locationName: 'Hà Nội', defaultMissionType: 'INSPECTION', flightPlan: null},
        ];
        sm.createSite.mutateAsync
            .mockRejectedValueOnce(new Error('Save fail'))
            .mockRejectedValueOnce('plain-err')
            .mockResolvedValueOnce({id: 3, name: 'Bãi mới'});
        sm.deleteSite.mutateAsync
            .mockRejectedValueOnce(new Error('Del fail'))
            .mockRejectedValueOnce('del-str')
            .mockResolvedValueOnce({});

        render(
            <SavedFlightSitesBar
                form={{
                    title: 'NV 1',
                    locationName: 'Biên Hòa',
                    latitude: 10.9,
                    longitude: 106.8,
                    missionType: 'MAPPING',
                    notes: 'Ghi chú',
                    flightPlan: {...defaultFlightPlan(), areaType: 'POLYGON', vertices: [[10.9, 106.8], [10.91, 106.8], [10.91, 106.81]]},
                } as never}
                onApply={onApply}
            />,
        );

        // Apply site
        fireEvent.click(screen.getAllByText('capabilities.flightSites.apply')[0]);
        expect(onApply).toHaveBeenCalled();

        // Open save -> edit name -> error, non-Error, success
        fireEvent.click(screen.getByText('capabilities.flightSites.saveCurrent'));
        const nameInput = screen.getByPlaceholderText('capabilities.flightSites.namePlaceholder');
        fireEvent.change(nameInput, {target: {value: 'Bãi mới'}});
        fireEvent.click(screen.getByText('capabilities.flightSites.saveConfirm'));
        await waitFor(() => expect(screen.getByText('Save fail')).toBeTruthy());
        fireEvent.click(screen.getByText('capabilities.flightSites.saveConfirm'));
        await waitFor(() => expect(screen.getByText('missionDetail.actionFailed')).toBeTruthy());
        fireEvent.click(screen.getByText('capabilities.flightSites.saveConfirm'));
        await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Bãi mới'));

        // Reopen save & cancel
        fireEvent.click(screen.getByText('capabilities.flightSites.saveCurrent'));
        fireEvent.click(screen.getByText('capabilities.flightSites.cancel'));

        // Delete site: Error, non-Error, success
        const delBtn = screen.getByLabelText('capabilities.flightSites.deleteConfirm Bãi A');
        fireEvent.click(delBtn);
        fireEvent.click(screen.getByText('capabilities.flightSites.deleteConfirm'));
        await waitFor(() => expect(screen.getByText('Del fail')).toBeTruthy());

        fireEvent.click(delBtn);
        fireEvent.click(screen.getByText('capabilities.flightSites.deleteConfirm'));
        await waitFor(() => expect(screen.getByText('missionDetail.actionFailed')).toBeTruthy());

        fireEvent.click(delBtn);
        fireEvent.click(screen.getByText('capabilities.flightSites.deleteConfirm'));
        await waitFor(() => expect(screen.getByText('capabilities.flightSites.deletedToast')).toBeTruthy());
    });
});

describe('CustomerAnalytics branch coverage', () => {
    beforeEach(() => {
        sm.canViewMission = true;
        sm.analyticsQuery = {isPending: false, isError: false, data: null};
    });
    afterEach(cleanup);

    it('covers permission guard, loading, error, empty vs full Body, Quota tiers, OperationalInsights & UpcomingStrip', () => {
        // No permission -> null
        sm.canViewMission = false;
        const r0 = render(<CustomerAnalytics />);
        expect(r0.container.firstChild).toBeNull();
        r0.unmount();

        // Pending
        sm.canViewMission = true;
        sm.analyticsQuery.isPending = true;
        const r1 = render(<CustomerAnalytics />);
        expect(screen.getByLabelText('dashboard.analytics.loading')).toBeTruthy();
        r1.unmount();

        // Error
        sm.analyticsQuery.isPending = false;
        sm.analyticsQuery.isError = true;
        const r2 = render(<CustomerAnalytics />);
        expect(screen.getByRole('alert')).toBeTruthy();
        r2.unmount();

        // Empty analytics data -> hits EmptyHint, noSpend, noOutcomes, noServices, noLocations
        const emptyData = {
            quota: null,
            pipeline: {waiting: 0, scheduled: 0, active: 0, draft: 0},
            turnaround: {sampleSize: 0, submitToConfirm: null, submitToComplete: null},
            upcoming: [],
            missionsByMonth: [{month: '2026-05', completed: 0, stopped: 0}],
            spendByMonth: [{month: '2026-05', paid: 0, outstanding: 0}],
            outcomes: {completed: 0, failed: 0, cancelled: 0, rejected: 0, reasons: []},
            topServices: [],
            locations: [],
        };
        sm.analyticsQuery = {isPending: false, isError: false, data: emptyData};
        const r3 = render(
            <>
                <CustomerAnalytics />
                <CustomerOperationalInsights data={emptyData as never} isPending={false} />
                <CustomerUpcomingStrip data={emptyData as never} isPending={false} />
            </>,
        );
        expect(screen.getByText('dashboard.analytics.noMissions')).toBeTruthy();
        expect(screen.getByText('dashboard.analytics.noUpcoming')).toBeTruthy();
        expect(screen.getByText('dashboard.analytics.noQuota')).toBeTruthy();
        r3.unmount();

        // Pending OperationalInsights & UpcomingStrip
        const r4 = render(
            <>
                <CustomerOperationalInsights isPending={true} />
                <CustomerUpcomingStrip isPending={true} />
            </>,
        );
        r4.unmount();

        // Full analytics data with all map colors, reasons, quota variants (exhausted, runsOutFirst, enough)
        const fullData = {
            quota: {planName: 'PRO', used: 100, limit: 100, daysLeftInCycle: 10, cycleEnd: '2026-05-30', projectedDaysToLimit: 0},
            pipeline: {waiting: 2, scheduled: 1, active: 1, draft: 1},
            turnaround: {sampleSize: 5, submitToConfirm: 12, submitToComplete: 72},
            upcoming: [
                {id: 1, code: 'M-1', title: 'Bay A', location: 'Đồng Nai', startTime: '2026-05-12T08:00:00Z', status: 'READY'},
                {id: 2, code: 'M-2', title: 'Bay B', location: '', startTime: '2026-05-13T08:00:00Z', status: 'SCHEDULED'},
            ],
            missionsByMonth: [{month: '2026-05', completed: 4, stopped: 1}],
            spendByMonth: [{month: '2026-05', paid: 5_000_000, outstanding: 1_000_000}],
            outcomes: {completed: 4, failed: 1, cancelled: 1, rejected: 0, reasons: [{reason: 'WEATHER', count: 1}]},
            topServices: [{name: 'Mapping', count: 5}],
            locations: [
                {id: 1, lat: 10.9, lng: 106.8, status: 'COMPLETED'},
                {id: 2, lat: 10.9, lng: 106.8, status: 'FAILED'},
                {id: 3, lat: 10.9, lng: 106.8, status: 'DRAFT'},
                {id: 4, lat: 10.9, lng: 106.8, status: 'IN_PROGRESS'},
            ],
        };
        sm.analyticsQuery = {isPending: false, isError: false, data: fullData};
        const r5 = render(
            <>
                <CustomerAnalytics />
                <CustomerOperationalInsights data={fullData as never} isPending={false} />
                <CustomerUpcomingStrip data={fullData as never} isPending={false} />
            </>,
        );
        expect(screen.getByText('dashboard.analytics.quotaExhausted')).toBeTruthy();
        expect(screen.getByTestId('mission-map').textContent).toBe('4');
        r5.unmount();

        // Quota runsOutFirst (ratio >= 0.8) & quota enough (ratio < 0.8)
        const r6 = render(
            <CustomerOperationalInsights
                data={{...fullData, quota: {planName: '', used: 85, limit: 100, daysLeftInCycle: 15, cycleEnd: null, projectedDaysToLimit: 5}} as never}
                isPending={false}
            />,
        );
        expect(screen.getByText(/dashboard\.analytics\.quotaRunsOut/)).toBeTruthy();
        r6.unmount();

        render(
            <CustomerOperationalInsights
                data={{...fullData, quota: {planName: 'PRO', used: 20, limit: 100, daysLeftInCycle: 15, cycleEnd: '2026-05-30', projectedDaysToLimit: 30}} as never}
                isPending={false}
            />,
        );
        expect(screen.getByText('dashboard.analytics.quotaEnough')).toBeTruthy();
    });
});

describe('AccountDeletionCard & WorkspaceTabs branch coverage', () => {
    beforeEach(() => {
        sm.routerPush.mockReset();
        sm.routerReplace.mockReset();
        sm.logout.mockReset();
        sm.toastSuccess.mockReset();
        sm.confirmVal = true;
        sm.deletionPolicy = {isPending: false, isError: false, data: null, refetch: vi.fn()};
        sm.deleteMutation = {isPending: false, mutate: vi.fn()};
    });
    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it('covers AccountDeletionCard loading, error+retry, disabled, ineligible badges, dialog submit, field/generic errors, and onSuccess', async () => {
        // Loading
        sm.deletionPolicy.isPending = true;
        const r1 = render(<AccountDeletionCard />);
        expect(screen.getByText('accountDeletion.loading')).toBeTruthy();
        r1.unmount();

        // Error + retry
        sm.deletionPolicy.isPending = false;
        sm.deletionPolicy.isError = true;
        const r2 = render(<AccountDeletionCard />);
        fireEvent.click(screen.getByText('common.retry'));
        expect(sm.deletionPolicy.refetch).toHaveBeenCalled();
        r2.unmount();

        // Disabled policy
        sm.deletionPolicy.isError = false;
        sm.deletionPolicy.data = {enabled: false, mode: 'ANONYMIZE', noticeMessage: ''};
        const r3 = render(<AccountDeletionCard />);
        expect(screen.getByText('accountDeletion.disabledNotice')).toBeTruthy();
        r3.unmount();

        // Ineligible with active missions & unpaid invoices
        sm.deletionPolicy.data = {
            enabled: true,
            mode: 'HARD_DELETE',
            eligible: false,
            ineligibleReason: '',
            noticeMessage: 'Cảnh báo xóa',
            activeMissionCount: 2,
            unpaidInvoiceCount: 1,
        };
        const r4 = render(<AccountDeletionCard />);
        expect(screen.getByText('accountDeletion.ineligibleFallback')).toBeTruthy();
        r4.unmount();

        // Eligible HARD_DELETE with password + reason required -> open dialog, fill fields, submit, test onError (field + generic) & onSuccess
        sm.deletionPolicy.data = {
            enabled: true,
            mode: 'ANONYMIZE',
            eligible: true,
            confirmationPhrase: 'DELETE',
            requirePassword: true,
            hasPassword: true,
            requireReason: true,
            noticeMessage: 'Không thể khôi phục',
            activeMissionCount: 0,
            unpaidInvoiceCount: 0,
        };
        render(<AccountDeletionCard />);
        fireEvent.click(screen.getByText('accountDeletion.openAction'));
        expect(screen.getByRole('dialog')).toBeTruthy();

        fireEvent.change(screen.getByPlaceholderText('DELETE'), {target: {value: 'DELETE'}});
        fireEvent.change(screen.getByPlaceholderText('accountDeletion.passwordPlaceholder'), {target: {value: 'secret123'}});
        fireEvent.change(screen.getByPlaceholderText('accountDeletion.reasonPlaceholder'), {target: {value: 'Không dùng nữa'}});
        fireEvent.submit(document.querySelector('form')!);
        expect(sm.deleteMutation.mutate).toHaveBeenCalled();

        // onError with field errors, generic Error, non-Error
        act(() => {
            sm.deleteOpts?.onError?.(new ApiError(400, 'Bad', 'Bad', '/p', 'VAL', {currentPassword: 'Sai mật khẩu'}));
            sm.deleteOpts?.onError?.(new Error('Delete boom'));
            sm.deleteOpts?.onError?.('raw');
        });
        expect(screen.getByText('accountDeletion.deleteFailed')).toBeTruthy();

        // onSuccess logs out, toasts, and navigates
        await act(async () => {
            await sm.deleteOpts?.onSuccess?.({message: 'Đã xóa tài khoản'});
        });
        expect(sm.logout).toHaveBeenCalled();
        expect(sm.routerReplace).toHaveBeenCalledWith('/');
    });

    it('covers WorkspaceTabs wheel, ResizeObserver edge scroll buttons, auxClick, context menu, dirty tab confirm, and all-tabs dropdown', async () => {
        let roCb: (() => void) | null = null;
        class FakeRO {
            constructor(cb: () => void) {
                roCb = cb;
            }
            observe() {}
            disconnect() {}
        }
        vi.stubGlobal('ResizeObserver', FakeRO);
        Element.prototype.scrollIntoView = vi.fn();
        Element.prototype.scrollBy = vi.fn();

        const onClose = vi.fn(() => '/customer/dashboard');
        const onCloseOthers = vi.fn(() => '/customer/dashboard');
        const tabs = [
            {href: '/customer/dashboard', path: '/customer/dashboard'},
            {href: '/customer/missions', path: '/customer/missions'},
            {href: '/customer/billing', path: '/customer/billing'},
        ];
        const describeTab = (href: string) => ({label: href.split('/').pop()!, icon: Home});

        render(
            <WorkspaceTabs
                tabs={tabs}
                activeHref="/customer/missions"
                pinnedHref="/customer/dashboard"
                dirtyHref="/customer/missions"
                describe={describeTab}
                onClose={onClose}
                onCloseOthers={onCloseOthers}
            />,
        );

        const strip = screen.getByRole('tablist');
        Object.defineProperty(strip, 'scrollWidth', {configurable: true, value: 800});
        Object.defineProperty(strip, 'clientWidth', {configurable: true, value: 300});
        Object.defineProperty(strip, 'scrollLeft', {configurable: true, value: 50, writable: true});

        // Trigger ResizeObserver measure -> shows both left & right scroll buttons
        act(() => {
            roCb?.();
        });
        fireEvent.click(screen.getByLabelText('shell.tabs.scrollLeft'));
        fireEvent.click(screen.getByLabelText('shell.tabs.scrollRight'));

        // Vertical wheel scrolls horizontally
        fireEvent.wheel(strip, {deltaY: 40, deltaX: 0});
        fireEvent.wheel(strip, {deltaY: 0, deltaX: 40}); // ignored

        // Click non-active tab while active tab is dirty -> confirms & pushes
        sm.confirmVal = true;
        fireEvent.click(screen.getByRole('tab', {name: 'billing'}));
        await waitFor(() => expect(sm.routerPush).toHaveBeenCalledWith('/customer/billing'));

        // Middle-click (auxclick button=1) on unpinned tab closes it
        const billingTab = screen.getByRole('tab', {name: 'billing'}).parentElement!;
        fireEvent(billingTab, new MouseEvent('auxclick', {bubbles: true, cancelable: true, button: 1}));
        await waitFor(() => expect(onClose).toHaveBeenCalledWith('/customer/billing'));

        // Context menu -> close others & close this
        fireEvent.contextMenu(billingTab, {clientX: 100, clientY: 100});
        fireEvent.click(screen.getByText('shell.tabs.closeThis'));

        // All-tabs dropdown menu
        fireEvent.click(screen.getByLabelText('shell.tabs.all'));
        const menuItems = screen.getAllByRole('menuitem');
        fireEvent.click(menuItems[0]); // navigates to dashboard after confirm
        await waitFor(() => expect(sm.routerPush).toHaveBeenCalledWith('/customer/dashboard'));
    });
});
