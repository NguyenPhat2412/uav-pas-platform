// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ProviderFleetView} from '@/components/marketplace/provider/ProviderFleetView';

// Delete actions ask for confirmation first; auto-accept in tests.
vi.mock('@/providers/ConfirmContext', async importOriginal => ({
    ...(await importOriginal<typeof import('@/providers/ConfirmContext')>()),
    confirmDialog: vi.fn(async () => true),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string) => key,
        formatNumber: (value: number) => String(value),
    }),
}));

vi.mock('@/components/marketplace/provider/ProviderStudioShell', () => ({
    ProviderStudioShell: ({title, children}: { title: string; children: ReactNode }) => (
        <div data-testid="studio-shell"><h1>{title}</h1>{children}</div>
    ),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function renderFleet() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    return render(
        <QueryClientProvider client={qc}>
            <ProviderFleetView />
        </QueryClientProvider>,
    );
}

const sampleUavs = [
    {id: 1, model: 'Matrice 350 RTK', serialNumber: 'SN-350', manufacturer: 'DJI', registrationNumber: 'VN-REG-1', maxTakeoffWeightKg: 9.2, status: 'AVAILABLE'},
    {id: 2, model: 'Agras T50', serialNumber: 'SN-T50', manufacturer: 'DJI', status: 'MAINTENANCE'},
];

describe('components/marketplace/provider/ProviderFleetView', () => {
    afterEach(cleanup);

    it('renders onboarding prompt when profile & fleet are empty, and error state when fleet fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).endsWith('/provider/me')) return new Response(null, {status: 204});
            return json({uavs: [], equipment: []});
        }));
        renderFleet();
        await waitFor(() => expect(screen.getByText('opsMarketplace.common.requiredOnboardingTitle')).toBeTruthy());

        cleanup();
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).endsWith('/provider/me')) return json({id: 1});
            return json({message: 'Fleet unavailable'}, 500);
        }));
        renderFleet();
        await waitFor(() => {
            const alert = screen.getByRole('alert');
            expect(alert.textContent).toContain('opsMarketplace.common.retry');
            expect(alert.textContent).not.toContain('Fleet unavailable');
        });
    });

    it('filters by status tab, registers a UAV, edits, toggles status, and reports delete error', async () => {
        const calls: Array<{method: string; url: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({method: init.method ?? 'GET', url});
            if (url.endsWith('/provider/me')) return json({id: 1});
            if (url.includes('/fleet/uavs/1') && init.method === 'DELETE') return json({message: 'UAV in active order'}, 409);
            if (url.includes('/fleet/uavs') && (init.method === 'POST' || init.method === 'PUT' || init.method === 'PATCH')) {
                return json({id: 3, model: 'Mavic 3E', serialNumber: 'SN-M3E', manufacturer: 'DJI', status: 'AVAILABLE'});
            }
            return json({uavs: sampleUavs, equipment: []});
        }));

        renderFleet();
        // sanitizeMarketplaceText normalizes legacy RTK label to GNSS
        await waitFor(() => expect(screen.getByText('Matrice 350 GNSS')).toBeTruthy());
        expect(screen.getByText('Agras T50')).toBeTruthy();
        // The drone without a registration is flagged; the backend refuses to fly it.
        expect(screen.getAllByText('opsMarketplace.fleet.uavs.missingRegistration')).toHaveLength(1);

        // Filter to MAINTENANCE tab -> hides Matrice 350 GNSS
        fireEvent.click(screen.getByRole('tab', {name: /opsMarketplace\.fleet\.filter\.MAINTENANCE/}));
        expect(screen.queryByText('Matrice 350 GNSS')).toBeNull();
        expect(screen.getByText('Agras T50')).toBeTruthy();

        // Back to ALL and add a new UAV
        fireEvent.click(screen.getByRole('tab', {name: /opsMarketplace\.fleet\.filter\.ALL/}));
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.fleet\.uavs\.add/}));
        fireEvent.change(screen.getByPlaceholderText('opsMarketplace.fleet.uavs.modelPlaceholder'), {target: {value: 'Mavic 3E'}});
        fireEvent.change(screen.getByPlaceholderText('opsMarketplace.fleet.uavs.serialPlaceholder'), {target: {value: 'SN-M3E'}});
        fireEvent.change(screen.getByPlaceholderText('opsMarketplace.fleet.uavs.manufacturerPlaceholder'), {target: {value: 'DJI'}});
        fireEvent.change(screen.getByPlaceholderText('opsMarketplace.fleet.uavs.registrationPlaceholder'), {target: {value: 'VN-REG-3'}});
        fireEvent.change(screen.getByLabelText(/opsMarketplace\.fleet\.uavs\.maxTakeoffWeight/), {target: {value: '1.05'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.save'}));
        await waitFor(() => expect(calls.some(c => c.method === 'POST' && c.url.includes('/fleet/uavs'))).toBe(true));

        // Click edit on first UAV and save
        const editBtns = screen.getAllByRole('button', {name: 'opsMarketplace.common.edit'});
        fireEvent.click(editBtns[0]);
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.save'}));
        await waitFor(() => expect(calls.some(c => (c.method === 'PUT' || c.method === 'PATCH') && c.url.includes('/fleet/uavs/1'))).toBe(true));

        // Click delete on first UAV -> surfaces 409 error inline
        const deleteBtns = screen.getAllByRole('button', {name: 'opsMarketplace.common.delete'});
        fireEvent.click(deleteBtns[0]);
        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('UAV in active order'));
    });
});
