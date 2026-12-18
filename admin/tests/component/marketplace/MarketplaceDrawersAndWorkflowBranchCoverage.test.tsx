// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminUserProviderCard} from '@/components/user/AdminUserProviderCard';
import {
    ProviderVerificationWorkflowCard,
    resolveVerificationStepNumber,
} from '@/components/marketplace/ProviderVerificationWorkflowCard';
import {OrderTwoSidedDrawer} from '@/components/marketplace/OrderTwoSidedDrawer';
import {ProjectSubscriptionsDrawer} from '@/components/marketplace/ProjectSubscriptionsDrawer';
import type {
    AdminCustomerProject,
    AdminMarketplaceOrder,
    AdminProjectSubscription,
    AdminProviderProfile,
    ProviderVerificationStatus,
} from '@/types/marketplace.types';

const state = vi.hoisted(() => ({
    locale: 'vi' as 'vi' | 'en',
    translateMissing: false,
    perms: new Set<string>(['MISSION_CANCEL', 'USER_MANAGE', 'MARKETPLACE_MODERATE']),
    providersQuery: {
        isPending: false,
        data: undefined as {content: AdminProviderProfile[]} | undefined,
    },
    orderDetailQuery: {
        data: undefined as AdminMarketplaceOrder | undefined,
    },
    cancelOrderMutation: {
        isPending: false,
        isError: false,
        error: null as unknown,
        mutate: vi.fn(),
    },
    subsQuery: {
        isLoading: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as {content: AdminProjectSubscription[]; totalElements?: number} | undefined,
    },
    cancelSubMutation: {
        isPending: false,
        mutateAsync: vi.fn(),
    },
}));

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn()}));
const confirmMock = vi.hoisted(() => vi.fn(async () => true));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: state.locale,
        t: (key: string, params?: Record<string, string | number>) => {
            if (state.translateMissing && key.startsWith('adminCommerce.marketplace.docType.')) {
                return key;
            }
            if (!params) return key.startsWith('adminCommerce.marketplace.docType.') ? `Label:${key}` : key;
            return `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}`;
        },
        formatDate: (v: string) => `fmt:${v}`,
        formatCurrency: (v: number) => `${v} VND`,
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, role: 'ROLE_ADMIN'},
        permissionsReady: true,
        can: (code: string) => state.perms.has(code),
    }),
}));

vi.mock('@/providers/ToastContext', () => ({toast: toastMock}));
vi.mock('@/providers/ConfirmContext', () => ({confirmDialog: confirmMock}));

vi.mock('@/hooks/useAdminMarketplace', () => ({
    useAdminProviders: () => state.providersQuery,
    useAdminMarketplaceOrderDetail: () => state.orderDetailQuery,
    useCancelMarketplaceOrder: () => state.cancelOrderMutation,
    useAdminProjectSubscriptions: () => state.subsQuery,
    useCancelAdminProjectSubscription: () => state.cancelSubMutation,
}));

function wrap(ui: ReactNode) {
    const qc = new QueryClient();
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open');
    };
});

