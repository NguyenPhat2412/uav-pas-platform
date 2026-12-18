// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ProviderOrdersView} from '@/components/marketplace/provider/ProviderOrdersView';

const push = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({push}),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
    }),
}));

vi.mock('@/lib/realtime-ws', () => ({
    operationsRealtimeClient: {
        subscribeFrames: () => () => undefined,
    },
}));

vi.mock('@/components/marketplace/provider/ProviderStudioShell', () => ({
    ProviderStudioShell: ({title, children}: { title: string; children: ReactNode }) => (
        <div data-testid="studio-shell"><h1>{title}</h1>{children}</div>
    ),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function renderOrders() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    return render(
        <QueryClientProvider client={qc}>
            <ProviderOrdersView />
        </QueryClientProvider>,
    );
}

const ordersFixture = [
    {
        id: 201,
        code: 'ORD-201',
        title: 'Đơn chờ xác nhận',
        locationName: 'Đà Nẵng',
        requestedDate: '2026-06-20',
        status: 'PENDING_CONFIRMATION',
        providerResponseStatus: 'PENDING_PROVIDER',
        quotedSubtotalVnd: 3_500_000,
        uavId: null,
        operatorId: null,
    },
    {
        id: 202,
        code: 'ORD-202',
        title: 'Đơn chờ cất cánh',
        locationName: 'Quảng Nam',
        requestedDate: '2026-06-21',
        status: 'CONFIRMED',
        quotedSubtotalVnd: 4_000_000,
        uavId: 10,
        operatorId: 100,
    },
    {
        id: 203,
        code: 'ORD-203',
        title: 'Đơn đang bay',
        locationName: 'Huế',
        requestedDate: '2026-06-21',
        status: 'IN_PROGRESS',
        quotedSubtotalVnd: 5_000_000,
        uavId: 10,
        operatorId: 100,
    },
    {
        id: 204,
        code: 'ORD-204',
        title: 'Đơn đã bàn giao',
        locationName: 'Hội An',
        requestedDate: '2026-06-18',
        status: 'COMPLETED',
        quotedSubtotalVnd: 2_500_000,
        completionNote: 'Đã gửi đủ ảnh ortho',
    },
];

describe('components/marketplace/provider/ProviderOrdersView', () => {
    beforeEach(() => {
        push.mockReset();
    });

    afterEach(cleanup);

    it('shows onboarding prompt when profile and data are empty, and error alert when orders fail', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/provider/me')) return new Response(null, {status: 204});
            if (url.includes('/fleet')) return json({uavs: [], equipment: []});
            return json([]);
        }));
        renderOrders();
        await waitFor(() => expect(screen.getByText('opsMarketplace.common.requiredOnboardingTitle')).toBeTruthy());

        cleanup();
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/provider/me')) return json({id: 1});
            if (url.includes('/provider/orders')) return json({message: 'Orders down'}, 500);
            if (url.includes('/fleet')) return json({uavs: [], equipment: []});
            return json([]);
        }));
        renderOrders();
        await waitFor(() => {
            const alert = screen.getByRole('alert');
            expect(alert.textContent).toContain('opsMarketplace.common.retry');
            expect(alert.textContent).not.toContain('Orders down');
        });
    });

    it('accepts/rejects pending orders, starts simulation on waiting orders, and completes in-flight orders with deliverable upload', async () => {
        const calls: Array<{method: string; url: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({method: init.method ?? 'GET', url});
            if (url.endsWith('/provider/me')) return json({id: 1, displayName: 'SkyVN'});
            if (url.includes('/fleet')) return json({uavs: [{id: 10, model: 'M350', serialNumber: 'SN-10', status: 'AVAILABLE'}], equipment: []});
            if (url.includes('/pilots')) return json([{id: 100, userId: 100, fullName: 'Pilot An'}]);
            if (url.includes('/orders/201/respond')) return json({...ordersFixture[0], status: 'CONFIRMED'});
            if (url.includes('/orders/201/assign')) return json({...ordersFixture[0], uavId: 10});
            if (url.includes('/orders/202/start')) return json({...ordersFixture[1], status: 'IN_PROGRESS', uavId: 10});
            if (url.includes('/orders/203/complete')) return json({...ordersFixture[2], status: 'COMPLETED'});
            if (url.includes('/media/upload-url')) return json({mediaId: 66, url: 'https://r2.test/m/66'});
            if (url === 'https://r2.test/m/66') return new Response(null, {status: 200});
            if (url.includes('/provider/orders')) return json(ordersFixture);
            return json({ok: true});
        }));

        const {container} = renderOrders();

        await waitFor(() => expect(screen.getByText('Đơn chờ xác nhận')).toBeTruthy());

        // Open detail/action modal for pending order -> open reject box then accept
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.manage ORD-201/}));
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.card\.reject/}));
        expect(screen.getByPlaceholderText('opsMarketplace.orders.card.rejectReasonPlaceholder')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.card\.accept/}));
        await waitFor(() => expect(calls.some(c => c.url.includes('/orders/201/respond'))).toBe(true));

        // Now on WAITING_FLIGHT tab -> open action modal & start simulation navigates to /operations/simulation
        await waitFor(() => expect(screen.getByText('Đơn chờ cất cánh')).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.manage ORD-202/}));
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.card\.startSimulation/}));
        await waitFor(() => expect(push).toHaveBeenCalledWith('/operations/simulation?missionId=202&uavId=10'));

        // Now on IN_FLIGHT tab -> open action modal, upload deliverable & complete order
        await waitFor(() => expect(screen.getByText('Đơn đang bay')).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.manage ORD-203/}));
        const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
        fireEvent.change(fileInput, {target: {files: [new File(['zip'], 'result.zip', {type: 'application/zip'})]}});
        await waitFor(() => expect(screen.getByText(/result\.zip/)).toBeTruthy());

        const noteInput = screen.getByPlaceholderText('opsMarketplace.orders.card.handoverPlaceholder');
        fireEvent.change(noteInput, {target: {value: 'Đã hoàn tất bàn giao'}});
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.card\.completeOrder/}));
        await waitFor(() => expect(calls.some(c => c.url.includes('/orders/203/complete'))).toBe(true));

        // Delivered tab shows completion note
        await waitFor(() => expect(screen.getByText(/Đã gửi đủ ảnh ortho/)).toBeTruthy());
    });
});
