// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useAdminBillingRealtime,
    useAdminInvoices,
    useAllPlans,
    useBillingOutbox,
    useBillingPlans,
    useBillingTransactions,
    useConfirmBankTransfer,
    useCreateInvoice,
    useDownloadAdminInvoiceReceipt,
    useInvoiceCustomerSearch,
    usePaymentGatewayConfig,
    usePlanMutations,
    usePlanStats,
    useRefundTransaction,
    useRetryOutbox,
    useSendAdminInvoiceEmail,
    useUpdatePaymentGatewayConfig,
    useUpdateQuota,
    useUserBillingProfile,
    useUserQuotas,
} from '@/hooks/useBillingAdmin';
import type {AdminRealtimeFrame} from '@/lib/realtime-ws';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_MANAGE']),
}));

const wsState = vi.hoisted(() => ({
    connected: false,
    statusListeners: [] as Array<(connected: boolean) => void>,
    frameListeners: [] as Array<(frame: AdminRealtimeFrame) => void>,
}));

const downloadMock = vi.hoisted(() => vi.fn());

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));

vi.mock('@/lib/realtime-ws', () => ({
    adminRealtimeClient: {
        isConnected: () => wsState.connected,
        subscribeStatus: (cb: (connected: boolean) => void) => {
            wsState.statusListeners.push(cb);
            return () => {
                const i = wsState.statusListeners.indexOf(cb);
                if (i >= 0) wsState.statusListeners.splice(i, 1);
            };
        },
        subscribeFrames: (cb: (frame: AdminRealtimeFrame) => void) => {
            wsState.frameListeners.push(cb);
            return () => {
                const i = wsState.frameListeners.indexOf(cb);
                if (i >= 0) wsState.frameListeners.splice(i, 1);
            };
        },
    },
}));

