// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {BankTransferDialog} from '@/components/billing/BankTransferDialog';
import {ApiError} from '@/lib/api';

const refetchMock = vi.fn();
const toastMock = {success: vi.fn(), info: vi.fn()};
let mockQuery: Record<string, unknown> = {};

vi.mock('@/hooks/useCustomerBilling', () => ({
    isBankTransferUnconfiguredError: (e: unknown) => e instanceof ApiError && e.status === 503,
    useBankTransferInstructions: () => mockQuery,
}));
vi.mock('@/hooks/useDialogFocusTrap', () => ({
    useDialogFocusTrap: vi.fn(),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string) => k,
        formatCurrency: (n: number) => `${n} VND`,
        formatDate: (v: string) => v,
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        info: (...a: unknown[]) => toastMock.info(...a),
    },
}));
vi.mock('@/components/billing/BankTransferBody', () => ({
    BankTransferBody: ({data, onCheckNow, onClose}: {data: {status: string}; onCheckNow: () => void; onClose: () => void}) => (
        <div>
            <span data-testid="bt-status">{data.status}</span>
            <button type="button" onClick={onCheckNow}>check-now</button>
            <button type="button" onClick={onClose}>body-close</button>
        </div>
    ),
}));
vi.mock('@/components/billing/BankTransferUnconfiguredState', () => ({
    BankTransferUnconfiguredState: () => <div data-testid="bt-unconfigured">unconfigured</div>,
}));

describe('BankTransferDialog', () => {
    afterEach(cleanup);
    beforeEach(() => {
        refetchMock.mockReset();
        toastMock.success.mockClear();
        toastMock.info.mockClear();
    });

    it('renders unconfigured state when transferConfigured is false or backend returns 503', () => {
        mockQuery = {isPending: false, isError: false, data: undefined, wsConnected: false, refetch: refetchMock};
        const {rerender} = render(<BankTransferDialog invoiceId={42} transferConfigured={false} onClose={vi.fn()} />);
        expect(screen.getByTestId('bt-unconfigured')).toBeTruthy();

        mockQuery = {isPending: false, isError: true, error: new ApiError(503, 'Unavailable', 'Unconfigured'), refetch: refetchMock};
        rerender(<BankTransferDialog invoiceId={42} transferConfigured={true} onClose={vi.fn()} />);
        expect(screen.getByTestId('bt-unconfigured')).toBeTruthy();
    });

    it('shows loading skeleton, error alert, pending manual check toast, and PAID realtime transition toast', async () => {
        const onClose = vi.fn();
        mockQuery = {isPending: true, isError: false, wsConnected: false, refetch: refetchMock};
        const {rerender} = render(<BankTransferDialog invoiceId={42} onClose={onClose} />);
        expect(screen.getByRole('dialog')).toBeTruthy();

        mockQuery = {isPending: false, isError: true, error: new Error('Load failed'), wsConnected: false, refetch: refetchMock};
        rerender(<BankTransferDialog invoiceId={42} onClose={onClose} />);
        expect(screen.queryByText('Load failed')).toBeNull();
        expect(screen.getByText(/Chưa thực hiện được thao tác này/)).toBeTruthy();

        refetchMock.mockResolvedValueOnce({data: {status: 'PENDING'}});
        mockQuery = {
            isPending: false,
            isError: false,
            isFetching: false,
            wsConnected: true,
            data: {status: 'PENDING', accountNumber: '0123456', qrPayload: '000201...'},
            refetch: refetchMock,
        };
        rerender(<BankTransferDialog invoiceId={42} onClose={onClose} />);
        expect(screen.getByTestId('bt-status').textContent).toBe('PENDING');

        fireEvent.click(screen.getByText('check-now'));
        await waitFor(() => expect(toastMock.info).toHaveBeenCalledWith('payment.stillPending'));

        // Simulate realtime WebSocket settlement PENDING -> PAID
        mockQuery = {
            ...mockQuery,
            lastSettledInvoice: {invoiceId: 42, invoiceCode: 'INV-42', status: 'PAID', timestamp: '2026-05-01T12:00:00Z'},
        };
        rerender(<BankTransferDialog invoiceId={42} onClose={onClose} />);
        expect(screen.getByTestId('bt-status').textContent).toBe('PAID');
        expect(toastMock.success).toHaveBeenCalledWith('payment.paidSuccess');

        fireEvent.click(screen.getByRole('button', {name: 'payment.close'}));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
