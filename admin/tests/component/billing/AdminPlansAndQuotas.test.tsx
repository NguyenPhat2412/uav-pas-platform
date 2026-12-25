// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminPlansManager} from '@/components/billing/plans/AdminPlansManager';
import {AdminQuotasManagerSection} from '@/components/billing/plans/AdminBillingPanel';

const confirmMock = vi.hoisted(() => vi.fn(async () => true));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 1, role: 'ROLE_ADMIN'}, can: () => true, permissionsReady: true}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        locale: 'vi',
        formatDate: (v: string | Date) => String(v),
        formatNumber: (v: number) => String(v),
        formatCurrency: (v: number) => `${v} VND`,
    }),
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (msg: string) => confirmMock(msg),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const PLANS = [
    {
        id: 1,
        code: 'PRO',
        name: 'Pro Plan',
        description: 'For agri fleets',
        price: 1200000,
        billingCycle: 'MONTHLY',
        maxMonthlyFlightHours: 40,
        maxConcurrentUavs: 5,
        allowSarAi: true,
        active: true,
    },
];

const PLAN_STATS = {
    generatedAt: '2026-05-01T00:00:00Z',
    summary: {
        totalSubscribers: 12,
        payingSubscribers: 9,
        revenueThisMonth: 10800000,
        revenueLastMonth: 9000000,
        revenueTotal: 55000000,
        planRevenueThisMonth: 9000000,
        missionRevenueThisMonth: 1800000,
        pendingInvoices: {count: 2, amount: 2400000},
        overdueInvoices: {count: 1, amount: 1200000},
        nearLimitCustomers: 1,
        expiringSoon: 0,
    },
    plans: [
        {
            planId: 1,
            code: 'PRO',
            name: 'Pro Plan',
            active: true,
            price: 1200000,
            billingCycle: 'MONTHLY',
            subscribers: 12,
            payingSubscribers: 9,
            sharePercent: 100,
            avgUsagePercent: 85.5,
            nearLimit: 1,
            expiringSoon: 0,
            pendingInvoices: {count: 2, amount: 2400000},
            overdueInvoices: {count: 1, amount: 1200000},
            revenueThisMonth: 10800000,
            revenueTotal: 55000000,
        },
    ],
    monthly: [{month: '2026-04', total: 10800000, byPlan: {PRO: 9000000}, missionRevenue: 1800000, newSubscriptions: 3}],
    nearLimit: [],
};

const QUOTAS = [
    {
        userId: 7,
        username: 'pilot_pro',
        email: 'pro@uav.vn',
        planCode: 'PRO',
        planName: 'Pro Plan',
        flightHoursLimit: 40,
        flightHoursUsed: 36,
    },
];

describe('AdminPlansManager & AdminQuotasManagerSection', () => {
    let qc: QueryClient;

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
        confirmMock.mockReset().mockResolvedValue(true);
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-plans';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('AdminPlansManager toggles plan active after confirmation, opens create dialog, and submits new plan', async () => {
        const requests: Array<{method: string; path: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            const method = init.method ?? 'GET';
            const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
            requests.push({method, path: url.pathname + url.search, body});

            if (url.pathname.includes('/stats')) return json(PLAN_STATS);
            if (method === 'PATCH') return json({...PLANS[0], active: false});
            if (method === 'POST') return json({...PLANS[0], id: 2, code: body?.code});
            return json(PLANS);
        }));

        render(
            <QueryClientProvider client={qc}>
                <AdminPlansManager />
            </QueryClientProvider>,
        );

        await waitFor(() => expect(screen.getByText('PRO')).toBeTruthy());

        // Toggle active -> triggers confirmDialog -> PATCH
        const toggleSwitch = screen.getByRole('switch');
        fireEvent.click(toggleSwitch);
        await waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(requests.some(r => r.method === 'PATCH' && r.path.includes('active=false'))).toBe(true));

        // Open create plan dialog and submit
        fireEvent.click(screen.getByRole('button', {name: /admin\.plans\.add/}));
        const dlg = await screen.findByRole('dialog');
        fireEvent.change(within(dlg).getByPlaceholderText('ENTERPRISE'), {target: {value: 'ENTERPRISE'}});
        fireEvent.change(within(dlg).getByLabelText(/admin\.plans\.name/), {target: {value: 'Enterprise Tier'}});
        fireEvent.change(within(dlg).getByLabelText(/admin\.plans\.price/), {target: {value: '5000000'}});
        fireEvent.change(within(dlg).getByLabelText(/admin\.plans\.hoursLabel/), {target: {value: '200'}});
        fireEvent.change(within(dlg).getByLabelText(/admin\.plans\.uavsLabel/), {target: {value: '25'}});
        fireEvent.click(within(dlg).getByRole('button', {name: 'admin.plans.save'}));

        await waitFor(() => expect(requests.some(r => r.method === 'POST' && r.body?.code === 'ENTERPRISE')).toBe(true));
    });

    it('AdminQuotasManagerSection computes near-limit KPIs, edits quota via drawer, and surfaces API errors', async () => {
        let failLoad = false;
        const putCalls: Array<{path: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            if (failLoad) return json({message: 'Quota API error'}, 500);
            if (init.method === 'PUT') {
                putCalls.push({path: url.pathname, body: JSON.parse(String(init.body)) as Record<string, unknown>});
                return json({ok: true});
            }
            if (url.pathname.includes('/plans')) return json(PLANS);
            return json({content: QUOTAS, totalElements: 1});
        }));

        render(
            <QueryClientProvider client={qc}>
                <AdminQuotasManagerSection />
            </QueryClientProvider>,
        );

        await waitFor(() => expect(screen.getAllByText(/pilot_pro/).length).toBeGreaterThan(0));
        // 36/40 = 90% >= 85% -> nearLimit KPI = 1, allocated = 40.0h
        expect(screen.getByText('40.0h')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'admin.billing.edit'}));

        const drawer = await screen.findByRole('dialog');
        const hoursInput = within(drawer).getByRole('spinbutton');
        fireEvent.change(hoursInput, {target: {value: '80'}});
        fireEvent.click(within(drawer).getByRole('button', {name: 'admin.billing.saveChanges'}));

        await waitFor(() => expect(putCalls.some(c => c.body?.flightHoursLimit === 80)).toBe(true));

        // Error state
        cleanup();
        failLoad = true;
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        render(
            <QueryClientProvider client={qc}>
                <AdminQuotasManagerSection />
            </QueryClientProvider>,
        );
        await waitFor(() => expect(screen.getByText(/Hệ thống đang bận/)).toBeTruthy());
    });
});