describe('AdminUserProviderCard full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.providersQuery = {isPending: false, data: undefined};
    });
    afterEach(cleanup);

    it('renders loading, empty, minimal provider, and full verified provider states', () => {
        // 1. Loading
        state.providersQuery = {isPending: true, data: undefined};
        const {rerender} = wrap(<AdminUserProviderCard userId={10} username="pilot1"/>);
        expect(screen.getByRole('status')).toBeTruthy();

        // 2. Empty (not pending, no matching provider)
        state.providersQuery = {isPending: false, data: {content: []}};
        rerender(<QueryClientProvider client={new QueryClient()}><AdminUserProviderCard userId={10} username="pilot1"/></QueryClientProvider>);
        expect(screen.getByText(/@pilot1/)).toBeTruthy();

        // 3. Minimal provider matched by username (missing optional fields)
        state.providersQuery = {
            isPending: false,
            data: {
                content: [{
                    id: 1,
                    userId: 99,
                    username: 'pilot1',
                    displayName: 'Alpha UAV',
                    providerType: 'INDIVIDUAL',
                    verificationStatus: 'PENDING_REVIEW',
                    taxOrIdNumber: null,
                    flightLicenseNumber: null,
                    province: 'Hanoi',
                    serviceRadiusKm: 30,
                    bankName: null,
                    bankAccountNumber: null,
                    bankAccountHolder: null,
                    commissionRateOverride: null,
                    documents: [],
                    completedMissionsCount: 0,
                    ratingAvg: null,
                    reviewNote: null,
                } as unknown as AdminProviderProfile],
            },
        };
        rerender(<QueryClientProvider client={new QueryClient()}><AdminUserProviderCard userId={10} username="pilot1"/></QueryClientProvider>);
        expect(screen.getByText(/Alpha UAV/)).toBeTruthy();
        expect(screen.getByText('adminCommerce.marketplace.providers.bankMissing')).toBeTruthy();

        // 4. Full VERIFIED provider matched by userId with bank (missing acct/holder first, then full), override rate, rating, reviewNote
        state.providersQuery = {
            isPending: false,
            data: {
                content: [{
                    id: 2,
                    userId: 10,
                    username: 'other',
                    displayName: 'Beta Corp',
                    providerType: 'COMPANY',
                    verificationStatus: 'VERIFIED',
                    taxOrIdNumber: '0101234567',
                    flightLicenseNumber: 'FL-999',
                    province: 'HCMC',
                    serviceRadiusKm: 100,
                    bankName: 'VCB',
                    bankAccountNumber: '',
                    bankAccountHolder: '',
                    commissionRateOverride: 0.15,
                    documents: [{id: 1}],
                    completedMissionsCount: 12,
                    ratingAvg: 4.8,
                    reviewNote: 'Verified manually',
                } as unknown as AdminProviderProfile],
            },
        };
        rerender(<QueryClientProvider client={new QueryClient()}><AdminUserProviderCard userId={10} username="pilot1"/></QueryClientProvider>);
        expect(screen.getByText('15%')).toBeTruthy();
        expect(screen.getByText('Verified manually')).toBeTruthy();

        // 5. Full bank details populated
        state.providersQuery.data!.content[0].bankAccountNumber = '00112233';
        state.providersQuery.data!.content[0].bankAccountHolder = 'BETA CO';
        rerender(<QueryClientProvider client={new QueryClient()}><AdminUserProviderCard userId={10} username="pilot1"/></QueryClientProvider>);
        expect(screen.getByText(/VCB · 00112233 \(BETA CO\)/)).toBeTruthy();
    });
});

describe('ProviderVerificationWorkflowCard full branch coverage', () => {
    beforeEach(() => {
        state.locale = 'vi';
        state.translateMissing = false;
    });
    afterEach(cleanup);

    it('resolves all step numbers and renders every status + matrix in vi and en + compact mode', () => {
        expect(resolveVerificationStepNumber('DRAFT')).toBe(1);
        expect(resolveVerificationStepNumber('PENDING_REVIEW')).toBe(2);
        expect(resolveVerificationStepNumber('VERIFIED')).toBe(3);
        expect(resolveVerificationStepNumber('REJECTED')).toBe(4);
        expect(resolveVerificationStepNumber('SUSPENDED')).toBe(5);
        expect(resolveVerificationStepNumber('' as ProviderVerificationStatus)).toBe(2);
        expect(resolveVerificationStepNumber(undefined)).toBe(2);

        const statuses: Array<ProviderVerificationStatus | '' | undefined> = [
            undefined,
            'DRAFT',
            'PENDING_REVIEW',
            'VERIFIED',
            'REJECTED',
            'SUSPENDED',
            'UNKNOWN_STATUS' as ProviderVerificationStatus,
        ];
        for (const s of statuses) {
            const {unmount} = render(<ProviderVerificationWorkflowCard activeStatus={s}/>);
            unmount();
        }

        // Toggle matrix open in vi (translated labels) then en (missing translation fallback)
        const {rerender} = render(<ProviderVerificationWorkflowCard activeStatus="REJECTED"/>);
        const toggleBtn = screen.getByRole('button');
        fireEvent.click(toggleBtn);
        expect(screen.getByText('Loại giấy tờ (8 hạng mục)')).toBeTruthy();

        state.locale = 'en';
        state.translateMissing = true;
        rerender(<ProviderVerificationWorkflowCard activeStatus="SUSPENDED"/>);
        expect(screen.getByText('Document type (8 items)')).toBeTruthy();

        // Compact mode
        rerender(<ProviderVerificationWorkflowCard activeStatus="VERIFIED" compact/>);
        expect(screen.queryByRole('button')).toBeNull();
    });
});

