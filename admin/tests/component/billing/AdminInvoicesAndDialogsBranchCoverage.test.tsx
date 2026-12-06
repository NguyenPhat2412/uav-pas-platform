// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminInvoicesPanel} from '@/components/billing/invoices/AdminInvoicesPanel';
import {
    ConfirmBankTransferDialog,
    CreateInvoiceDialog,
    PaymentGatewayModal,
} from '@/components/billing/invoices/AdminInvoiceDialogs';
import {ApiError} from '@/lib/api';
import type {Invoice, ServicePlan} from '@/types';

const state = vi.hoisted(() => ({
    wsConnected: true,
    gatewayData: undefined as {bankTransferConfigured: boolean; bankName?: string; bankBin?: string; accountNumber?: string; accountName?: string; vatRate: number} | undefined,
    invoicesQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as {content: Invoice[]; totalPages: number; totalElements: number} | undefined,
    },
    downloadOpts: null as {onError?: (e: unknown) => void} | null,
    downloadMutate: vi.fn(),
    downloadPending: false,
    downloadVars: undefined as {id: number; code: string} | undefined,
    emailOpts: null as {onSuccess?: (r: {invoiceCode: string; recipientEmail: string}) => void; onError?: (e: unknown) => void} | null,
    emailMutate: vi.fn(),
    emailPending: false,
    emailVars: undefined as number | undefined,
    customerSearchQuery: {
        data: undefined as {content: Array<{id: number; username: string; fullName?: string}>} | undefined,
        isFetched: false,
    },
    plansData: [{id: 1, name: 'Pro Plan'}] as ServicePlan[],
    missionsData: {content: [{id: 77, code: 'MSN-77', title: 'Field Survey'}]},
    createInvoiceMutation: {mutateAsync: vi.fn(), isPending: false, error: null as unknown},
    confirmOpts: null as {onSuccess?: (s: {code: string}) => void; onError?: (e: unknown) => void} | null,
    confirmMutate: vi.fn(),
    confirmPending: false,
}));

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn(), info: vi.fn()}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatCurrency: (v: number) => `${v} VND`,
        formatDate: (v: string) => `d:${v}`,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({toast: toastMock}));

vi.mock('@/hooks/useBillingAdmin', () => ({
    useAdminBillingRealtime: () => ({wsConnected: state.wsConnected}),
    usePaymentGatewayConfig: () => ({data: state.gatewayData}),
    useAdminInvoices: () => state.invoicesQuery,
    useDownloadAdminInvoiceReceipt: (opts?: {onError?: (e: unknown) => void}) => {
        state.downloadOpts = opts ?? null;
        return {mutate: state.downloadMutate, isPending: state.downloadPending, variables: state.downloadVars};
    },
    useSendAdminInvoiceEmail: (opts?: {onSuccess?: (r: {invoiceCode: string; recipientEmail: string}) => void; onError?: (e: unknown) => void}) => {
        state.emailOpts = opts ?? null;
        return {mutate: state.emailMutate, isPending: state.emailPending, variables: state.emailVars};
    },
    useInvoiceCustomerSearch: () => state.customerSearchQuery,
    useBillingPlans: () => ({data: state.plansData}),
    useCreateInvoice: () => state.createInvoiceMutation,
    useConfirmBankTransfer: (opts?: {onSuccess?: (s: {code: string}) => void; onError?: (e: unknown) => void}) => {
        state.confirmOpts = opts ?? null;
        return {mutate: state.confirmMutate, isPending: state.confirmPending};
    },
}));

vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissions: () => ({data: state.missionsData}),
}));

vi.mock('@/components/billing/reconciliation/PaymentGatewaySettingsSection', () => ({
    PaymentGatewaySettingsSection: ({onSaved}: {onSaved?: () => void}) => (
        <button type="button" onClick={onSaved}>save-pg-mock</button>
    ),
}));

