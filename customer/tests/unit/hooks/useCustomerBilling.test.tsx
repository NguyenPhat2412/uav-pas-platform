// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import {billingKeys} from '@/hooks/billing-query-keys';
import {
    isBankTransferUnconfiguredError,
    useBankTransferInstructions,
    useBankTransferStatus,
    useBilling,
    useDownloadInvoiceReceipt,
    useSendInvoiceEmail,
    useSubscribePlan,
} from '@/hooks/useCustomerBilling';
import type {RealtimeServerFrame} from '@/lib/realtime-ws';

let emitFrame: ((frame: RealtimeServerFrame) => void) | null = null;

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 7, username: 'alice'}, can: () => true, permissionsReady: true}),
}));

vi.mock('@/lib/realtime-ws', () => ({
    acquireRealtimeConnection: vi.fn(() => vi.fn()),
    getRealtimeStatus: vi.fn(() => 'connected'),
    subscribeRealtimeStatus: vi.fn(() => vi.fn()),
    subscribeRealtimeEvents: vi.fn((cb: (frame: RealtimeServerFrame) => void) => {
        emitFrame = cb;
        return () => {
            emitFrame = null;
        };
    }),
}));

vi.mock('@/utils/receipt-download', () => ({
    triggerReceiptDownload: vi.fn(),
}));

import {triggerReceiptDownload} from '@/utils/receipt-download';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useCustomerBilling hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-hb';
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('detects unconfigured bank transfer errors across status, code, and message', () => {
        expect(isBankTransferUnconfiguredError(new ApiError(503, 'Service Unavailable', 'down'))).toBe(true);
        expect(isBankTransferUnconfiguredError(new ApiError(400, 'Bad Request', 'err', undefined, 'BANK_TRANSFER_NOT_CONFIGURED'))).toBe(true);
        expect(isBankTransferUnconfiguredError(new ApiError(400, 'Bad Request', 'Hệ thống chưa cấu hình VietQR'))).toBe(true);
        expect(isBankTransferUnconfiguredError(new ApiError(404, 'Not Found', 'Not found'))).toBe(false);
        expect(isBankTransferUnconfiguredError(new Error('other'))).toBe(false);
    });

    it('loads billing queries, settles VietQR invoice via realtime INVOICE_UPDATED, and runs mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/quota')) return json({planName: 'Pro', remainingFlightHours: 10});
            if (path.endsWith('/plans')) return json([{code: 'PRO', name: 'Pro'}]);
            if (path.endsWith('/invoices')) return json({content: [{id: 42, status: 'PENDING', providerId: 5, escrowStatus: 'UNFUNDED'}]});
            if (path.endsWith('/bank-transfer')) return json({configured: true, status: 'PENDING', invoiceId: 42});
            if (path.endsWith('/subscriptions')) return json({id: 99, status: 'PENDING'});
            if (path.endsWith('/receipt')) return new Response('%PDF-1.4', {status: 200, headers: {'content-type': 'application/pdf'}});
            if (path.endsWith('/send-email')) return json({invoiceId: 42, recipientEmail: 'a@b.vn', sentAt: '2026-05-01T10:00:00Z'});
            return json({ok: true});
        }));

        const {result: billing} = renderHook(() => useBilling(0), {wrapper});
        const {result: status} = renderHook(() => useBankTransferStatus(), {wrapper});
        const {result: instr} = renderHook(() => useBankTransferInstructions(42, true), {wrapper});

        await waitFor(() => expect(billing.current.quota.isSuccess).toBe(true));
        await waitFor(() => expect(status.current.isSuccess).toBe(true));
        await waitFor(() => expect(instr.current.isSuccess).toBe(true));

        qc.setQueryData(billingKeys.customer(7, 'invoices'), {
            content: [{id: 42, status: 'PENDING', providerId: 5, escrowStatus: 'UNFUNDED'}],
        });

        act(() => {
            emitFrame?.({
                type: 'INVOICE_UPDATED',
                invoiceId: 42,
                invoiceCode: 'INV-42',
                status: 'PAID',
                timestamp: '2026-05-01T12:00:00Z',
            } as RealtimeServerFrame);
        });

        expect(instr.current.lastSettledInvoice).toMatchObject({invoiceId: 42, status: 'PAID'});
        const cachedInvoices = qc.getQueryData<{content: Array<{status: string; escrowStatus: string}>}>(
            billingKeys.customer(7, 'invoices'),
        );
        expect(cachedInvoices?.content[0]).toMatchObject({status: 'PAID', escrowStatus: 'HELD'});

        const {result: sub} = renderHook(() => useSubscribePlan(), {wrapper});
        const {result: dl} = renderHook(() => useDownloadInvoiceReceipt(), {wrapper});
        const {result: email} = renderHook(() => useSendInvoiceEmail(), {wrapper});

        await act(async () => {
            await sub.current.mutateAsync('PRO');
            await dl.current.mutateAsync({id: 42, code: 'INV-42'});
            await email.current.mutateAsync(42);
        });

        expect(triggerReceiptDownload).toHaveBeenCalledWith(expect.objectContaining({type: 'application/pdf'}), 'INV-42');
    });
});
