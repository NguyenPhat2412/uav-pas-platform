// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminInvoicesPanel} from '@/components/billing/invoices/AdminInvoicesPanel';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_MANAGE', 'MISSION_VIEW']),
}));

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn()}));
const downloadMock = vi.hoisted(() => vi.fn());

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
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
vi.mock('@/lib/realtime-ws', () => ({
    adminRealtimeClient: {
        isConnected: () => true,
        subscribeStatus: () => () => {},
        subscribeFrames: () => () => {},
    },
}));
vi.mock('@/utils/receipt-download', () => ({
    triggerReceiptDownload: (...a: unknown[]) => downloadMock(...a),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const SAMPLE_INVOICE = {
    id: 42,
    code: 'INV-2026-042',
    username: 'farm_alpha',
    amount: 1500000,
    status: 'PENDING',
    dueDate: '2026-01-01T00:00:00Z',
    planName: 'PRO',
    notes: 'Monthly renewal',
};

describe('AdminInvoicesPanel & AdminInvoiceDialogs', () => {
    let qc: QueryClient;

    const renderPanel = () =>
        render(
            <QueryClientProvider client={qc}>
                <AdminInvoicesPanel />
            </QueryClientProvider>,
        );

    beforeEach(() => {
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_MANAGE', 'MISSION_VIEW']);
        toastMock.success.mockReset();
        toastMock.error.mockReset();
        downloadMock.mockReset();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-inv';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('renders VietQR banner, confirms bank transfer, creates an invoice, sends email, and downloads receipt PDF', async () => {
        const requests: Array<{method: string; path: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            const method = init.method ?? 'GET';
            const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
            requests.push({method, path: url.pathname, body});

            if (url.pathname.includes('/payment-gateway')) {
                return json({
                    bankTransferConfigured: true,
                    bankName: 'Vietcombank',
                    bankBin: '970436',
                    accountNumber: '007100999',
                    accountName: 'UAV PAS CORP',
                    vatRate: 0.08,
                });
            }
            if (url.pathname.endsWith('/confirm-payment')) {
                return json({...SAMPLE_INVOICE, status: 'PAID'});
            }
            if (url.pathname.endsWith('/send-email')) {
                return json({invoiceCode: 'INV-2026-042', recipientEmail: 'billing@farm.vn'});
            }
            if (url.pathname.endsWith('/receipt')) {
                return new Response('%PDF-1.4', {status: 200, headers: {'content-type': 'application/pdf'}});
            }
            if (url.pathname.includes('/users') && method === 'GET') {
                return json({content: [{id: 9, username: 'farm_alpha', fullName: 'Farm Alpha'}]});
            }
            if (url.pathname.includes('/plans') && method === 'GET') {
                return json([{id: 3, code: 'PRO', name: 'Pro Plan'}]);
            }
            if (url.pathname.includes('/invoices') && method === 'POST') {
                return json({id: 99, code: 'INV-2026-099', status: 'PENDING'});
            }
            if (url.pathname.includes('/invoices') && method === 'GET') {
                return json({content: [SAMPLE_INVOICE], totalPages: 1, totalElements: 1});
            }
            return json({content: []});
        }));

        renderPanel();
        await waitFor(() => expect(screen.getByText('INV-2026-042')).toBeTruthy());
        expect(screen.getByText('007100999')).toBeTruthy();

        // 1. Confirm bank transfer dialog
        fireEvent.click(screen.getByRole('button', {name: 'admin.invoices.confirm'}));
        const confirmDlg = await screen.findByRole('dialog');
        const submitConfirm = within(confirmDlg).getByRole('button', {name: 'admin.invoices.confirm'});
        expect((submitConfirm as HTMLButtonElement).disabled).toBe(true);

        fireEvent.change(within(confirmDlg).getByLabelText(/admin\.invoices\.referenceLabel/), {target: {value: 'FT-2026-777'}});
        expect((submitConfirm as HTMLButtonElement).disabled).toBe(false);
        fireEvent.click(submitConfirm);

        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('admin.invoices.confirmed:code=INV-2026-042'));
        expect(requests.some(r => r.path.endsWith('/confirm-payment') && r.body?.bankReference === 'FT-2026-777')).toBe(true);

        // 2. Send email + Download PDF
        fireEvent.click(screen.getByRole('button', {name: /admin\.invoices\.sendEmailAria/}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('billing@farm.vn')));

        fireEvent.click(screen.getByRole('button', {name: /admin\.invoices\.downloadPdfAria/}));
        await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(1));

        // 3. Create invoice dialog: search customer -> pick -> fill amount -> submit
        fireEvent.click(screen.getByRole('button', {name: 'admin.invoices.create'}));
        const createDlg = await screen.findByRole('dialog');
        fireEvent.change(within(createDlg).getByPlaceholderText('admin.invoices.customerSearch'), {target: {value: 'farm'}});
        const pickBtn = await within(createDlg).findByRole('button', {name: /Farm Alpha/});
        fireEvent.click(pickBtn);

        fireEvent.change(within(createDlg).getByLabelText(/admin\.invoices\.amount/), {target: {value: '2500000'}});
        fireEvent.click(within(createDlg).getByRole('button', {name: 'admin.invoices.submit'}));

        await waitFor(() => expect(screen.getByRole('status').textContent).toContain('INV-2026-099'));
    });

    it('shows unconfigured VietQR warning, empty state, and error state on invoices load failure', async () => {
        let failInvoices = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('/payment-gateway')) return json({bankTransferConfigured: false});
            if (failInvoices) return json({message: 'Billing DB down'}, 500);
            return json({content: [], totalPages: 0, totalElements: 0});
        }));

        renderPanel();
        await waitFor(() => expect(screen.getByText('admin.invoices.empty')).toBeTruthy());
        expect(screen.getByText(/VietQR chưa được thiết lập/)).toBeTruthy();

        cleanup();
        failInvoices = true;
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        renderPanel();
        await waitFor(() => expect(screen.getByText(/Hệ thống đang bận/)).toBeTruthy());
    });
});
