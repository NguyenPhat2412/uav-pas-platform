// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, fireEvent, render, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import type {RealtimeServerFrame} from '@/lib/realtime-ws';
import {billingKeys} from '@/hooks/billing-query-keys';
import {
    useBankTransferInstructions,
    useCustomerBillingRealtime,
    useDownloadInvoiceReceipt,
    useMyQuota,
    useSendInvoiceEmail,
} from '@/hooks/useCustomerBilling';
import {
    useCustomerProjectDetail,
    useCustomerProjects,
    useOrderRealtimeSync,
    useOrderSummary,
    useOrderTracking,
    useProjectSubscriptions,
} from '@/hooks/useCustomerProjects';
import {useSidebarController} from '@/hooks/useSidebarController';
import {useSidebarShortcut} from '@/hooks/useSidebarShortcut';

const hMocks = vi.hoisted(() => ({
    user: {id: 11} as {id: number} | null,
    emitFrame: null as ((frame: RealtimeServerFrame) => void) | null,
    wsStatus: 'connected' as 'connected' | 'disconnected' | 'connecting',
    quota: vi.fn(),
    downloadReceipt: vi.fn(),
    sendInvoiceEmail: vi.fn(),
    bankInstructions: vi.fn(),
    projList: vi.fn(),
    projDetail: vi.fn(),
    projSubs: vi.fn(),
    orderSummary: vi.fn(),
    orderTracking: vi.fn(),
    toastSuccess: vi.fn(),
    toastInfo: vi.fn(),
    toastWarning: vi.fn(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: hMocks.user}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...args: unknown[]) => hMocks.toastSuccess(...args),
        info: (...args: unknown[]) => hMocks.toastInfo(...args),
        warning: (...args: unknown[]) => hMocks.toastWarning(...args),
    },
}));
vi.mock('@/lib/realtime-ws', () => ({
    acquireRealtimeConnection: vi.fn(() => vi.fn()),
    getRealtimeStatus: vi.fn(() => hMocks.wsStatus),
    subscribeRealtimeStatus: vi.fn(() => vi.fn()),
    subscribeRealtimeEvents: vi.fn((cb: (frame: RealtimeServerFrame) => void) => {
        hMocks.emitFrame = cb;
        return () => {
            hMocks.emitFrame = null;
        };
    }),
}));
vi.mock('@/api/customer-billing.api', () => ({
    customerBillingService: {
        quota: (...args: unknown[]) => hMocks.quota(...args),
        invoices: vi.fn(async () => ({content: [], totalElements: 0, totalPages: 1})),
        plans: vi.fn(async () => []),
        payInvoice: vi.fn(async () => ({})),
        downloadReceipt: (...args: unknown[]) => hMocks.downloadReceipt(...args),
        sendInvoiceEmail: (...args: unknown[]) => hMocks.sendInvoiceEmail(...args),
    },
}));
vi.mock('@/api/billing.api', () => ({
    bankTransferService: {
        status: vi.fn(async () => ({configured: true})),
        instructions: (...args: unknown[]) => hMocks.bankInstructions(...args),
        subscribe: vi.fn(async () => undefined),
    },
}));
vi.mock('@/api/projects.api', () => ({
    customerProjectsService: {
        list: (...args: unknown[]) => hMocks.projList(...args),
        detail: (...args: unknown[]) => hMocks.projDetail(...args),
        listSubscriptions: (...args: unknown[]) => hMocks.projSubs(...args),
        orderSummary: (...args: unknown[]) => hMocks.orderSummary(...args),
        orderTracking: (...args: unknown[]) => hMocks.orderTracking(...args),
    },
}));
vi.mock('@/utils/receipt-download', () => ({
    triggerReceiptDownload: vi.fn(),
}));

