// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminMarketplaceProviders} from '@/components/marketplace/AdminMarketplaceProviders';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['MARKETPLACE_MODERATE']),
}));

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn()}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) => {
            if (!params) return key;
            return `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}`;
        },
        locale: 'vi',
        formatDate: (v: string) => v,
        formatNumber: (v: number) => String(v),
        formatCurrency: (v: number) => `${v} VND`,
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        error: (...a: unknown[]) => toastMock.error(...a),
    },
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const SAMPLE_PROVIDER = {
    id: 101,
    userId: 501,
    username: 'skyfarm_vn',
    displayName: 'SkyFarm Drone Co',
    province: 'Long An',
    serviceRadiusKm: 40,
    verificationStatus: 'PENDING_REVIEW',
    taxOrIdNumber: '0312345678',
    flightLicenseNumber: 'FL-2026-01',
    contactPhone: '0909123456',
    bankName: 'Vietcombank',
    bankAccountNumber: '0071001234567',
    bankAccountHolder: 'SKYFARM CO',
    commissionRateOverride: null,
    bio: 'Agricultural spraying fleet',
    documents: [
        {
            id: 201,
            docType: 'BUSINESS_LICENSE',
            title: 'GPKD 2026',
            status: 'PENDING',
            fileUrl: 'https://cdn.example.com/gpkd.pdf',
        },
    ],
};

describe('AdminMarketplaceProviders & ProviderKycDrawer KYC moderation', () => {
    let qc: QueryClient;

    const renderPanel = () =>
        render(
            <QueryClientProvider client={qc}>
                <AdminMarketplaceProviders />
            </QueryClientProvider>,
        );

    beforeEach(() => {
        if (!HTMLDialogElement.prototype.showModal) {
            HTMLDialogElement.prototype.showModal = function showModal() {
                this.setAttribute('open', '');
            };
        }
        if (!HTMLDialogElement.prototype.close) {
            HTMLDialogElement.prototype.close = function close() {
                this.removeAttribute('open');
            };
        }
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['MARKETPLACE_MODERATE']);
        toastMock.success.mockReset();
        toastMock.error.mockReset();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-kyc';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('validates rejection reason & fee rate, approves provider, and moderates KYC document in drawer', async () => {
        const requests: Array<{method: string; path: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            const method = init.method ?? 'GET';
            const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
            requests.push({method, path: url.pathname, body});

            if (url.pathname.includes('/platform-settings') || url.pathname.endsWith('/settings')) {
                return json([{configKey: 'marketplace.platform_fee_rate', configValue: '0.12'}]);
            }
            if (url.pathname.includes('/providers') && method === 'GET') {
                return json({content: [SAMPLE_PROVIDER], totalElements: 1, size: 20, number: 0});
            }
            return json({...SAMPLE_PROVIDER, verificationStatus: body?.status ?? 'VERIFIED'});
        }));

        renderPanel();
        await waitFor(() => expect(screen.getByText('SkyFarm Drone Co')).toBeTruthy());

        // 1. Open KYC drawer
        fireEvent.click(screen.getByRole('button', {name: /adminCommerce\.marketplace\.providers\.viewDocs/}));
        const dialog = await screen.findByRole('dialog');
        expect(within(dialog).getByText('0312345678')).toBeTruthy();

        // 2. Reject provider without reason triggers validation alert
        fireEvent.click(within(dialog).getByRole('button', {name: /adminCommerce\.marketplace\.providers\.requestRevisionBtn/}));
        expect(screen.getByRole('alert').textContent).toContain('adminCommerce.marketplace.providers.errNoteRequired');

        // 3. Invalid fee rate (> 50%) triggers fee validation alert
        const feeInput = within(dialog).getByPlaceholderText('adminCommerce.marketplace.providers.feePlaceholder');
        fireEvent.change(feeInput, {target: {value: '85'}});
        fireEvent.click(within(dialog).getByRole('button', {name: /adminCommerce\.marketplace\.providers\.approveBtn/}));
        expect(screen.getByRole('alert').textContent).toContain('adminCommerce.marketplace.providers.errInvalidFee');

        // 4. Reject KYC document without note shows note-required alert; with note submits moderation
        const rejectDocBtn = within(dialog).getAllByRole('button', {name: /reject|từ chối|adminCommerce\.marketplace\.providers\.docReject/i})[0];
        if (rejectDocBtn) {
            fireEvent.click(rejectDocBtn);
            expect(screen.getByRole('alert').textContent).toContain('adminCommerce.marketplace.providers.errNoteRequired');
        }

        // 5. Enter valid note + valid fee and approve provider
        const noteInput = within(dialog).getByPlaceholderText('adminCommerce.marketplace.providers.notePlaceholder');
        fireEvent.change(noteInput, {target: {value: 'All KYC docs verified'}});
        fireEvent.change(feeInput, {target: {value: '12.5'}});
        fireEvent.click(within(dialog).getByRole('button', {name: /adminCommerce\.marketplace\.providers\.approveBtn/}));

        await waitFor(() => expect(toastMock.success).toHaveBeenCalled());
        expect(requests.some(r => r.path.includes('/providers/101') && r.body?.status === 'VERIFIED')).toBe(true);
    });

    it('renders empty state with filter reset and error state on API failure', async () => {
        let fail = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('/settings')) return json([]);
            if (fail) return json({message: 'Marketplace unavailable'}, 500);
            return json({content: [], totalElements: 0, size: 20, number: 0});
        }));

        renderPanel();
        await waitFor(() => expect(screen.getByText('adminCommerce.marketplace.providers.emptyTitle')).toBeTruthy());

        // Filter search shows clear filter button
        fireEvent.change(screen.getByLabelText('adminCommerce.marketplace.providers.searchAria'), {target: {value: 'unknown'}});
        await waitFor(() => expect(screen.getByText('adminCommerce.marketplace.providers.emptyFiltered')).toBeTruthy());

        // Error state on 500
        cleanup();
        fail = true;
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        renderPanel();
        await waitFor(() => expect(screen.getByText(/Marketplace unavailable/)).toBeTruthy());
    });
});
