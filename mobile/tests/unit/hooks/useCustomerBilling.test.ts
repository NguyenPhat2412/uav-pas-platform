import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {bankTransferService, customerBillingService} from '@/api/customer-billing.api';
import {
    isBankTransferUnconfiguredError,
    useBankTransferInstructions,
    useBilling,
    useBillingActions,
    useBillingRealtime,
    useInvoiceRecord,
} from '@/hooks/useCustomerBilling';
import {sessionStore} from '@/lib/api/session';
import {realtimeWs, type RealtimeServerFrame} from '@/lib/realtime/realtime-ws';
import {useAuth} from '@/providers/AuthContext';
import {billingKeys} from '@/shared/hooks/billing-query-keys';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/customer-billing.api', () => ({
    customerBillingService: {
        quota: vi.fn(),
        invoices: vi.fn(),
        plans: vi.fn(),
        cancel: vi.fn(),
        receiptDataUri: vi.fn(),
        sendInvoiceEmail: vi.fn(),
    },
    bankTransferService: {
        instructions: vi.fn(),
        subscribe: vi.fn(),
    },
}));

vi.mock('@/lib/api/session', () => ({
    sessionStore: {
        read: vi.fn(),
    },
}));

vi.mock('@/lib/realtime/realtime-ws', () => ({
    realtimeWs: {
        isConnected: vi.fn(),
        syncAccessToken: vi.fn(),
        subscribeStatus: vi.fn(),
        subscribe: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useCustomerBilling hooks', () => {
    let statusListeners: ((connected: boolean) => void)[] = [];
    let frameListeners: ((frame: RealtimeServerFrame) => void)[] = [];

    beforeEach(() => {
        vi.clearAllMocks();
        statusListeners = [];
        frameListeners = [];
        vi.mocked(sessionStore.read).mockReturnValue({accessToken: 'jwt-bill'} as never);
        vi.mocked(realtimeWs.isConnected).mockReturnValue(true);
        vi.mocked(realtimeWs.subscribeStatus).mockImplementation(cb => {
            statusListeners.push(cb);
            return () => {
                statusListeners = statusListeners.filter(fn => fn !== cb);
            };
        });
        vi.mocked(realtimeWs.subscribe).mockImplementation(cb => {
            frameListeners.push(cb);
            return () => {
                frameListeners = frameListeners.filter(fn => fn !== cb);
            };
        });
        vi.mocked(useAuth).mockReturnValue({user: {id: 55}} as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useBillingRealtime patches bank-transfer & invoice caches (including escrowStatus -> HELD) and records settled invoice', async () => {
        const {result, queryClient} = await renderHook(() => useBillingRealtime(77));
        queryClient.setQueryData(billingKeys.customer(55, 'bank-transfer', 77), {invoiceId: 77, status: 'PENDING'});
        queryClient.setQueryData(billingKeys.customer(55, 'invoices'), {
            content: [
                {id: 77, status: 'PENDING', providerId: 3, escrowStatus: 'UNFUNDED'},
                {id: 78, status: 'PENDING', providerId: null, escrowStatus: 'NONE'},
            ],
        });
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            statusListeners.forEach(fn => fn(false));
        });
        expect(result.current.wsConnected).toBe(false);

        const paidFrame = {
            type: 'INVOICE_UPDATED',
            invoiceId: 77,
            invoiceCode: 'INV-77',
            status: 'PAID',
            timestamp: '2026-12-05T11:00:00Z',
        } as RealtimeServerFrame;

        await act(async () => {
            frameListeners.forEach(fn => fn(paidFrame));
        });

        expect(result.current.lastSettledInvoice).toEqual({
            invoiceId: 77,
            invoiceCode: 'INV-77',
            status: 'PAID',
            timestamp: '2026-12-05T11:00:00Z',
        });
        expect(queryClient.getQueryData(billingKeys.customer(55, 'bank-transfer', 77))).toMatchObject({status: 'PAID'});
        expect(queryClient.getQueryData(billingKeys.customer(55, 'invoices'))).toMatchObject({
            content: [
                {id: 77, status: 'PAID', escrowStatus: 'HELD'},
                {id: 78, status: 'PENDING', escrowStatus: 'NONE'},
            ],
        });
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: billingKeys.customer(55)});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(55, 'customer')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(55, 'marketplace')});

        // Duplicate same frame object is ignored for cache patching
        invalidateSpy.mockClear();
        await act(async () => {
            frameListeners.forEach(fn => fn(paidFrame));
        });
        expect(invalidateSpy).not.toHaveBeenCalled();
    });

    test('useBilling, useBankTransferInstructions (PENDING -> PAID invalidation), and useInvoiceRecord work together', async () => {
        vi.mocked(customerBillingService.quota).mockResolvedValue({used: 2, limit: 10} as never);
        vi.mocked(customerBillingService.invoices).mockResolvedValue({
            content: [{id: 88, invoiceCode: 'INV-88', status: 'PENDING'}],
        } as never);
        vi.mocked(customerBillingService.plans).mockResolvedValue([{code: 'PRO'}] as never);
        vi.mocked(bankTransferService.instructions)
            .mockResolvedValueOnce({invoiceId: 88, status: 'PENDING'} as never)
            .mockResolvedValueOnce({invoiceId: 88, status: 'PAID'} as never);

        const billing = await renderHook(() => useBilling());
        await waitFor(() => {
            expect(billing.result.current.quota.data).toEqual({used: 2, limit: 10});
            expect(billing.result.current.invoices.isSuccess).toBe(true);
            expect(billing.result.current.plans.isSuccess).toBe(true);
        });

        const rec = await renderHook(() => useInvoiceRecord(88), {queryClient: billing.queryClient});
        expect(rec.result.current).toMatchObject({id: 88, invoiceCode: 'INV-88'});

        const transfer = await renderHook(() => useBankTransferInstructions(88));
        await waitFor(() => expect(transfer.result.current.data).toMatchObject({status: 'PENDING'}));

        const invalidateSpy = vi.spyOn(transfer.queryClient, 'invalidateQueries');
        await act(async () => {
            await transfer.result.current.refetch();
        });
        await waitFor(() => expect(transfer.result.current.data).toMatchObject({status: 'PAID'}));
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: billingKeys.customer(55)});
    });

    test('useBillingActions executes subscribe, cancel, downloadReceipt, and sendEmail (patching caches)', async () => {
        vi.mocked(bankTransferService.subscribe).mockResolvedValue({id: 90} as never);
        vi.mocked(customerBillingService.cancel).mockResolvedValue({id: 90, status: 'CANCELLED'} as never);
        vi.mocked(customerBillingService.receiptDataUri).mockResolvedValue('data:application/pdf;base64,AA==');
        vi.mocked(customerBillingService.sendInvoiceEmail).mockResolvedValue({
            invoiceId: 90,
            recipientEmail: 'finance@farm.vn',
            sentAt: '2026-12-05T12:00:00Z',
        } as never);

        const {result, queryClient} = await renderHook(() => useBillingActions());
        queryClient.setQueryData(billingKeys.customer(55, 'bank-transfer', 90), {invoiceId: 90, status: 'PENDING'});
        queryClient.setQueryData(billingKeys.customer(55, 'invoices'), {
            content: [{id: 90, status: 'PENDING'}],
        });

        let pdfUri = '';
        await act(async () => {
            await result.current.subscribe.mutateAsync('PRO');
            await result.current.cancel.mutateAsync(90);
            pdfUri = await result.current.downloadReceipt.mutateAsync(90);
            await result.current.sendEmail.mutateAsync(90);
        });

        expect(pdfUri).toBe('data:application/pdf;base64,AA==');
        expect(queryClient.getQueryData(billingKeys.customer(55, 'bank-transfer', 90))).toMatchObject({
            lastEmailedTo: 'finance@farm.vn',
            lastEmailedAt: '2026-12-05T12:00:00Z',
        });
        expect(queryClient.getQueryData(billingKeys.customer(55, 'invoices'))).toMatchObject({
            content: [{id: 90, lastEmailedTo: 'finance@farm.vn', lastEmailedAt: '2026-12-05T12:00:00Z'}],
        });
    });

    test('isBankTransferUnconfiguredError distinguishes PAYMENT_UNAVAILABLE from real transport failures', () => {
        expect(isBankTransferUnconfiguredError({status: 503, code: 'PAYMENT_UNAVAILABLE'})).toBe(true);
        expect(isBankTransferUnconfiguredError({status: 503, code: 'BANK_TRANSFER_NOT_CONFIGURED'})).toBe(true);
        expect(isBankTransferUnconfiguredError(Object.assign(new Error('Payment gateway is not configured'), {status: 503}))).toBe(true);
        expect(isBankTransferUnconfiguredError({status: 503, code: 'MAINTENANCE_MODE'})).toBe(false);
        expect(isBankTransferUnconfiguredError(new Error('offline'))).toBe(false);
        expect(isBankTransferUnconfiguredError(null)).toBe(false);
    });
});
