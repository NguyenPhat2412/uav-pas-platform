import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert, Share} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {BillingScreen} from '@/components/billing/BillingScreen';
import {InvoicePaymentScreen} from '@/components/billing/InvoicePaymentScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {nav, router} from '../_setup/native-mocks';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    quota: {} as Record<string, unknown>,
    invoices: {} as Record<string, unknown>,
    plans: {} as Record<string, unknown>,
    wsConnected: false,
    lastSettledInvoice: null as Record<string, unknown> | null,
    subscribe: {} as ReturnType<typeof m>,
    instructions: {} as Record<string, unknown>,
    invoiceRecord: null as Record<string, unknown> | null,
    refresh: vi.fn(async () => undefined),
    downloadReceipt: {} as ReturnType<typeof m>,
    sendEmail: {} as ReturnType<typeof m>,
    cancel: {} as ReturnType<typeof m>,
}));

vi.mock('react-native-qrcode-svg', () => ({
    default: ({getRef}: { getRef?: (ref: { toDataURL: (cb: (b64: string) => void) => void }) => void }) => {
        getRef?.({toDataURL: cb => cb('YWJj')});
        return React.createElement('div', {'data-testid': 'qr-svg'});
    },
}));

vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useBilling: () => ({
        quota: h.quota,
        invoices: h.invoices,
        plans: h.plans,
        wsConnected: h.wsConnected,
        lastSettledInvoice: h.lastSettledInvoice,
    }),
    useBillingActions: () => ({
        subscribe: h.subscribe,
        refresh: h.refresh,
        downloadReceipt: h.downloadReceipt,
        sendEmail: h.sendEmail,
        cancel: h.cancel,
    }),
    useBankTransferInstructions: () => h.instructions,
    useInvoiceRecord: () => h.invoiceRecord,
    useBillingRealtime: () => ({wsConnected: h.wsConnected}),
    isBankTransferUnconfiguredError: (err: unknown) =>
        Boolean(err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'PAYMENT_UNAVAILABLE'),
}));