describe('OrderTwoSidedDrawer full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.perms = new Set(['MISSION_CANCEL']);
        state.orderDetailQuery = {data: undefined};
        state.cancelOrderMutation = {isPending: false, isError: false, error: null, mutate: vi.fn()};
    });
    afterEach(cleanup);

    it('renders sparse and rich order details, validation errors, mutation error fallbacks, and cancel success', () => {
        const sparseOrder = {
            id: 1,
            code: 'ORD-01',
            title: 'Spray Field',
            status: 'CONFIRMED',
            statusGroup: 'ACTIVE',
            customerId: 0,
            projectId: 0,
            providerResponseStatus: 'NOT_APPLICABLE',
        } as unknown as AdminMarketplaceOrder;

        const {rerender} = render(<OrderTwoSidedDrawer initialOrder={sparseOrder} onClose={vi.fn()}/>);
        // Trigger validation error on empty reason
        fireEvent.click(screen.getByRole('button', {name: /confirmCancelBtn/}));
        expect(screen.getByRole('alert').textContent).toContain('adminCommerce.marketplace.orders.cancelReasonRequired');

        // Enter valid reason and trigger mutate onSuccess
        const input = screen.getByRole('textbox');
        fireEvent.change(input, {target: {value: 'Customer requested cancellation'}});
        state.cancelOrderMutation.mutate.mockImplementation((_args: unknown, opts: {onSuccess?: () => void}) => {
            opts.onSuccess?.();
        });
        fireEvent.click(screen.getByRole('button', {name: /confirmCancelBtn/}));
        expect(toastMock.success).toHaveBeenCalled();

        // Non-Error mutation failure + rich order with every optional field populated
        const richOrder = {
            id: 2,
            code: 'ORD-02',
            title: 'Map Forest',
            listingTitle: 'LiDAR Mapping',
            status: 'CONFIRMED',
            statusGroup: 'ACTIVE',
            customerId: 12,
            customerName: '',
            projectId: 34,
            projectName: '',
            locationName: 'Da Lat',
            requestedDate: '2026-05-01',
            quotedSubtotalVnd: 1500000,
            notes: 'Handle with care',
            providerDisplayName: 'SkyOps',
            providerResponseStatus: 'ACCEPTED',
            uavId: 7,
            operatorId: 9,
            providerResponseNote: 'Accepted quickly',
            completionNote: 'Done cleanly',
            failureNotes: 'Minor wind delay',
        } as unknown as AdminMarketplaceOrder;

        state.cancelOrderMutation.isError = true;
        state.cancelOrderMutation.error = 'non-error';
        rerender(<OrderTwoSidedDrawer initialOrder={richOrder} onClose={vi.fn()}/>);
        expect(screen.getByText('#12')).toBeTruthy();
        expect(screen.getByText('#34')).toBeTruthy();
        expect(screen.getByText('Accepted quickly')).toBeTruthy();
        expect(screen.getByText('Done cleanly')).toBeTruthy();
        expect(screen.getByText('Minor wind delay')).toBeTruthy();
        expect(screen.getByRole('alert').textContent).toContain('adminCommerce.marketplace.orders.cancelError');

        // Error instance mutation failure + named customer/project
        state.cancelOrderMutation.error = new Error('Backend rejected cancel');
        state.orderDetailQuery.data = {
            ...richOrder,
            customerName: 'Nguyen Van A',
            projectName: 'Dalat Survey',
        };
        rerender(<OrderTwoSidedDrawer initialOrder={richOrder} onClose={vi.fn()}/>);
        expect(screen.getByRole('alert').textContent).toContain('Backend rejected cancel');
    });
});

