// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminRefundsPanel} from '@/components/billing/reconciliation/AdminRefundsPanel';
import {ApiError} from '@/lib/api';
import {confirmDialog} from '@/providers/ConfirmContext';

const api = vi.hoisted(() => ({refunds: vi.fn(), completeRefund: vi.fn(), disputes: vi.fn(), resolveDispute: vi.fn()}));
vi.mock('@/api/billing-admin.api', () => ({billingAdminService: api}));
vi.mock('@/providers/AuthContext', () => ({useAuth: () => ({user: {id: 1}, permissionsReady: true, can: () => true})}));
vi.mock('@/providers/ConfirmContext', () => ({confirmDialog: vi.fn(async () => true)}));
vi.mock('@/providers/ToastContext', () => ({toast: {success: vi.fn(), error: vi.fn()}}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, unknown>) => params ? `${key}:${Object.values(params).join('|')}` : key,
        formatCurrency: (n: number) => `${n}đ`, formatDate: (v: string) => v, formatNumber: String,
    }),
}));

const row = (over = {}) => ({
    id: 5, invoiceId: 9, invoiceCode: 'INV-9', missionId: 3, missionCode: 'MSN-3', customerId: 7, customerName: 'Khách A', customerEmail: 'a@x.vn',
    amountVnd: 1_000_000, status: 'PENDING', reason: 'Khách huỷ', bankName: 'ACB', bankAccountNumber: '12345678', bankAccountHolder: 'NGUYEN A',
    bankReference: null, adminNote: null, processedBy: null, processedAt: null, createdAt: '2026-12-25', ...over,
});
const page = (...content: unknown[]) => ({content, size: 20, totalElements: content.length});
const dispute = {
    invoiceId: 11, invoiceCode: 'INV-11', amountVnd: 2_000_000, providerNetVnd: 1_800_000, missionId: 4, missionCode: 'MSN-4',
    customerName: 'Khách B', providerName: 'Đội bay C', rating: 2, customerComment: 'Ảnh mờ', reviewedAt: null,
};
const show = () => render(
    <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}><AdminRefundsPanel/></QueryClientProvider>,
);

beforeEach(() => {
    Object.values(api).forEach(fn => fn.mockReset());
    vi.mocked(confirmDialog).mockClear();
    api.disputes.mockResolvedValue([dispute]);
});
afterEach(cleanup);

describe('AdminRefundsPanel', () => {
    it('records the transfer with the account that was on screen, and explains a refusal', async () => {
        api.refunds.mockResolvedValue(page(row(), row({id: 6, missionCode: 'MSN-6', bankName: null, bankAccountNumber: null})));
        const {toast} = await import('@/providers/ToastContext');
        api.completeRefund
            .mockRejectedValueOnce(new ApiError(409, 'Conflict', 'Khách vừa đổi tài khoản nhận tiền.', '/x', 'REFUND_ACCOUNT_CHANGED'))
            .mockResolvedValueOnce(row({status: 'REFUNDED'}));
        show();
        const reference = await screen.findByLabelText(/adminCommerce\.refund\.reference/);
        // Only the refund with an account can be closed.
        expect(screen.getByText('adminCommerce.refunds.noAccount')).toBeTruthy();
        const submit = screen.getByRole<HTMLButtonElement>('button', {name: 'adminCommerce.refund.submit'});
        expect(submit.disabled).toBe(true);
        fireEvent.change(reference, {target: {value: ' FT-1 '}});
        fireEvent.click(submit);
        await waitFor(() => expect(api.completeRefund).toHaveBeenCalledWith(5, {bankReference: 'FT-1', paidAccountNumber: '12345678', note: undefined}));
        expect(await screen.findByText('Khách vừa đổi tài khoản nhận tiền.')).toBeTruthy();
        fireEvent.click(submit);
        api.refunds.mockResolvedValue(page());
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('adminCommerce.refunds.completed:MSN-3'));
    });

    it('needs a reason and a confirmation before deciding a dispute', async () => {
        api.refunds.mockResolvedValue(page());
        api.resolveDispute.mockResolvedValue(undefined);
        show();
        expect(await screen.findByText('adminCommerce.refunds.empty.PENDING')).toBeTruthy();
        fireEvent.click(await screen.findByRole('tab', {name: 'adminCommerce.refunds.disputes (1)'}));
        const refund = await screen.findByRole<HTMLButtonElement>('button', {name: 'adminCommerce.refunds.refundCustomer'});
        expect(refund.disabled).toBe(true);
        fireEvent.change(screen.getByLabelText(/adminCommerce\.refunds\.decisionNote/), {target: {value: 'Ảnh không đạt'}});

        vi.mocked(confirmDialog).mockResolvedValueOnce(false);
        fireEvent.click(refund);
        await waitFor(() => expect(confirmDialog).toHaveBeenCalledWith({description: 'adminCommerce.refunds.confirmRefund:2000000đ|Khách B'}));
        expect(api.resolveDispute).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', {name: 'adminCommerce.refunds.payProvider'}));
        await waitFor(() => expect(api.resolveDispute).toHaveBeenCalledWith(11, {refundCustomer: false, note: 'Ảnh không đạt'}));
        expect(confirmDialog).toHaveBeenLastCalledWith({description: 'adminCommerce.refunds.confirmPay:1800000đ|Đội bay C'});
    });

    it('shows the proof of finished refunds and load failures', async () => {
        api.refunds.mockImplementation(async (status: string) => status === 'REFUNDED'
            ? page(row({status: 'REFUNDED', bankReference: 'FT-9', processedBy: 'admin', processedAt: '2026-12-26', adminNote: 'ok'}))
            : Promise.reject(new ApiError(500, 'Error', 'Hệ thống đang bận một chút.', '/x')));
        show();
        expect(await screen.findByText('Hệ thống đang bận một chút.')).toBeTruthy();
        fireEvent.click(screen.getByRole('tab', {name: 'adminCommerce.refunds.refunded'}));
        expect(await screen.findByText('FT-9')).toBeTruthy();
        expect(screen.queryByRole('button', {name: 'adminCommerce.refund.submit'})).toBeNull();
    });
});
