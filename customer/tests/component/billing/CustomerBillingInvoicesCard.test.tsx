// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {CustomerBillingInvoicesCard} from '@/components/billing/CustomerBillingInvoicesCard';
import type {Invoice} from '@/types/customer';

const openSupportMock = vi.fn();

vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('@/hooks/usePublicSupport', () => ({
    openPublicSupportWidget: (...args: unknown[]) => openSupportMock(...args),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatCurrency: (n: number) => `${n} ₫`,
        formatDate: (v: string) => v.slice(0, 10),
    }),
}));

const pendingInv: Invoice = {
    id: 10,
    code: 'INV-2026-010',
    amount: 2_500_000,
    status: 'PENDING',
    createdAt: '2026-05-01T08:00:00Z',
    dueDate: '2026-05-08T08:00:00Z',
    missionTitle: 'Khảo sát khu công nghiệp',
    lastEmailedTo: 'billing@uav.vn',
} as Invoice;

const paidInv: Invoice = {
    id: 11,
    code: 'INV-2026-011',
    amount: 1_000_000,
    status: 'PAID',
    createdAt: '2026-04-01T08:00:00Z',
    dueDate: '2026-04-08T08:00:00Z',
    paidAt: '2026-04-02T09:00:00Z',
    planName: 'Gói Chuyên Nghiệp (Pro)',
} as Invoice;

describe('CustomerBillingInvoicesCard', () => {
    afterEach(cleanup);
    beforeEach(() => openSupportMock.mockClear());

    it('renders empty state with catalog link when no invoices exist', () => {
        render(
            <CustomerBillingInvoicesCard
                testId="inv-card"
                invoices={[]}
                isLoading={false}
                hasError={false}
                transferEnabled={true}
                awaitingTransferHint="hint"
                downloadingInvoiceId={null}
                onPay={vi.fn()}
                onDownloadReceipt={vi.fn()}
            />,
        );
        expect(screen.getByRole('status')).toBeTruthy();
        expect(screen.getByRole('link', {name: 'marketplaceShop.exploreCatalogCta'}).getAttribute('href')).toBe('/customer/services');
    });

    it('wires VietQR pay, reconcile support prompt, email dispatch, and PDF receipt download actions', () => {
        const onPay = vi.fn();
        const onDownload = vi.fn();
        const onSendEmail = vi.fn();
        render(
            <CustomerBillingInvoicesCard
                testId="inv-card"
                invoices={[pendingInv, paidInv]}
                highlightedInvoiceId={10}
                isLoading={false}
                hasError={false}
                transferEnabled={true}
                wsConnected={true}
                awaitingTransferHint="hint"
                downloadingInvoiceId={null}
                sendingEmailInvoiceId={null}
                onPay={onPay}
                onDownloadReceipt={onDownload}
                onSendEmail={onSendEmail}
            />,
        );

        expect(screen.getByText(/billing@uav\.vn/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'billingPage.viewPayment'}));
        expect(onPay).toHaveBeenCalledWith(pendingInv);

        const emailButtons = screen.getAllByRole('button', {name: /billingPage\.sendEmailAria/});
        fireEvent.click(emailButtons[0]);
        expect(onSendEmail).toHaveBeenCalledWith(10);

        const pdfButtons = screen.getAllByRole('button', {name: /billingPage\.downloadPdfAria/});
        fireEvent.click(pdfButtons[1]);
        expect(onDownload).toHaveBeenCalledWith(11, 'INV-2026-011');

        cleanup();
        render(
            <CustomerBillingInvoicesCard
                testId="inv-card-unconfigured"
                invoices={[pendingInv]}
                isLoading={false}
                hasError={false}
                transferEnabled={false}
                awaitingTransferHint="hint"
                downloadingInvoiceId={null}
                onPay={onPay}
                onDownloadReceipt={onDownload}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'payment.contactAdminReconcile'}));
        expect(openSupportMock).toHaveBeenCalledWith(expect.objectContaining({topic: 'PRICING_PLAN'}));
    });
});