vi.mock('@/utils/receipt-download', () => ({
    triggerReceiptDownload: (...args: unknown[]) => downloadMock(...args),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useBillingAdmin hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_MANAGE']);
        wsState.connected = false;
        wsState.statusListeners.length = 0;
        wsState.frameListeners.length = 0;
        downloadMock.mockReset();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-billing';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('subscribes to INVOICE_UPDATED frames in useAdminBillingRealtime and invalidates admin billing cache', () => {
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const {result, unmount} = renderHook(() => useAdminBillingRealtime(true), {wrapper});
        expect(result.current.wsConnected).toBe(false);

        act(() => {
            wsState.statusListeners.forEach(cb => cb(true));
        });
        expect(result.current.wsConnected).toBe(true);

        act(() => {
            wsState.frameListeners.forEach(cb =>
                cb({type: 'PONG', timestamp: '2026-05-01T00:00:00Z'}),
            );
        });
        expect(invalidateSpy).not.toHaveBeenCalled();

        act(() => {
            wsState.frameListeners.forEach(cb =>
                cb({type: 'INVOICE_UPDATED', timestamp: '2026-05-01T00:00:01Z', invoiceId: 12, invoiceCode: 'INV-12', status: 'PAID'}),
            );
        });
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['session', 1, 'billing-admin']});

        unmount();
        expect(wsState.frameListeners).toHaveLength(0);
    });

    it('gates payment gateway query on USER_MANAGE and customer search on min 2 trimmed chars', async () => {
        const fetchMock = vi.fn(async () => json({content: [{id: 8, username: 'acme'}], bankBin: '970415'}));
        vi.stubGlobal('fetch', fetchMock);

        authState.allowed = new Set();
        const deniedGateway = renderHook(() => usePaymentGatewayConfig(true), {wrapper});
        const shortSearch = renderHook(() => useInvoiceCustomerSearch(' a ', true), {wrapper});
        expect(deniedGateway.result.current.fetchStatus).toBe('idle');
        expect(shortSearch.result.current.fetchStatus).toBe('idle');
        expect(fetchMock).not.toHaveBeenCalled();

        deniedGateway.unmount();
        shortSearch.unmount();

        authState.allowed = new Set(['USER_MANAGE']);
        const allowedGateway = renderHook(() => usePaymentGatewayConfig(true), {wrapper});
        const validSearch = renderHook(() => useInvoiceCustomerSearch('ac', true), {wrapper});
        await waitFor(() => {
            expect(allowedGateway.result.current.isSuccess).toBe(true);
            expect(validSearch.result.current.isSuccess).toBe(true);
        });
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('strips immutable plan code on update, keeps it on create, and runs billing queries & mutations', async () => {
        const calls: Array<{method: string; path: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
            calls.push({method: init.method ?? 'GET', path: url.pathname, body});
            if (url.pathname.endsWith('/receipt')) {
                return new Response('%PDF-1.4', {status: 200, headers: {'content-type': 'application/pdf'}});
            }
            return json({id: 1, content: [], bankBin: '970415', status: 'PAID'});
        }));

        const plans = renderHook(() => useBillingPlans(), {wrapper});
        const allPlans = renderHook(() => useAllPlans(), {wrapper});
        const stats = renderHook(() => usePlanStats(6), {wrapper});
        const quotas = renderHook(() => useUserQuotas(), {wrapper});
        const invoices = renderHook(() => useAdminInvoices(0, {}), {wrapper});
        const outbox = renderHook(() => useBillingOutbox(0, 'FAILED'), {wrapper});
        const tx = renderHook(() => useBillingTransactions(0, {}), {wrapper});
        const profile = renderHook(() => useUserBillingProfile(9), {wrapper});

        await waitFor(() => {
            expect(plans.result.current.isSuccess).toBe(true);
            expect(allPlans.result.current.isSuccess).toBe(true);
            expect(stats.result.current.isSuccess).toBe(true);
            expect(quotas.result.current.isSuccess).toBe(true);
            expect(invoices.result.current.isSuccess).toBe(true);
            expect(outbox.result.current.isSuccess).toBe(true);
            expect(tx.result.current.isSuccess).toBe(true);
            expect(profile.result.current.isSuccess).toBe(true);
        });

        const planMut = renderHook(() => usePlanMutations(), {wrapper});
        const updateGateway = renderHook(() => useUpdatePaymentGatewayConfig(), {wrapper});
        const updateQuota = renderHook(() => useUpdateQuota(), {wrapper});
        const createInv = renderHook(() => useCreateInvoice(), {wrapper});
        const confirmBt = renderHook(() => useConfirmBankTransfer(), {wrapper});
        const retryOutbox = renderHook(() => useRetryOutbox(), {wrapper});
        const downloadReceipt = renderHook(() => useDownloadAdminInvoiceReceipt(), {wrapper});
        const sendEmail = renderHook(() => useSendAdminInvoiceEmail(), {wrapper});
        const refundTx = renderHook(() => useRefundTransaction(), {wrapper});

        const planInput = {
            code: 'PRO',
            name: 'Pro Plan',
            description: 'Desc',
            monthlyPrice: 500000,
            monthlyFlightHours: 20,
            maxUavs: 5,
            active: true,
        };

        await act(async () => {
            await planMut.result.current.save.mutateAsync({body: planInput});
            await planMut.result.current.save.mutateAsync({id: 7, body: planInput});
            await planMut.result.current.toggle.mutateAsync({id: 7, active: false});
            await updateGateway.result.current.mutateAsync({bankBin: '970415', accountNumber: '123456', accountName: 'UAV'} as never);
            await updateQuota.result.current.mutateAsync({userId: 9, planCode: 'PRO', flightHoursLimit: 50});
            await createInv.result.current.mutateAsync({userId: 9, amount: 500000, description: 'Monthly'} as never);
            await confirmBt.result.current.mutateAsync({id: 12, reference: 'FT-999'});
            await retryOutbox.result.current.mutateAsync('evt-1');
            await downloadReceipt.result.current.mutateAsync({id: 12, code: 'INV-12'});
            await sendEmail.result.current.mutateAsync(12);
            await refundTx.result.current.mutateAsync({id: 88, bankReference: 'RF-88', note: 'Duplicate'});
        });

        const createPlanCall = calls.find(c => c.method === 'POST' && c.path.endsWith('/plans'));
        const updatePlanCall = calls.find(c => c.method === 'PUT' && c.path.endsWith('/plans/7'));
        expect(createPlanCall?.body?.code).toBe('PRO');
        expect(updatePlanCall?.body?.code).toBeUndefined();
        expect(downloadMock).toHaveBeenCalledTimes(1);
        expect((downloadMock.mock.calls[0]?.[0] as Blob).type).toBe('application/pdf');
        expect(downloadMock.mock.calls[0]?.[1]).toBe('INV-12');
        expect(calls.some(c => c.path.includes('/confirm-payment') && c.body?.bankReference === 'FT-999')).toBe(true);
        expect(calls.some(c => c.path.includes('/refund') && c.body?.bankReference === 'RF-88')).toBe(true);
    });
});