describe('AdminInvoicesPanel branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.wsConnected = true;
        state.gatewayData = undefined;
        state.downloadPending = false;
        state.emailPending = false;
        state.invoicesQuery = {isPending: false, isError: false, error: null, refetch: vi.fn(), data: {content: [], totalPages: 1, totalElements: 0}};
    });
    afterEach(cleanup);

    it('covers gateway states (none, unconfigured, configured with bankBin fallback & ws reconnecting), filters, empty/populated/paginated invoices, and actions', () => {
        // 1. No gateway + empty ALL filter -> click VietQR button to open modal & close
        const {rerender} = render(<AdminInvoicesPanel/>);
        expect(screen.getByText('admin.invoices.empty')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /Cổng thanh toán VietQR/}));
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getByText('save-pg-mock'));
        expect(screen.queryByRole('dialog')).toBeNull();

        // 2. Unconfigured gateway + switch filter to OVERDUE (shows emptyFilter)
        state.gatewayData = {bankTransferConfigured: false, vatRate: 0.1};
        rerender(<AdminInvoicesPanel/>);
        fireEvent.change(screen.getByRole('combobox'), {target: {value: 'OVERDUE'}});
        expect(screen.getByText('admin.invoices.emptyFilter')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /Thiết lập VietQR ngay/}));
        fireEvent.click(screen.getByRole('button', {name: 'Đóng'}));

        // 3. Configured gateway (bankName empty -> bankBin fallback, wsConnected=false) + rich invoices + pagination
        state.wsConnected = false;
        state.gatewayData = {bankTransferConfigured: true, bankName: '', bankBin: '970436', accountNumber: '0123456', accountName: 'UAV CO', vatRate: 0.08};
        const inv1 = {
            id: 1, code: 'INV-1', username: 'u1', amount: 100000, status: 'PENDING',
            dueDate: '2020-01-01T00:00:00Z', notes: 'Overdue note',
            lastEmailedTo: 'u1@x.com', lastEmailedAt: '2026-01-01T00:00:00Z',
            missionTitle: 'Mission A',
        } as unknown as Invoice;
        const inv2 = {
            id: 2, code: 'INV-2', username: 'u2', amount: 200000, status: 'PAID',
            dueDate: '2029-01-01T00:00:00Z', paidAt: '2026-02-01T00:00:00Z',
            lastEmailedTo: 'u2@x.com', lastEmailedAt: null,
            planName: 'Pro',
        } as unknown as Invoice;
        const inv3 = {
            id: 3, code: 'INV-3', username: 'u3', amount: 300000, status: 'FAILED',
        } as unknown as Invoice;
        state.invoicesQuery.data = {content: [inv1, inv2, inv3], totalPages: 2, totalElements: 25};
        rerender(<AdminInvoicesPanel/>);

        expect(screen.getByText('970436')).toBeTruthy();
        expect(screen.getByText('Đang kết nối lại')).toBeTruthy();
        expect(screen.getByText('admin.invoices.overdue')).toBeTruthy();

        // Trigger email, PDF, confirm bank transfer, and create invoice modals + mutation callbacks
        fireEvent.click(screen.getByLabelText('admin.invoices.sendEmailAria:code=INV-1'));
        expect(state.emailMutate).toHaveBeenCalledWith(1);
        fireEvent.click(screen.getByLabelText('admin.invoices.downloadPdfAria:code=INV-1'));
        expect(state.downloadMutate).toHaveBeenCalledWith({id: 1, code: 'INV-1'});

        act(() => {
            state.downloadOpts?.onError?.(new Error('pdf-err'));
            state.downloadOpts?.onError?.('raw-pdf');
            state.emailOpts?.onSuccess?.({invoiceCode: 'INV-1', recipientEmail: 'u1@x.com'});
            state.emailOpts?.onError?.(new Error('mail-err'));
            state.emailOpts?.onError?.('raw-mail');
        });
        expect(toastMock.error).toHaveBeenCalledTimes(4);
        expect(toastMock.success).toHaveBeenCalledTimes(1);

        // Open confirm dialog -> close
        fireEvent.click(screen.getByRole('button', {name: 'admin.invoices.confirm'}));
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Đóng'}));

        // Open gateway config from configured bar
        fireEvent.click(screen.getByRole('button', {name: /Cấu hình thanh toán/}));
        fireEvent.click(screen.getByRole('button', {name: 'Đóng'}));

        // Switch filter to PAID (hits status: key branch)
        fireEvent.change(screen.getByRole('combobox'), {target: {value: 'PAID'}});
    });
});

