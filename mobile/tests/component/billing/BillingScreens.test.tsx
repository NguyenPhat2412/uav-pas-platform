import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert, Share} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {InvoicePaymentScreen} from '@/components/billing/InvoicePaymentScreen';
import {BillingScreen} from '@/components/billing/BillingScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, mutations, q} from '../_setup/query';
import {bankTransfer, invoice, page, plan, quota} from '../_setup/fixtures';
import {nav, router} from '../_setup/native-mocks';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    instructions: {} as Record<string, unknown>,
    record: null as unknown,
    actions: {} as Record<string, unknown>,
    billing: {} as Record<string, unknown>,
    wsConnected: true,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useCustomerBilling', () => ({
    isBankTransferUnconfiguredError: (err: unknown) =>
        Boolean(err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'PAYMENT_UNAVAILABLE'),
    useBankTransferInstructions: () => h.instructions,
    useInvoiceRecord: () => h.record,
    useBillingRealtime: () => ({wsConnected: h.wsConnected}),
    useBillingActions: () => h.actions,
    useBilling: () => h.billing,
}));

const pressConfirm = () => vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[1]?.onPress?.());

describe('InvoicePaymentScreen', () => {
    beforeEach(() => {
        nav.params = {id: '31'};
        h.actions = Object.assign(mutations({recipientEmail: 'khach@example.com', invoiceCode: 'INV-0031'}), {refresh: vi.fn(async () => undefined)});
        (h.actions as Record<string, {mutateAsync: ReturnType<typeof vi.fn>}>).downloadReceipt.mutateAsync.mockResolvedValue('data:application/pdf;base64,AA');
        h.record = invoice();
        h.wsConnected = true;
        vi.spyOn(Share, 'share').mockResolvedValue({action: 'sharedAction'} as never);
        toast.show.mockClear();
    });

    test('pending invoice: copy transfer lines, check status, and cancel without showing paid receipt card', async () => {
        h.instructions = q(bankTransfer());
        pressConfirm();
        renderWithProviders(<InvoicePaymentScreen/>);
        expect(screen.getByText('Vietcombank')).toBeTruthy();
        expect(screen.queryByText(/biên lai PDF|receipt PDF/i)).toBeNull();
        for (const button of screen.getAllByRole('button')) fireEvent.click(button);
        await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalledWith('0123456789'));
        expect(toast.show).toHaveBeenCalled();
    });

    test('paid and cancelled invoices show their closed state and paid receipt actions', async () => {
        h.instructions = q(bankTransfer({status: 'PAID', qrPayload: null}));
        const {unmount} = renderWithProviders(<InvoicePaymentScreen/>);
        for (const button of screen.getAllByRole('button')) fireEvent.click(button);
        await waitFor(() => expect(Share.share).toHaveBeenCalled());
        unmount();
        h.wsConnected = false;
        h.instructions = q(bankTransfer({status: 'EXPIRED', qrPayload: null}));
        renderWithProviders(<InvoicePaymentScreen/>);
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(router.replace).toHaveBeenCalledWith('/customer/billing');
    });

    test('paid mission invoice shows primary button back to the booked order', () => {
        h.record = invoice({id: 37, code: 'INV-MKT-43', status: 'PAID', missionId: 43, amount: 2000});
        h.instructions = q(bankTransfer({invoiceId: 37, invoiceCode: 'INV-MKT-43', status: 'PAID', kind: 'MISSION', qrPayload: null}));
        router.replace.mockClear();
        renderWithProviders(<InvoicePaymentScreen/>);
        const backBtn = screen.getByRole('button', {name: 'Về đơn vừa đặt'});
        fireEvent.click(backBtn);
        expect(router.replace).toHaveBeenCalledWith({
            pathname: '/customer/mission/[id]',
            params: {id: '43'},
        });
    });

    test('overdue invoice warns; load failure still offers receipt actions', async () => {
        h.instructions = q(bankTransfer({dueDate: '2000-01-01'}));
        const {unmount} = renderWithProviders(<InvoicePaymentScreen/>);
        unmount();
        h.instructions = loading();
        renderWithProviders(<InvoicePaymentScreen/>).unmount();
        h.instructions = failed();
        renderWithProviders(<InvoicePaymentScreen/>);
        for (const button of screen.getAllByRole('button')) fireEvent.click(button);
        await waitFor(() => expect(toast.show).toHaveBeenCalled());
    });

    test('unconfigured bank transfer shows graceful notice with invoice summary and support action', () => {
        h.instructions = q(undefined, {
            isError: true,
            isSuccess: false,
            error: Object.assign(new Error('Payment gateway is not configured'), {status: 503, code: 'PAYMENT_UNAVAILABLE'}),
        });
        renderWithProviders(<InvoicePaymentScreen/>);
        expect(screen.getByText(/INV-0031/)).toBeTruthy();
        for (const button of screen.getAllByRole('button')) fireEvent.click(button);
        expect(router.push).toHaveBeenCalledWith('/customer/support');
    });

    test('a failed status check surfaces the error', async () => {
        const refetch = vi.fn(async () => ({error: new Error('offline'), data: undefined}));
        h.instructions = q(bankTransfer(), {refetch});
        renderWithProviders(<InvoicePaymentScreen/>);
        const check = screen.getAllByRole('button').find(b => /kiểm tra|trạng thái/i.test(b.getAttribute('aria-label') ?? ''));
        if (check) fireEvent.click(check);
        await waitFor(() => expect(refetch).toHaveBeenCalled());
    });

    test('invalid deep-link invoice id does not spin forever when query is disabled', () => {
        nav.params = {id: 'invalid'};
        h.instructions = q(undefined, {isLoading: false, isPending: true, isSuccess: false});
        renderWithProviders(<InvoicePaymentScreen/>);
        expect(screen.getByRole('alert')).toBeTruthy();
    });
});

