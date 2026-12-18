// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {OrderDetail} from '@/components/maintenance/OrderDetail';

const authState = {
    user: {id: 2} as { id: number } | null,
    perms: new Set<string>(['UAV_MAINTENANCE_VIEW', 'UAV_MAINTENANCE_UPDATE']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        can: (code: string) => authState.perms.has(code),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        locale: 'vi',
    }),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

const openOrder = {
    id: 31,
    uavId: 5,
    uavSerialNumber: 'M350-05',
    scheduleId: 11,
    title: 'Thay động cơ trục 2',
    description: 'Rung nhẹ khi cất cánh',
    plannedDate: '2026-06-20',
    technicianName: 'Kỹ sư Minh',
    status: 'OPEN',
    version: 1,
    totalMaterialCost: '2400000',
    createdAt: '2026-06-10T08:00:00Z',
    startedAt: null,
    completedAt: null,
    cancelledAt: null,
    materials: [
        {id: 1, name: 'Động cơ brushless', quantity: '2', unit: 'cái', unitPrice: '1200000', lineTotal: '2400000'},
    ],
};

function renderOrder(id = 31) {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    const refreshLists = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();
    return {
        refreshLists,
        onClose,
        ...render(
            <QueryClientProvider client={qc}>
                <OrderDetail id={id} onClose={onClose} refreshLists={refreshLists} />
            </QueryClientProvider>,
        ),
    };
}

describe('components/maintenance/OrderDetail', () => {
    beforeEach(() => {
        authState.user = {id: 2};
        authState.perms = new Set(['UAV_MAINTENANCE_VIEW', 'UAV_MAINTENANCE_UPDATE']);
        Element.prototype.scrollIntoView = vi.fn();
        HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
            this.setAttribute('open', '');
        };
        HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
            this.removeAttribute('open');
        };
    });

    afterEach(cleanup);

    it('renders order details, edits order info, edits materials, and starts an OPEN repair order', async () => {
        const calls: Array<{method: string; url: string}> = [];
        let currentOrder = {...openOrder};
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({method: init.method ?? 'GET', url});
            if (url.includes('/start') && init.method === 'POST') {
                currentOrder = {...currentOrder, status: 'IN_PROGRESS', version: 3};
                return json(currentOrder);
            }
            if (url.includes('/materials') && init.method === 'PUT') {
                currentOrder = {...currentOrder, version: 2};
                return json(currentOrder);
            }
            if (init.method === 'PUT') {
                return json({...currentOrder, title: 'Thay động cơ trục 2 (updated)', version: 2});
            }
            return json(currentOrder);
        }));

        renderOrder(31);

        await waitFor(() => expect(screen.getByText('Thay động cơ trục 2')).toBeTruthy());
        expect(screen.getByText('Động cơ brushless')).toBeTruthy();

        // Edit order info
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.maintenance.order.editInfo'}));
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.maintenance.order.saveInfo'}));
        await waitFor(() => expect(calls.some(c => c.method === 'PUT' && c.url.endsWith('/orders/31'))).toBe(true));

        // Open MaterialEditor and save
        fireEvent.click(await screen.findByRole('button', {name: 'opsAssets.maintenance.order.editMaterials'}));
        const saveMaterialsBtn = screen.getByRole('button', {name: /opsAssets\.maintenance\.materials\.save/});
        fireEvent.click(saveMaterialsBtn);
        await waitFor(() => expect(calls.some(c => c.method === 'PUT' && c.url.includes('/materials'))).toBe(true));

        // Start order via confirmation form
        fireEvent.click(await screen.findByRole('button', {name: 'opsAssets.maintenance.order.start'}));
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.maintenance.order.confirm.start'}));
        await waitFor(() => expect(calls.some(c => c.method === 'POST' && c.url.includes('/start'))).toBe(true));
    });

    it('requires inspection note & checkbox before completing IN_PROGRESS order, and hides edit actions without update permission', async () => {
        const calls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push(`${init.method ?? 'GET'} ${url}`);
            if (url.includes('/complete')) return json({...openOrder, status: 'COMPLETED', version: 2});
            return json({...openOrder, status: 'IN_PROGRESS', startedAt: '2026-06-11T08:00:00Z'});
        }));

        renderOrder(31);
        await waitFor(() => expect(screen.getByRole('button', {name: 'opsAssets.maintenance.order.complete'})).toBeTruthy());

        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.maintenance.order.complete'}));
        const confirmBtn = screen.getByRole('button', {name: 'opsAssets.maintenance.order.confirm.complete'}) as HTMLButtonElement;
        expect(confirmBtn.disabled).toBe(true);

        // Filling note alone still keeps submit disabled until checkbox is ticked
        fireEvent.change(screen.getByRole('textbox'), {target: {value: 'Đã bay thử 15 phút ổn định'}});
        expect(confirmBtn.disabled).toBe(true);

        fireEvent.click(screen.getByRole('checkbox'));
        expect(confirmBtn.disabled).toBe(false);

        fireEvent.click(confirmBtn);
        await waitFor(() => expect(calls.some(c => c.includes('/complete'))).toBe(true));

        // Read-only permission check
        cleanup();
        authState.perms = new Set(['UAV_MAINTENANCE_VIEW']);
        renderOrder(31);
        await waitFor(() => expect(screen.getByText('opsAssets.maintenance.order.closedNote')).toBeTruthy());
        expect(screen.queryByRole('button', {name: 'opsAssets.maintenance.order.complete'})).toBeNull();
    });

    it('shows error feedback and reload button when fetching order detail fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Order not found'}, 404)));
        renderOrder(999);
        await waitFor(() => expect(screen.getByRole('button', {name: 'opsAssets.maintenance.order.reload'})).toBeTruthy());
    });
});