describe('BillingScreen & InvoicePaymentScreen branch coverage', () => {
    beforeEach(() => {
        nav.params = {};
        h.quota = q({
            planCode: 'PRO',
            planName: 'Pro',
            flightHoursLimit: 100,
            flightHoursUsed: 95,
            flightHoursRemaining: 5,
            cycleEnd: '2026-12-31T23:59:59Z',
        });
        h.invoices = q({content: []});
        h.plans = q([]);
        h.wsConnected = false;
        h.lastSettledInvoice = null;
        h.subscribe = {
            ...m(),
            mutate: vi.fn((_code: unknown, opts?: { onSuccess?: (inv: unknown) => void; onError?: (e: unknown) => void }) => {
                opts?.onSuccess?.({id: 88});
                opts?.onSuccess?.(null);
                opts?.onError?.(new Error('sub err'));
            }),
        };
        h.instructions = q(undefined);
        h.invoiceRecord = null;
        h.refresh = vi.fn(async () => undefined);
        h.downloadReceipt = {
            ...m(),
            mutateAsync: vi.fn().mockResolvedValueOnce('data:application/pdf;base64,AA==').mockRejectedValueOnce(new Error('pdf err')),
        };
        h.sendEmail = {
            ...m(),
            mutateAsync: vi
                .fn()
                .mockResolvedValueOnce({invoiceCode: 'INV-1', recipientEmail: 'a@b.vn'})
                .mockRejectedValueOnce(new Error('mail err')),
        };
        h.cancel = {
            ...m(),
            mutate: vi.fn((_id: unknown, opts?: { onSuccess?: () => void; onError?: (e: unknown) => void }) => {
                opts?.onSuccess?.();
                opts?.onError?.(new Error('cancel err'));
            }),
        };
        toast.show.mockClear();
        router.push.mockClear();
        router.replace.mockClear();
        vi.spyOn(Share, 'share').mockResolvedValue({action: 'sharedAction'} as never);
    });

    test('BillingScreen covers pending/error/empty states, lastSettledInvoice toast, escrow badges, highlighted ENTERPRISE plan, expand toggle, and subscribe alert', () => {
        // 1) Loading states
        h.quota = loading();
        h.invoices = loading();
        h.plans = loading();
        renderWithProviders(<BillingScreen/>).unmount();

        // 2) No quota + invoice error + empty plans
        h.quota = q(null);
        h.invoices = failed();
        h.plans = q([]);
        const errRender = renderWithProviders(<BillingScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        errRender.unmount();

        // 3) Full populated: 95% danger bar, lastSettledInvoice PAID banner + toast, escrow HELD & DISPUTED badges, highlighted ENTERPRISE plan + FREE plan + current PRO plan
        nav.params = {plan: 'enterprise'};
        h.wsConnected = true;
        h.lastSettledInvoice = {invoiceId: 10, invoiceCode: 'INV-10', status: 'PAID', timestamp: '2026-12-06T10:00:00Z'};
        h.quota = q({
            planCode: 'PRO',
            planName: 'Pro',
            flightHoursLimit: 100,
            flightHoursUsed: 95,
            flightHoursRemaining: 5,
            cycleEnd: '2026-12-31T23:59:59Z',
        });
        h.invoices = q({
            content: [
                {
                    id: 1,
                    code: 'INV-1',
                    status: 'PAID',
                    escrowStatus: 'HELD',
                    missionTitle: 'Bay khảo sát',
                    providerDisplayName: 'SkyTech',
                    dueDate: '2026-12-20T00:00:00Z',
                    amount: 5_000_000,
                },
                {
                    id: 2,
                    code: 'INV-2',
                    status: 'PENDING',
                    escrowStatus: 'DISPUTED',
                    missionTitle: '',
                    planName: '',
                    notes: 'Ghi chú',
                    dueDate: '2026-12-21T00:00:00Z',
                    amount: 2_000_000,
                },
            ],
        });
        h.plans = q([
            {id: 1, code: 'FREE', name: 'Miễn phí', price: 0, maxMonthlyFlightHours: 2, maxConcurrentUavs: 1, allowSarAi: false, active: true},
            {id: 2, code: 'PRO', name: 'Pro', price: 1_000_000, maxMonthlyFlightHours: 20, maxConcurrentUavs: 3, allowSarAi: false, active: true},
            {id: 3, code: 'ENTERPRISE', name: 'Enterprise', price: 5_000_000, maxMonthlyFlightHours: 100, maxConcurrentUavs: 10, allowSarAi: true, active: true},
        ]);

        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
            buttons?.[1]?.onPress?.();
        });

        renderWithProviders(<BillingScreen/>);
        expect(toast.show).toHaveBeenCalled();

        // Starts on PLANS tab because nav.params.plan='enterprise': click plan detail toggles & choose buttons
        for (const btn of screen.getAllByRole('button')) {
            if (!/Lịch sử hóa đơn|Invoice/i.test(btn.textContent ?? '')) fireEvent.click(btn);
        }
        // Switch to INVOICES tab: click invoice cards & support button
        fireEvent.click(screen.getByText(/Lịch sử hóa đơn|Invoice/i));
        for (const btn of screen.getAllByRole('button')) {
            if (!/Các gói dịch vụ|Plans/i.test(btn.textContent ?? '')) fireEvent.click(btn);
        }
        expect(h.subscribe.mutate).toHaveBeenCalled();
        expect(router.push).toHaveBeenCalledWith('/customer/support');
        expect(router.push).toHaveBeenCalledWith({pathname: '/customer/invoices/[id]', params: {id: '88'}});
    });

    test('InvoicePaymentScreen covers error fallback card, PENDING overdue + QR save + copy + checkStatus + cancel, PAID transition, and EXPIRED/CANCELLED closed states', async () => {
        nav.params = {id: '55'};
        h.invoiceRecord = {lastEmailedTo: 'prev@uav.vn'};

        // 1) Loading
        h.instructions = loading();
        renderWithProviders(<InvoicePaymentScreen/>).unmount();

        // 2) Error state with valid invoiceId shows email & share receipt fallback card (lines 98-118)
        h.instructions = failed();
        const errRender = renderWithProviders(<InvoicePaymentScreen/>);
        for (const b of screen.getAllByRole('button')) fireEvent.click(b);
        await waitFor(() => expect(h.sendEmail.mutateAsync).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(h.downloadReceipt.mutateAsync).toHaveBeenCalledTimes(1));
        errRender.unmount();

        // 3) PENDING overdue PLAN invoice with QR, copy lines, saveQr, checkPaymentStatus (error, PAID, stillPending), cancel alert, email error, pdf error
        const refetch = vi
            .fn()
            .mockResolvedValueOnce({error: new Error('net err')})
            .mockResolvedValueOnce({data: {status: 'PAID'}})
            .mockResolvedValueOnce({data: {status: 'PENDING'}});

        h.wsConnected = true;
        h.instructions = q(
            {
                invoiceId: 55,
                invoiceCode: 'INV-55',
                status: 'PENDING',
                kind: 'PLAN',
                total: 1_500_000,
                itemName: 'Gói Pro',
                dueDate: '2020-01-01T00:00:00Z',
                qrPayload: '000201010212...',
                bankName: 'Vietcombank',
                accountNumber: '0123456789',
                accountName: 'UAV PAS',
                transferContent: 'UAV INV55',
                lastEmailedTo: null,
            },
            {refetch},
        );
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
            buttons?.[1]?.onPress?.();
        });

        const {rerender, unmount} = renderWithProviders(<InvoicePaymentScreen/>);
        // Click saveQr, copy lines, checkStatus x3, support, cancel, sendEmail (rejects -> catch), shareReceipt (rejects -> catch)
        const checkBtn = screen.getAllByRole('button').find(b => /kiểm tra/i.test(b.textContent ?? ''))!;
        fireEvent.click(checkBtn);
        await waitFor(() => expect(h.refresh).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(checkBtn.getAttribute('aria-disabled')).not.toBe('true'));
        fireEvent.click(checkBtn);
        await waitFor(() => expect(h.refresh).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(checkBtn.getAttribute('aria-disabled')).not.toBe('true'));
        fireEvent.click(checkBtn);
        await waitFor(() => expect(h.refresh).toHaveBeenCalledTimes(3));

        for (const b of screen.getAllByRole('button')) {
            if (b !== checkBtn) fireEvent.click(b);
        }
        await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalled());
        expect(h.cancel.mutate).toHaveBeenCalled();

        // Transition PENDING -> PAID triggers live toast (lines 55-57)
        h.instructions = q({
            ...(h.instructions.data as Record<string, unknown>),
            status: 'PAID',
        });
        rerender(<InvoicePaymentScreen/>);
        unmount();

        // 4) EXPIRED & CANCELLED closed states (lines 182-183, 202-210)
        h.instructions = q({
            ...(h.instructions.data as Record<string, unknown>),
            status: 'EXPIRED',
        });
        const expRender = renderWithProviders(<InvoicePaymentScreen/>);
        for (const b of screen.getAllByRole('button')) fireEvent.click(b);
        expect(router.replace).toHaveBeenCalledWith('/customer/billing');
        expRender.unmount();

        h.instructions = q({
            ...(h.instructions.data as Record<string, unknown>),
            status: 'CANCELLED',
        });
        renderWithProviders(<InvoicePaymentScreen/>);
    });
});