describe('ProjectSubscriptionsDrawer full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.perms = new Set(['MARKETPLACE_MODERATE']);
        state.subsQuery = {isLoading: false, isError: false, error: null, refetch: vi.fn(), data: undefined};
        state.cancelSubMutation = {isPending: false, mutateAsync: vi.fn(async () => ({}))};
        confirmMock.mockResolvedValue(true);
    });
    afterEach(cleanup);

    const baseProject = {
        id: 5,
        code: 'PRJ-05',
        customerId: 0,
        customerFullName: '',
        customerUsername: '',
        province: '',
        status: 'ARCHIVED',
        createdAt: '',
        note: '',
    } as unknown as AdminCustomerProject;

    it('renders loading, error+retry, empty, and subscriptions with cancel confirm/reject/error paths', async () => {
        // 1. Loading + sparse project (no customer info, archived)
        state.subsQuery = {isLoading: true, isError: false, error: null, refetch: vi.fn(), data: undefined};
        const {rerender} = render(<ProjectSubscriptionsDrawer project={baseProject} onClose={vi.fn()}/>);

        // 2. Error + retry button
        const refetch = vi.fn();
        state.subsQuery = {isLoading: false, isError: true, error: new Error('sub boom'), refetch, data: undefined};
        rerender(<ProjectSubscriptionsDrawer project={{...baseProject, customerId: 88, status: 'ACTIVE'}} onClose={vi.fn()}/>);
        fireEvent.click(screen.getByRole('button', {name: /retry/i}));
        expect(refetch).toHaveBeenCalled();

        // 3. Empty subscriptions + full project fields
        const richProject: AdminCustomerProject = {
            ...baseProject,
            customerId: 88,
            customerFullName: 'Tran B',
            customerUsername: 'tranb',
            province: 'Can Tho',
            status: 'ACTIVE',
            createdAt: '2026-01-01',
            note: 'Priority client',
        };
        state.subsQuery = {isLoading: false, isError: false, error: null, refetch, data: {content: [], totalElements: 0}};
        rerender(<ProjectSubscriptionsDrawer project={richProject} onClose={vi.fn()}/>);
        expect(screen.getByText('@tranb')).toBeTruthy();
        expect(screen.getByText('Priority client')).toBeTruthy();

        // 4. Subscriptions with ACTIVE, PAUSED, CANCELLED statuses + missing optional fields
        const subs: AdminProjectSubscription[] = [
            {
                id: 101,
                listingId: 50,
                listingTitle: 'Weekly Spray',
                status: 'ACTIVE',
                scheduleType: 'WEEKLY',
                startDate: '2026-02-01',
                nextRunDate: '2026-02-08',
                units: 3,
                pricingModel: 'PER_HECTARE',
                firstMissionCode: 'MSN-101',
                estimatedTotalVnd: 900000,
            } as unknown as AdminProjectSubscription,
            {
                id: 102,
                listingId: 51,
                listingTitle: '',
                status: 'PAUSED',
                scheduleType: 'MONTHLY',
                startDate: '',
                nextRunDate: '',
                units: undefined,
                pricingModel: 'FIXED',
                firstMissionCode: '',
                estimatedTotalVnd: undefined,
            } as unknown as AdminProjectSubscription,
            {
                id: 103,
                listingId: 52,
                listingTitle: 'Archived Sub',
                status: 'CANCELLED',
                scheduleType: 'ONCE',
                pricingModel: 'FIXED',
            } as unknown as AdminProjectSubscription,
        ];
        state.subsQuery = {isLoading: false, isError: false, error: null, refetch, data: {content: subs}};
        rerender(<ProjectSubscriptionsDrawer project={richProject} onClose={vi.fn()}/>);

        // Cancel declined by confirmDialog
        confirmMock.mockResolvedValueOnce(false);
        const cancelBtns = screen.getAllByRole('button', {name: /cancelSubBtn/});
        fireEvent.click(cancelBtns[0]);
        await waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(1));
        expect(state.cancelSubMutation.mutateAsync).not.toHaveBeenCalled();

        // Cancel confirmed -> succeeds
        confirmMock.mockResolvedValueOnce(true);
        fireEvent.click(cancelBtns[0]);
        await waitFor(() => expect(toastMock.success).toHaveBeenCalled());

        // Cancel confirmed -> rejects with Error
        confirmMock.mockResolvedValueOnce(true);
        state.cancelSubMutation.mutateAsync.mockRejectedValueOnce(new Error('cannot cancel'));
        fireEvent.click(cancelBtns[1]);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('cannot cancel'));

        // Cancel confirmed -> rejects with non-Error
        confirmMock.mockResolvedValueOnce(true);
        state.cancelSubMutation.mutateAsync.mockRejectedValueOnce('string-err');
        fireEvent.click(cancelBtns[1]);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('adminCommerce.marketplace.projects.cancelError'));
    });
});