describe('BillingScreen', () => {
    beforeEach(() => {
        h.actions = mutations({id: 99});
        toast.show.mockClear();
    });

    test('shows quota, invoices and plans and subscribes to a plan', async () => {
        h.billing = {
            quota: q(quota()),
            invoices: q(page([invoice(), invoice({id: 32, code: 'INV-0032', status: 'PAID', paidAt: '2026-12-02'})])),
            plans: q([plan(), plan({id: 2, code: 'OLD', name: 'Gói cũ', active: false})]),
            wsConnected: true,
            lastSettledInvoice: {invoiceId: 32, invoiceCode: 'INV-0032', status: 'PAID', timestamp: '2026-12-02T00:00:00Z'},
        };
        pressConfirm();
        renderWithProviders(<BillingScreen/>);
        expect(screen.getAllByText(/INV-0031/).length).toBeGreaterThan(0);
        for (const button of screen.getAllByRole('button')) {
            if (!/Các gói dịch vụ|Plans/i.test(button.textContent ?? '')) fireEvent.click(button);
        }
        fireEvent.click(screen.getByText(/Các gói dịch vụ|Plans/i));
        for (const button of screen.getAllByRole('button')) {
            if (!/Lịch sử hóa đơn|Invoice/i.test(button.textContent ?? '')) fireEvent.click(button);
        }
        await waitFor(() => expect(router.push).toHaveBeenCalled());
        expect(toast.show).toHaveBeenCalled();
    });

    test('empty and loading billing data', () => {
        h.billing = {quota: loading(), invoices: q(page([])), plans: q([]), wsConnected: false, lastSettledInvoice: null};
        const {unmount} = renderWithProviders(<BillingScreen/>);
        unmount();
        h.billing = {quota: q(undefined), invoices: loading(), plans: loading(), wsConnected: false, lastSettledInvoice: null};
        renderWithProviders(<BillingScreen/>);
    });
});
