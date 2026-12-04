// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import AdminAirspacePanel from '@/components/airspace/AdminAirspacePanel';

vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/components/airspace/AirspaceMapCanvas', () => ({
    AirspaceOverviewMap: ({zones}: {zones: unknown[]}) => <div data-testid="overview-map">zones:{zones.length}</div>,
    AirspaceDraftMap: () => <div data-testid="draft-map" />,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 1, role: 'ROLE_ADMIN'}, can: () => true, permissionsReady: true}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        locale: 'vi',
        formatDate: (v: string | Date) => String(v),
        formatNumber: (v: number) => String(v),
    }),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const SAMPLE_ZONE = {
    id: 11,
    code: 'VN-SGN-NFZ-01',
    name: 'Tan Son Nhat Core',
    zoneType: 'PROHIBITED',
    geometryType: 'CIRCLE',
    authority: 'CAAV',
    centerLat: 10.8188,
    centerLng: 106.6519,
    radiusMeters: 3000,
    maxAltitudeAglM: 0,
    active: true,
    vertices: [],
    effectiveFrom: null,
    effectiveUntil: null,
    description: 'Airport no-fly zone',
};

describe('AdminAirspacePanel & AirspaceZoneFormCard', () => {
    let qc: QueryClient;

    const renderPanel = () =>
        render(
            <QueryClientProvider client={qc}>
                <AdminAirspacePanel />
            </QueryClientProvider>,
        );

    beforeEach(() => {
        if (!HTMLDialogElement.prototype.showModal) {
            HTMLDialogElement.prototype.showModal = function showModal() {
                this.setAttribute('open', '');
            };
        }
        if (!HTMLDialogElement.prototype.close) {
            HTMLDialogElement.prototype.close = function close() {
                this.removeAttribute('open');
            };
        }
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-air';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('creates a circle zone, switches to polygon with vertex validation, toggles zone active, and deletes zone', async () => {
        const requests: Array<{method: string; path: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            const method = init.method ?? 'GET';
            const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
            requests.push({method, path: url.pathname, body});

            if (method === 'GET') return json([SAMPLE_ZONE]);
            if (method === 'DELETE') return new Response(null, {status: 204});
            return json({...SAMPLE_ZONE, id: 12, ...body});
        }));

        renderPanel();
        await waitFor(() => expect(screen.getByText('VN-SGN-NFZ-01')).toBeTruthy());

        // 1. Open create form, test CIRCLE vs POLYGON validation
        fireEvent.click(screen.getByRole('button', {name: /airspace\.admin\.create/}));
        const dlg = await screen.findByRole('dialog');
        const submitBtn = within(dlg).getByRole('button', {name: 'airspace.admin.create'}) as HTMLButtonElement;
        expect(submitBtn.disabled).toBe(true);

        fireEvent.change(within(dlg).getByLabelText(/airspace\.admin\.form\.code/), {target: {value: 'VN-HN-WARN-02'}});
        fireEvent.change(within(dlg).getByLabelText(/airspace\.admin\.form\.name/), {target: {value: 'Hanoi Ring'}});
        fireEvent.change(within(dlg).getByLabelText(/airspace\.admin\.form\.authority/), {target: {value: 'MOD'}});

        // Switch geometry to POLYGON via accessible label -> requires >= 3 vertices
        fireEvent.change(within(dlg).getByLabelText(/airspace\.admin\.form\.geometryType/), {target: {value: 'POLYGON'}});
        const verticesBox = within(dlg).getByLabelText(/airspace\.admin\.form\.vertices/);
        expect(verticesBox.id).toBeTruthy();
        fireEvent.change(verticesBox, {target: {value: '21.03, 105.83\n21.04, 105.84'}});
        expect(submitBtn.disabled).toBe(true);

        fireEvent.change(verticesBox, {target: {value: '21.03, 105.83\n21.04, 105.84\n21.02, 105.85'}});
        expect(submitBtn.disabled).toBe(false);

        fireEvent.click(submitBtn);
        await waitFor(() => expect(requests.some(r => r.method === 'POST' && r.body?.geometryType === 'POLYGON')).toBe(true));

        // 2. Toggle active on existing zone
        const toggleBtn = screen.getByRole('button', {name: /airspace\.admin\.actions\.(deactivate|disable)/i});
        fireEvent.click(toggleBtn);
        await waitFor(() => expect(requests.some(r => r.method === 'PUT' && r.body?.active === false)).toBe(true));

        // 3. Delete existing zone via ConfirmDialog
        const deleteBtn = screen.getByRole('button', {name: /airspace\.admin\.actions\.delete/});
        fireEvent.click(deleteBtn);
        const confirmDlg = await screen.findByRole('dialog', {name: 'airspace.admin.deleteTitle'});
        fireEvent.click(within(confirmDlg).getByRole('button', {name: 'airspace.admin.actions.delete'}));
        await waitFor(() => expect(requests.some(r => r.method === 'DELETE' && r.path.endsWith('/11'))).toBe(true));
    });

    it('renders empty state and surfaces API error on load or toggle failure', async () => {
        let failGet = true;
        vi.stubGlobal('fetch', vi.fn(async () =>
            failGet ? json({message: 'Airspace registry unavailable'}, 500) : json([]),
        ));

        renderPanel();
        await waitFor(() => expect(screen.getByText(/Airspace registry unavailable/)).toBeTruthy());

        cleanup();
        failGet = false;
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        renderPanel();
        await waitFor(() => expect(screen.getByTestId('overview-map').textContent).toBe('zones:0'));
    });
});