describe('AdminInvoiceDialogs full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.customerSearchQuery = {data: undefined, isFetched: false};
        state.createInvoiceMutation = {mutateAsync: vi.fn(), isPending: false, error: null};
        state.confirmPending = false;
    });
    afterEach(cleanup);

    it('covers CreateInvoiceDialog customer search empty/results/change, form fields, submit error/success, and backdrop close', async () => {
        const onClose = vi.fn();
        const onCreated = vi.fn();

        // 1. Empty search results when keyword >= 2 & isFetched
        state.customerSearchQuery = {data: {content: []}, isFetched: true};
        const {rerender} = render(<CreateInvoiceDialog onClose={onClose} onCreated={onCreated}/>);
        const searchInput = screen.getByPlaceholderText('admin.invoices.customerSearch');
        fireEvent.change(searchInput, {target: {value: 'zz'}});
        expect(screen.getByText('admin.invoices.noCustomer')).toBeTruthy();

        // Submit while incomplete -> early return
        fireEvent.submit(screen.getByRole('dialog'));
        expect(state.createInvoiceMutation.mutateAsync).not.toHaveBeenCalled();

        // 2. Results returned -> pick customer -> click change -> pick again
        state.customerSearchQuery = {data: {content: [{id: 5, username: 'alice', fullName: ''}, {id: 6, username: 'bob', fullName: 'Bob Tran'}]}, isFetched: true};
        rerender(<CreateInvoiceDialog onClose={onClose} onCreated={onCreated}/>);
        fireEvent.click(screen.getByText('@alice'));
        expect(screen.getByText('admin.invoices.change')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'admin.invoices.change'}));
        fireEvent.click(screen.getByText('Bob Tran'));

        // Fill amount, plan, mission, notes
        fireEvent.change(document.getElementById('invoice-amount')!, {target: {value: '500000'}});
        fireEvent.change(document.getElementById('invoice-plan')!, {target: {value: '1'}});
        fireEvent.change(document.getElementById('invoice-mission')!, {target: {value: '77'}});
        fireEvent.change(document.getElementById('invoice-notes')!, {target: {value: 'Manual invoice'}});

        // Submit rejects (generic error)
        state.createInvoiceMutation.mutateAsync.mockRejectedValueOnce(new Error('create-fail'));
        state.createInvoiceMutation.error = new ApiError(500, 'Err', 'create-fail', '/invoices');
        fireEvent.submit(screen.getByRole('dialog'));
        await waitFor(() => expect(state.createInvoiceMutation.mutateAsync).toHaveBeenCalledTimes(1));

        // Submit succeeds
        state.createInvoiceMutation.error = null;
        state.createInvoiceMutation.mutateAsync.mockResolvedValueOnce({code: 'INV-999'});
        fireEvent.submit(screen.getByRole('dialog'));
        await waitFor(() => expect(onCreated).toHaveBeenCalledWith('INV-999'));

        // Backdrop close
        fireEvent.mouseDown(screen.getByRole('dialog').parentElement!);
        expect(onClose).toHaveBeenCalled();
    });

    it('covers ConfirmBankTransferDialog quick-fill, empty submit guard, mutate + callbacks, and PaymentGatewayModal backdrop', () => {
        const onClose = vi.fn();
        const inv = {id: 9, code: 'INV-009', username: 'pilot', amount: 750000, status: 'PENDING'} as Invoice;
        const {unmount} = render(<ConfirmBankTransferDialog invoice={inv} onClose={onClose}/>);

        // Submit empty -> guard returns early
        fireEvent.submit(screen.getByRole('dialog'));
        expect(state.confirmMutate).not.toHaveBeenCalled();

        // Click suggested ref button -> fills input -> submit
        fireEvent.click(screen.getByRole('button', {name: /Điền nhanh mã chứng từ/}));
        fireEvent.submit(screen.getByRole('dialog'));
        expect(state.confirmMutate).toHaveBeenCalledWith(expect.objectContaining({id: 9}));

        // Exercise onSuccess + onError (Error & non-Error)
        act(() => {
            state.confirmOpts?.onError?.(new Error('ref-err'));
            state.confirmOpts?.onError?.('raw-ref');
            state.confirmOpts?.onSuccess?.({code: 'INV-009'});
        });
        expect(toastMock.error).toHaveBeenCalledTimes(2);
        expect(toastMock.success).toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);

        // Backdrop click
        fireEvent.mouseDown(screen.getByRole('dialog').parentElement!);
        expect(onClose).toHaveBeenCalledTimes(2);
        unmount();

        // PaymentGatewayModal backdrop click
        const onPgClose = vi.fn();
        render(<PaymentGatewayModal onClose={onPgClose}/>);
        fireEvent.mouseDown(screen.getByRole('dialog').parentElement!);
        expect(onPgClose).toHaveBeenCalledTimes(1);
    });
});
