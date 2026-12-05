// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import AdminDeviceKeysPage from '@/components/devicekey/AdminDeviceKeysPanel';

vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: ReactNode}) => <>{children}</>,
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
    }),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const KEYS = [
    {
        id: 1,
        name: 'Telemetry Edge #1',
        keyPrefix: 'uavk_live1',
        uavId: 3,
        uavSerialNumber: 'DJI-M350-03',
        status: 'ACTIVE',
        createdBy: 'admin',
        createdAt: '2026-04-01T00:00:00Z',
        lastUsedAt: null,
        expiresAt: null,
    },
    {
        id: 2,
        name: 'Retired Sensor',
        keyPrefix: 'uavk_old2',
        uavId: null,
        uavSerialNumber: null,
        status: 'REVOKED',
        createdBy: 'admin',
        createdAt: '2026-01-01T00:00:00Z',
        lastUsedAt: null,
        expiresAt: null,
    },
];

describe('AdminDeviceKeysPanel', () => {
    let qc: QueryClient;

    const renderPanel = () =>
        render(
            <QueryClientProvider client={qc}>
                <AdminDeviceKeysPage />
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
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {writeText: vi.fn(async () => undefined)},
        });
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-dk-ui';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('hides revoked keys by default, creates a new key showing one-time secret + copy, and revokes an active key', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            const method = init.method ?? 'GET';
            calls.push({method, path: url.pathname});

            if (url.pathname.includes('/uavs')) return json({content: [{id: 3, serialNumber: 'DJI-M350-03', model: 'Matrice 350'}]});
            if (method === 'POST' && url.pathname.endsWith('/revoke')) return json({...KEYS[0], status: 'REVOKED'});
            if (method === 'POST') return json({id: 3, name: 'Field Relay', secret: 'uavk_secret_shown_once_xyz'});
            return json(KEYS);
        }));

        renderPanel();
        await waitFor(() => expect(screen.getByText('Telemetry Edge #1')).toBeTruthy());
        expect(screen.queryByText('Retired Sensor')).toBeNull();

        // Toggle show revoked
        fireEvent.click(screen.getByRole('checkbox'));
        expect(screen.getByText('Retired Sensor')).toBeTruthy();

        // Create key -> shows one-time secret dialog -> copy
        fireEvent.click(screen.getByRole('button', {name: 'adminPlatform.deviceKeys.create'}));
        const createDlg = await screen.findByRole('dialog');
        fireEvent.change(within(createDlg).getByPlaceholderText('adminPlatform.deviceKeys.form.namePlaceholder'), {
            target: {value: 'Field Relay'},
        });
        fireEvent.click(within(createDlg).getByRole('button', {name: 'adminPlatform.deviceKeys.create'}));

        const secretInput = await screen.findByDisplayValue('uavk_secret_shown_once_xyz');
        expect(secretInput).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'adminPlatform.deviceKeys.copy'}));
        await waitFor(() => expect(screen.getByRole('button', {name: 'adminPlatform.deviceKeys.copied'})).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: 'adminPlatform.deviceKeys.done'}));

        // Revoke active key via confirmation modal
        fireEvent.click(screen.getByRole('button', {name: 'adminPlatform.deviceKeys.revoke'}));
        const revokeDlg = await screen.findByRole('dialog');
        fireEvent.click(within(revokeDlg).getByRole('button', {name: 'adminPlatform.deviceKeys.revoke'}));
        await waitFor(() => expect(calls.some(c => c.path.endsWith('/revoke'))).toBe(true));
    });

    it('renders empty state and surfaces API load error', async () => {
        let fail = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('/uavs')) return json({content: []});
            if (fail) return json({message: 'Device keys DB offline'}, 500);
            return json([]);
        }));

        renderPanel();
        await waitFor(() => expect(screen.getByText('adminPlatform.deviceKeys.empty')).toBeTruthy());

        cleanup();
        fail = true;
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        renderPanel();
        await waitFor(() => expect(screen.getByText(/Device keys DB offline/)).toBeTruthy());
    });
});