describe('useCustomerBilling & useCustomerProjects branch coverage', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        hMocks.user = {id: 11};
        hMocks.wsStatus = 'connected';
        hMocks.quota.mockReset().mockResolvedValue({planCode: 'PRO'});
        hMocks.downloadReceipt.mockReset().mockResolvedValue(new Blob(['pdf']));
        hMocks.sendInvoiceEmail.mockReset().mockResolvedValue({invoiceId: 101, recipientEmail: 'a@b.vn', sentAt: '2026-05-01T00:00:00Z'});
        hMocks.bankInstructions.mockReset().mockResolvedValue({invoiceId: 200, status: 'PENDING'});
        hMocks.projList.mockReset().mockResolvedValue({content: []});
        hMocks.projDetail.mockReset().mockResolvedValue({id: 5});
        hMocks.projSubs.mockReset().mockResolvedValue({content: []});
        hMocks.orderSummary.mockReset().mockResolvedValue({pending: 0});
        hMocks.orderTracking.mockReset().mockResolvedValue({missionId: 9});
        hMocks.toastSuccess.mockReset();
        hMocks.toastInfo.mockReset();
        hMocks.toastWarning.mockReset();
        qc = new QueryClient({defaultOptions: {queries: {retryDelay: 0}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('covers useCustomerBillingRealtime, useMyQuota, useBankTransferInstructions retry/poll, and useDownloadInvoiceReceipt/useSendInvoiceEmail', async () => {
        // Seed bank-transfer & invoices caches
        qc.setQueryData(billingKeys.customer(11, 'bank-transfer', 101), {invoiceId: 101, status: 'PENDING'});
        qc.setQueryData(billingKeys.customer(11, 'invoices'), {
            content: [
                {id: 101, status: 'PENDING', paidAt: null, providerId: 5, escrowStatus: 'UNFUNDED'},
                {id: 102, status: 'PENDING', paidAt: null, providerId: null, escrowStatus: 'NONE'},
            ],
            totalElements: 2,
            totalPages: 1,
        });

        const rt = renderHook(() => useCustomerBillingRealtime(true), {wrapper});
        // Non-invoice frame ignored
        act(() => {
            hMocks.emitFrame?.({type: 'PONG', timestamp: 't'} as RealtimeServerFrame);
        });
        // INVOICE_UPDATED for 101 -> PAID sets escrowStatus=HELD and paidAt
        act(() => {
            hMocks.emitFrame?.({
                type: 'INVOICE_UPDATED',
                invoiceId: 101,
                invoiceCode: 'INV-101',
                status: 'PAID',
                timestamp: '2026-05-01T01:00:00Z',
            } as RealtimeServerFrame);
        });
        expect(rt.result.current.lastSettledInvoice?.invoiceId).toBe(101);
        // INVOICE_UPDATED for 102 -> FAILED (non-PAID branch)
        act(() => {
            hMocks.emitFrame?.({
                type: 'INVOICE_UPDATED',
                invoiceId: 102,
                invoiceCode: 'INV-102',
                status: 'FAILED',
                timestamp: '2026-05-01T02:00:00Z',
            } as RealtimeServerFrame);
        });
        // Unmount triggers cleanup
        rt.unmount();

        // Disabled realtime & null user
        hMocks.user = null;
        const rtNull = renderHook(() => useCustomerBillingRealtime(false), {wrapper});
        expect(rtNull.result.current.lastSettledInvoice).toBeNull();
        expect(rtNull.result.current.wsConnected).toBe(false);
        hMocks.user = {id: 11};

        // useMyQuota
        const q = renderHook(() => useMyQuota(true), {wrapper});
        await waitFor(() => expect(q.result.current.isSuccess).toBe(true));

        // useBankTransferInstructions retry: 404 doesn't retry; 500 retries; PENDING polls with wsConnected false
        hMocks.wsStatus = 'disconnected';
        hMocks.bankInstructions.mockRejectedValueOnce(new ApiError(500, 'Err', 'fail')).mockResolvedValueOnce({invoiceId: 200, status: 'PENDING'});
        const bt = renderHook(() => useBankTransferInstructions(200, true), {wrapper});
        await waitFor(() => expect(bt.result.current.data?.status).toBe('PENDING'));

        hMocks.bankInstructions.mockRejectedValueOnce(new ApiError(404, 'NotFound', 'missing'));
        const bt404 = renderHook(() => useBankTransferInstructions(201, true), {wrapper});
        await waitFor(() => expect(bt404.result.current.isError).toBe(true));

        // useDownloadInvoiceReceipt & useSendInvoiceEmail with/without onError and with/without cached invoices
        const dl = renderHook(() => useDownloadInvoiceReceipt({onError: vi.fn()}), {wrapper});
        await act(async () => {
            await dl.result.current.mutateAsync({id: 101, code: 'INV-101'});
        });

        const em = renderHook(() => useSendInvoiceEmail({onError: vi.fn()}), {wrapper});
        await act(async () => {
            await em.result.current.mutateAsync(101);
        });
        // Without cached invoices (prev undefined branch)
        qc.removeQueries({queryKey: billingKeys.customer(11, 'invoices')});
        const em2 = renderHook(() => useSendInvoiceEmail(), {wrapper});
        await act(async () => {
            await em2.result.current.mutateAsync(101);
        });
    });

    it('covers useCustomerProjects query retry branches and useOrderRealtimeSync', async () => {
        // Trigger 404 vs non-404 errors on all 5 project hooks so retry callbacks execute
        hMocks.projList.mockRejectedValueOnce(new ApiError(500, 'Err', 'fail')).mockResolvedValueOnce({content: []});
        hMocks.projDetail.mockRejectedValueOnce(new ApiError(404, 'NF', 'nf'));
        hMocks.projSubs.mockRejectedValueOnce(new ApiError(404, 'NF', 'nf'));
        hMocks.orderSummary.mockRejectedValueOnce(new ApiError(500, 'Err', 'fail')).mockResolvedValueOnce({pending: 0});
        hMocks.orderTracking.mockRejectedValueOnce(new ApiError(404, 'NF', 'nf'));

        const p1 = renderHook(() => useCustomerProjects(0, '', 20, true), {wrapper});
        const p2 = renderHook(() => useCustomerProjectDetail(5, true), {wrapper});
        const p3 = renderHook(() => useProjectSubscriptions(5, 0, 20, true), {wrapper});
        const p4 = renderHook(() => useOrderSummary(true), {wrapper});
        const p5 = renderHook(() => useOrderTracking(9, true, true), {wrapper});

        await waitFor(() => expect(p1.result.current.isSuccess).toBe(true));
        await waitFor(() => expect(p2.result.current.isError).toBe(true));
        await waitFor(() => expect(p3.result.current.isError).toBe(true));
        await waitFor(() => expect(p4.result.current.isSuccess).toBe(true));
        await waitFor(() => expect(p5.result.current.isError).toBe(true));

        // useOrderRealtimeSync: null user, non-order frame, mismatched targetMissionId, matching targetMissionId with toast + dedupe, unmount
        hMocks.user = null;
        const syncNull = renderHook(() => useOrderRealtimeSync(9, {notifyToast: true}), {wrapper});
        expect(syncNull.result.current.wsConnected).toBe(false);

        hMocks.user = {id: 11};
        const sync = renderHook(() => useOrderRealtimeSync(9, {notifyToast: true}), {wrapper});
        act(() => {
            hMocks.emitFrame?.({type: 'PONG', timestamp: 't'} as RealtimeServerFrame);
            hMocks.emitFrame?.({type: 'ORDER_UPDATED', missionId: 10, status: 'READY'} as RealtimeServerFrame);
            hMocks.emitFrame?.({type: 'ORDER_UPDATED', missionId: 9, status: 'READY'} as RealtimeServerFrame);
            // Duplicate key suppressed
            hMocks.emitFrame?.({type: 'ORDER_UPDATED', missionId: 9, status: 'READY'} as RealtimeServerFrame);
        });
        expect(hMocks.toastSuccess).toHaveBeenCalledTimes(2);
        sync.unmount();
    });
});

describe('useSidebarController & useSidebarShortcut branch coverage', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        sessionStorage.clear();
        localStorage.clear();
    });

    it('covers useSidebarShortcut across mac/non-mac, editable targets, defaultPrevented, modifiers', () => {
        const toggle = vi.fn();
        const origPlatform = navigator.platform;
        Object.defineProperty(navigator, 'platform', {configurable: true, value: 'MacIntel'});

        const {result, unmount} = renderHook(() => useSidebarShortcut(toggle));
        expect(result.current).toBe('Ctrl+B / ⌘B');

        // Wrong key / altKey / shiftKey / no ctrl|meta -> ignored
        fireEvent.keyDown(window, {key: 'a', ctrlKey: true});
        fireEvent.keyDown(window, {key: 'b', ctrlKey: true, altKey: true});
        fireEvent.keyDown(window, {key: 'b', ctrlKey: true, shiftKey: true});
        fireEvent.keyDown(window, {key: 'b'});
        expect(toggle).not.toHaveBeenCalled();

        // Editable target (INPUT & contentEditable) -> ignored
        const input = document.createElement('input');
        document.body.appendChild(input);
        fireEvent.keyDown(input, {key: 'b', metaKey: true});
        const editableDiv = document.createElement('div');
        Object.defineProperty(editableDiv, 'isContentEditable', {value: true});
        document.body.appendChild(editableDiv);
        fireEvent.keyDown(editableDiv, {key: 'b', ctrlKey: true});
        expect(toggle).not.toHaveBeenCalled();

        // Valid metaKey on Mac triggers toggle
        fireEvent.keyDown(window, {key: 'b', metaKey: true});
        expect(toggle).toHaveBeenCalledTimes(1);

        // defaultPrevented -> ignored
        const ev = new KeyboardEvent('keydown', {key: 'b', ctrlKey: true, cancelable: true});
        ev.preventDefault();
        window.dispatchEvent(ev);
        expect(toggle).toHaveBeenCalledTimes(1);

        input.remove();
        editableDiv.remove();
        unmount();
        Object.defineProperty(navigator, 'platform', {configurable: true, value: origPlatform});
    });

    it('covers useSidebarController focus trap (Tab/Shift+Tab), Escape, desktop resize matchMedia, and navList scroll persistence', () => {
        let changeCb: (() => void) | null = null;
        let matches = false;
        vi.stubGlobal('matchMedia', vi.fn(() => ({
            get matches() {
                return matches;
            },
            addEventListener: (_ev: string, cb: () => void) => {
                changeCb = cb;
            },
            removeEventListener: vi.fn(),
        })));

        sessionStorage.setItem('sb_key_nav_scroll_', '120');

        function Harness() {
            const ctrl = useSidebarController('sb_key');
            return (
                <div>
                    <button ref={ctrl.menuButton} onClick={() => ctrl.setOpen(true)}>open</button>
                    <aside ref={ctrl.rail}>
                        <button className="rail-close">close</button>
                        <button type="button" className="rail-last">last</button>
                    </aside>
                    <nav ref={ctrl.navList}>
                        <a href="/cur" aria-current="page">cur</a>
                    </nav>
                    <span data-testid="open-state">{String(ctrl.open)}</span>
                </div>
            );
        }

        Element.prototype.scrollIntoView = vi.fn();

        try {
            const {getByText, getByTestId, container} = render(<Harness />);
            const nav = container.querySelector('nav')!;
            expect(nav.scrollTop).toBe(120);
            nav.scrollTop = 200;
            fireEvent.scroll(nav);
            expect(sessionStorage.getItem('sb_key_nav_scroll_')).toBe('200');

            // Open drawer -> triggers focus trap effect
            fireEvent.click(getByText('open'));
            expect(getByTestId('open-state').textContent).toBe('true');

            const closeBtn = container.querySelector('.rail-close') as HTMLButtonElement;
            const link = container.querySelector('.rail-last') as HTMLButtonElement;
            vi.spyOn(closeBtn, 'getClientRects').mockReturnValue([{} as DOMRect] as unknown as DOMRectList);
            vi.spyOn(link, 'getClientRects').mockReturnValue([{} as DOMRect] as unknown as DOMRectList);

            // Shift+Tab on first focuses last
            closeBtn.focus();
            document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', shiftKey: true, bubbles: true, cancelable: true}));
            expect(document.activeElement).toBe(link);

            // Tab on last focuses first
            document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', shiftKey: false, bubbles: true, cancelable: true}));
            expect(document.activeElement).toBe(closeBtn);

            // Non-Tab/non-Escape key ignored
            document.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
            expect(getByTestId('open-state').textContent).toBe('true');

            // Desktop resize closes when matches=true (and does nothing when matches=false)
            act(() => {
                matches = false;
                changeCb?.();
            });
            expect(getByTestId('open-state').textContent).toBe('true');

            act(() => {
                matches = true;
                changeCb?.();
            });
            expect(getByTestId('open-state').textContent).toBe('false');

            // Re-open and close with Escape
            fireEvent.click(getByText('open'));
            act(() => {
                document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
            });
            expect(getByTestId('open-state').textContent).toBe('false');
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
