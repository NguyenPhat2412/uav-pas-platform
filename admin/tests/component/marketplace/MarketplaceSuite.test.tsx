// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminMarketplaceListings} from '@/components/marketplace/AdminMarketplaceListings';
import {AdminMarketplaceOrders} from '@/components/marketplace/AdminMarketplaceOrders';
import {AdminMarketplacePayouts} from '@/components/marketplace/AdminMarketplacePayouts';
import {AdminMarketplaceProjects} from '@/components/marketplace/AdminMarketplaceProjects';
import {AdminMarketplaceDispatch} from '@/components/marketplace/AdminMarketplaceDispatch';
import {AdminMarketplaceStats} from '@/components/marketplace/AdminMarketplaceStats';

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn(), info: vi.fn()}));
const confirmMock = vi.hoisted(() => vi.fn(async () => true));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('next/navigation', () => ({
    useSearchParams: () => new URLSearchParams(''),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, role: 'ROLE_ADMIN'},
        isAuthenticated: true,
        permissionsReady: true,
        can: () => true,
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatDate: (v: string) => v,
        formatNumber: (v: number) => String(v),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        error: (...a: unknown[]) => toastMock.error(...a),
        info: (...a: unknown[]) => toastMock.info(...a),
    },
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (...a: unknown[]) => confirmMock(...a),
}));
vi.mock('@/lib/realtime-ws', () => ({
    adminRealtimeClient: {
        isConnected: () => true,
        subscribeStatus: () => () => {},
        subscribeFrames: () => () => {},
    },
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('Marketplace Components Suite (Listings, Orders, Payouts, Projects, Dispatch, Stats)', () => {
    let qc: QueryClient;
    const renderQ = (ui: ReactNode) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-mkt';
        toastMock.success.mockReset();
        toastMock.error.mockReset();
        confirmMock.mockReset().mockResolvedValue(true);
        HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
            this.open = true;
        };
        HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
            this.open = false;
        };

        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            const method = init.method ?? 'GET';
            if (path.includes('/listings') && method === 'GET') {
                return json({
                    content: [{
                        id: 11,
                        title: 'Crop Spraying T50',
                        providerDisplayName: 'Mekong Drones',
                        providerProvince: 'Can Tho',
                        category: 'SPRAYING',
                        moderationStatus: 'PENDING_REVIEW',
                        basePriceVnd: 500000,
                        unitLabel: 'ha',
                        featured: false,
                        summary: 'Fast spraying service',
                        description: 'Full detail',
                        minOrderQuantity: 5,
                        slaResponseMinutes: 30,
                        createdAt: '2026-01-01T00:00:00Z',
                    }],
                    size: 20, totalElements: 1, totalPages: 1,
                });
            }
            if (path.includes('/listings/11')) return json({id: 11, status: 'PUBLISHED'});
            if (path.includes('/providers') && method === 'GET') {
                return json({content: [{id: 5, displayName: 'Mekong Drones', province: 'Can Tho', verificationStatus: 'VERIFIED'}], totalElements: 1});
            }
            if (path.includes('/missions/21') && method === 'GET') {
                return json({
                    id: 21, code: 'ORD-21', title: 'Rice Field Spray', status: 'CONFIRMED',
                    providerResponseStatus: 'ACCEPTED', customerName: 'Farm A', customerId: 7,
                    projectName: 'Delta Project', projectId: 31, providerDisplayName: 'Mekong Drones', providerId: 5,
                    locationName: 'Can Tho', requestedDate: '2026-03-01', quotedSubtotalVnd: 2500000,
                    platformFeeVnd: 250000, providerNetVnd: 2250000,
                });
            }
            if (path.includes('/missions/21/cancel')) return json({id: 21, status: 'CANCELLED'});
            if (path.includes('/missions') && method === 'GET') {
                return json({
                    content: [{
                        id: 21, code: 'ORD-21', title: 'Rice Field Spray', status: 'CONFIRMED',
                        providerResponseStatus: 'ACCEPTED', customerName: 'Farm A', customerId: 7,
                        projectName: 'Delta Project', projectId: 31, providerDisplayName: 'Mekong Drones', providerId: 5,
                        locationName: 'Can Tho', requestedDate: '2026-03-01', quotedSubtotalVnd: 2500000,
                    }],
                    size: 20, totalElements: 1, totalPages: 1,
                });
            }
            if (path.includes('/payouts/summary') && method === 'GET') {
                return json({
                    totalAvailableVnd: 5_400_000,
                    totalEscrowHeldVnd: 2_100_000,
                    totalPendingPayoutVnd: 1_800_000,
                    totalWithdrawnVnd: 12_000_000,
                    wallets: [
                        {
                            providerId: 5,
                            providerDisplayName: 'Mekong Drones',
                            verificationStatus: 'VERIFIED',
                            escrowHeldVnd: 2_100_000,
                            availableBalanceVnd: 5_400_000,
                            pendingPayoutVnd: 1_800_000,
                            totalEarnedVnd: 19_200_000,
                            totalWithdrawnVnd: 12_000_000,
                            bankName: 'Vietcombank',
                            bankAccountNumber: '0123456789',
                            bankAccountHolder: 'MEKONG CO',
                        },
                        {
                            providerId: 6,
                            providerDisplayName: 'No Bank Team',
                            verificationStatus: 'VERIFIED',
                            escrowHeldVnd: 0,
                            availableBalanceVnd: 500_000,
                            pendingPayoutVnd: 0,
                            totalEarnedVnd: 500_000,
                            totalWithdrawnVnd: 0,
                            bankName: null,
                            bankAccountNumber: null,
                            bankAccountHolder: null,
                        },
                    ],
                });
            }
            if (path.includes('/payouts') && method === 'POST' && !path.includes('/process')) {
                return json({
                    id: 42,
                    code: 'PO-042',
                    status: 'PAID',
                    providerId: 5,
                    providerDisplayName: 'Mekong Drones',
                    amountVnd: 5_400_000,
                    bankName: 'Vietcombank',
                    bankAccountNumber: '0123456789',
                    bankAccountHolder: 'MEKONG CO',
                    bankTransferRef: 'FT-NEW-01',
                });
            }
            if (path.includes('/billing/admin/statistics') && method === 'GET') {
                return json({period: {collected: 45_000_000}});
            }
            if (path.includes('/payouts') && method === 'GET') {
                return json({
                    content: [{
                        id: 41, code: 'PO-041', status: 'PENDING', providerDisplayName: 'Mekong Drones',
                        bankName: 'Vietcombank', bankAccountNumber: '0123456789', bankAccountHolder: 'MEKONG CO',
                        amountVnd: 1800000, providerNote: 'Weekly payout',
                    }],
                    size: 20, totalElements: 1, totalPages: 1,
                });
            }
            if (path.includes('/payouts/41')) return json({id: 41, status: 'PAID'});
            if (path.includes('/projects/31/subscriptions') && method === 'GET') {
                return json({
                    content: [{
                        id: 61, code: 'SUB-61', status: 'ACTIVE', listingTitle: 'Monthly Spraying',
                        providerDisplayName: 'Mekong Drones', cadence: 'MONTHLY', nextRunAt: '2026-04-01',
                    }],
                    totalElements: 1, totalPages: 1,
                });
            }
            if (path.includes('/projects/31/subscriptions/61') && method === 'DELETE') return json({ok: true});
            if (path.includes('/projects') && method === 'GET') {
                return json({
                    content: [{
                        id: 31, code: 'PRJ-31', name: 'Delta Project', status: 'ACTIVE',
                        customerFullName: 'Farm A', customerId: 7, province: 'Can Tho',
                        activeSubscriptionCount: 1, missionCount: 4,
                    }],
                    totalElements: 1, totalPages: 1,
                });
            }
            if (path.includes('/dispatch') && method === 'GET') {
                return json({
                    content: [{
                        mission: {
                            id: 51, code: 'MSN-51', title: 'Urgent Spraying', status: 'PENDING_CONFIRMATION',
                            customerName: 'Farm B', locationName: 'Long An', quotedSubtotalVnd: 3000000,
                            requestedDate: '2026-03-05',
                        },
                        candidates: [{
                            providerId: 5, displayName: 'Mekong Drones', province: 'Can Tho',
                            ratingAverage: 4.9, completedMissions: 40, distanceKm: 12.5,
                            score: 94, matchReasons: ['Nearby', 'High rating'],
                        }],
                    }],
                    size: 20, totalElements: 1, totalPages: 1,
                });
            }
            if (path.includes('/dispatch')) return json({id: 51, status: 'CONFIRMED'});
            if (path.includes('/stats')) {
                return json({
                    totalOrders: 120, pendingDispatchCount: 5, pendingProviderCount: 3,
                    scheduledCount: 12, inFlightCount: 8, deliveredCount: 85, cancelledCount: 7,
                    activeProvidersCount: 14, pendingProvidersCount: 2,
                    publishedListingsCount: 35, pendingListingsCount: 4,
                    illustrativeGrossRevenueVnd: 150_000_000, illustrativePlatformFeeVnd: 15_000_000,
                });
            }
            return json({});
        }));
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('AdminMarketplaceListings renders rows, opens drawer, validates reject note, and approves listing', async () => {
        renderQ(<AdminMarketplaceListings />);
        await waitFor(() => expect(screen.getByText('Crop Spraying T50')).toBeTruthy());

        // Inspect drawer
        const detailBtn = screen.getAllByRole('button').find(b => b.textContent?.includes('adminCommerce.marketplace.listings.detailBtn') || b.textContent?.includes('adminCommerce.marketplace.listings.inspectBtn'));
        if (detailBtn) fireEvent.click(detailBtn);

        // Try reject without note -> validation error
        const rejectBtns = screen.getAllByRole('button', {name: /adminCommerce\.marketplace\.listings\.rejectBtn/});
        fireEvent.click(rejectBtns[0]);
        expect(screen.getByText('adminCommerce.marketplace.listings.errNoteRequired')).toBeTruthy();

        // Publish listing
        const publishBtns = screen.getAllByRole('button', {name: /adminCommerce\.marketplace\.listings\.publishBtn/});
        fireEvent.click(publishBtns[0]);
        await waitFor(() => expect(toastMock.success).toHaveBeenCalled());
    });

    it('AdminMarketplaceOrders & AdminMarketplaceProjects render lists and open detail drawers', async () => {
        renderQ(
            <div>
                <AdminMarketplaceOrders />
                <AdminMarketplaceProjects />
            </div>,
        );

        await waitFor(() => expect(screen.getByText('ORD-21')).toBeTruthy());
        await waitFor(() => expect(screen.getByText('PRJ-31')).toBeTruthy());

        // Open order detail drawer
        fireEvent.click(screen.getByRole('button', {name: 'adminCommerce.marketplace.orders.detailBtn'}));
        await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.state.close'}));

        // Open project subscriptions drawer
        fireEvent.click(screen.getByRole('button', {name: 'adminCommerce.marketplace.projects.inspectBtn'}));
        await waitFor(() => expect(screen.getByText('Monthly Spraying')).toBeTruthy());
    });

    it('AdminMarketplacePayouts validates bank ref and approves payout', async () => {
        renderQ(<AdminMarketplacePayouts />);
        await waitFor(() => expect(screen.getByText('PO-041')).toBeTruthy());

        // Approve without ref -> local error
        fireEvent.click(screen.getByRole('button', {name: 'adminCommerce.marketplace.payouts.approveBtn'}));
        expect(screen.getByText('adminCommerce.marketplace.payouts.errRefRequired')).toBeTruthy();

        // Fill transfer ref and approve
        fireEvent.change(screen.getByLabelText(/adminCommerce\.marketplace\.payouts\.refInputLabel/), {target: {value: 'VCB-2026-999'}});
        fireEvent.click(screen.getByRole('button', {name: 'adminCommerce.marketplace.payouts.approveBtn'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminCommerce.marketplace.payouts.processedToast:code=PO-041'));

        // Verify 4 financial summary cards render
        expect(screen.getByText('adminCommerce.marketplace.payouts.summary.collected30d')).toBeTruthy();
        expect(screen.getByText('adminCommerce.marketplace.payouts.summary.escrowHeld')).toBeTruthy();
        expect(screen.getByText('adminCommerce.marketplace.payouts.summary.available')).toBeTruthy();
        expect(screen.getByText('adminCommerce.marketplace.payouts.summary.withdrawn')).toBeTruthy();

        // Open create payout modal, test bank-missing warning, then select verified wallet, use Max preset & submit
        fireEvent.click(screen.getByRole('button', {name: /adminCommerce\.marketplace\.payouts\.createBtn/}));
        const dialog = await screen.findByRole('dialog');
        const partnerSelect = within(dialog).getByLabelText(/adminCommerce\.marketplace\.payouts\.createModal\.partnerLabel/);
        fireEvent.change(partnerSelect, {target: {value: '6'}});
        expect(within(dialog).getByText('adminCommerce.marketplace.payouts.createModal.bankMissingWarn')).toBeTruthy();

        fireEvent.change(partnerSelect, {target: {value: '5'}});
        fireEvent.click(within(dialog).getByRole('button', {name: 'adminCommerce.marketplace.payouts.createModal.presetMax'}));
        fireEvent.change(within(dialog).getByLabelText(/adminCommerce\.marketplace\.payouts\.createModal\.refLabel/), {target: {value: 'FT-NEW-01'}});
        fireEvent.click(within(dialog).getByRole('button', {name: 'adminCommerce.marketplace.payouts.createModal.submitBtn'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminCommerce.marketplace.payouts.createModal.createdToast:code=PO-042'));
    });

    it('AdminMarketplaceDispatch & AdminMarketplaceStats render queue, trigger manual/auto dispatch, and render charts', async () => {
        renderQ(
            <div>
                <AdminMarketplaceDispatch />
                <AdminMarketplaceStats />
            </div>,
        );

        await waitFor(() => expect(screen.getByText('MSN-51')).toBeTruthy());
        await waitFor(() => expect(screen.getByText('120')).toBeTruthy());

        // Auto assign & Manual assign
        const autoBtn = screen.getByRole('button', {name: /adminCommerce\.marketplace\.dispatch\.autoAssignBtn/});
        fireEvent.click(autoBtn);
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminCommerce.marketplace.dispatch.autoAssignedToast:code=MSN-51'));

        const manualBtn = screen.getByRole('button', {name: /adminCommerce\.marketplace\.dispatch\.assignBtn/});
        fireEvent.click(manualBtn);
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminCommerce.marketplace.dispatch.assignedToast:code=MSN-51'));

        // Verify stats chart rendered
        expect(screen.getByText('adminCommerce.marketplace.stats.statusChartTitle')).toBeTruthy();
        expect(within(document.body).getAllByText('adminCommerce.marketplace.stats.kpiTotalOrders').length).toBeGreaterThan(0);
    });
});
