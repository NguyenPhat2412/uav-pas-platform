// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import CustomerBillingPage from '@/components/billing/CustomerBillingPanel';

const subscribeMutate = vi.fn();
const downloadMutate = vi.fn();
const emailMutate = vi.fn();
const confirmMock = vi.fn(async () => true);
const refreshMock = vi.fn();

vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatCurrency: (n: number) => `${n} ₫`,
        formatDate: (v: string) => v.slice(0, 10),
    }),
}));
vi.mock('@/providers/ConfirmContext', () => ({confirmDialog: () => confirmMock()}));
vi.mock('@/providers/ToastContext', () => ({toast: {success: vi.fn(), error: vi.fn()}}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useBilling: () => ({
        quota: {
            isLoading: false,
            error: null,
            data: {
                planCode: 'BASIC',
                planName: 'Gói Tiêu Chuẩn (Basic)',
                cycleEnd: '2026-06-01',
                concurrentUavsUsed: 1,
                concurrentUavsLimit: 2,
                flightHoursUsed: 5,
                flightHoursLimit: 20,
                flightHoursRemaining: 15,
            },
        },
        invoices: {
            isLoading: false,
            error: null,
            data: {content: [{id: 42, code: 'INV-42', amount: 1_500_000, status: 'PENDING', createdAt: '2026-05-01', dueDate: '2026-05-08'}]},
        },
        plans: {
            isLoading: false,
            isError: false,
            isSuccess: true,
            data: [
                {id: 1, code: 'BASIC', name: 'Gói Tiêu Chuẩn (Basic)', price: 0, billingCycle: 'MONTHLY', maxMonthlyFlightHours: 20, maxConcurrentUavs: 2, allowSarAi: false, active: true},
                {id: 2, code: 'PRO', name: 'Gói Chuyên Nghiệp (Pro)', price: 2_000_000, billingCycle: 'MONTHLY', maxMonthlyFlightHours: 50, maxConcurrentUavs: 5, allowSarAi: true, active: true},
            ],
        },
    }),
    useCustomerBillingRealtime: () => ({wsConnected: true, lastSettledInvoice: null}),
    useRefreshCustomerBilling: () => refreshMock,
    useBankTransferStatus: () => ({isPending: false, data: {enabled: true}}),
    useSubscribePlan: () => ({mutate: subscribeMutate, isPending: false, variables: null}),
    useDownloadInvoiceReceipt: () => ({mutate: downloadMutate, isPending: false, variables: null}),
    useSendInvoiceEmail: () => ({mutate: emailMutate, isPending: false, variables: null}),
}));
vi.mock('@/components/billing/BankTransferDialog', () => ({
    BankTransferDialog: ({invoiceId, onClose}: {invoiceId: number; onClose: () => void}) => (
        <div data-testid="mock-bt-dialog">
            <span>invoice:{invoiceId}</span>
            <button type="button" onClick={onClose}>close-bt</button>
        </div>
    ),
}));

describe('CustomerBillingPanel', () => {
    afterEach(cleanup);
    beforeEach(() => {
        subscribeMutate.mockClear();
        downloadMutate.mockClear();
        emailMutate.mockClear();
        refreshMock.mockClear();
    });

    it('renders quota progress, plans, and invoice table, and opens BankTransferDialog or subscribes after confirmation', async () => {
        render(<CustomerBillingPage />);
        expect(screen.getByTestId('my-quota')).toBeTruthy();
        expect(screen.getByText('5h')).toBeTruthy();
        expect(screen.getByText('INV-42')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'billingPage.viewPayment'}));
        expect(screen.getByTestId('mock-bt-dialog').textContent).toContain('invoice:42');
        fireEvent.click(screen.getByText('close-bt'));
        expect(refreshMock).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', {name: 'plans.changePlan'}));
        fireEvent.click(screen.getByRole('button', {name: 'plans.subscribe'}));
        await waitFor(() => expect(subscribeMutate).toHaveBeenCalledWith('PRO'));
    });
});
