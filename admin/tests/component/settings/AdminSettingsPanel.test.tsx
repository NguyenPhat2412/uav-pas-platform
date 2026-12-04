// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import AdminSettingsPage from '@/components/settings/AdminSettingsPanel';

vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/components/assistant/console/AssistantSettingsSection', () => ({
    AssistantSettingsSection: () => <div data-testid="assistant-settings" />,
}));
vi.mock('@/components/billing/reconciliation/PaymentGatewaySettingsSection', () => ({
    PaymentGatewaySettingsSection: () => <div data-testid="gateway-settings" />,
}));
vi.mock('@/components/weather/WeatherProviderSettingsSection', () => ({
    WeatherProviderSettingsSection: () => <div data-testid="weather-settings" />,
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

const SETTINGS = [
    {
        configKey: 'safety.max_altitude_m',
        configValue: '120',
        category: 'SAFETY',
        valueType: 'INTEGER',
        emptyAllowed: false,
        minValue: 10,
        maxValue: 500,
        allowedValues: [],
        description: 'Max flight altitude',
    },
    {
        configKey: 'safety.auto_rth',
        configValue: 'true',
        category: 'SAFETY',
        valueType: 'BOOLEAN',
        emptyAllowed: false,
        minValue: null,
        maxValue: null,
        allowedValues: [],
        description: 'Auto return to home',
    },
    {
        configKey: 'operations.dispatch_mode',
        configValue: 'AUTO',
        category: 'OPERATIONS',
        valueType: 'ENUM',
        emptyAllowed: false,
        minValue: null,
        maxValue: null,
        allowedValues: ['AUTO', 'MANUAL'],
        description: 'Dispatch mode',
    },
];

describe('AdminSettingsPanel & SettingHistoryDrawer', () => {
    let qc: QueryClient;

    const renderPanel = () =>
        render(
            <QueryClientProvider client={qc}>
                <AdminSettingsPage />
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
        document.cookie = 'XSRF-TOKEN=csrf-settings';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('validates empty required setting, saves modified settings, handles partial save failure, and opens history drawer', async () => {
        let failUpdate = false;
        const putCalls: Array<{path: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            if (init.method === 'PUT') {
                if (failUpdate) return json({message: 'Out of range'}, 400);
                putCalls.push({path: url.pathname, body: JSON.parse(String(init.body)) as Record<string, unknown>});
                return json({ok: true});
            }
            if (url.pathname.includes('/history')) {
                return json([{id: 1, oldValue: '100', newValue: '120', changedBy: 'admin', changedAt: '2026-04-01T00:00:00Z'}]);
            }
            return json(SETTINGS);
        }));

        renderPanel();
        await waitFor(() => expect(screen.getByDisplayValue('120')).toBeTruthy());

        // 1. Empty required setting blocks save and shows fixErrors alert
        const altInput = screen.getByDisplayValue('120');
        fireEvent.change(altInput, {target: {value: ''}});
        fireEvent.click(screen.getByRole('button', {name: 'admin.settings.saveAll'}));
        expect(screen.getByRole('alert').textContent).toContain('adminPlatform.settings.fixErrors:count=1');

        // 2. Partial/server error shows alert
        failUpdate = true;
        fireEvent.change(altInput, {target: {value: '250'}});
        fireEvent.click(screen.getByRole('button', {name: 'admin.settings.saveAll'}));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('admin.settings.partialSave'));

        // 3. Toggle boolean + change enum + save all succeeds
        failUpdate = false;
        fireEvent.click(screen.getByRole('switch'));
        fireEvent.change(screen.getByDisplayValue('AUTO'), {target: {value: 'MANUAL'}});
        fireEvent.click(screen.getByRole('button', {name: 'admin.settings.saveAll'}));

        await waitFor(() => expect(screen.getByRole('status').textContent).toBe('admin.settings.saved'));
        expect(putCalls).toHaveLength(3);

        // 4. Open setting history drawer
        const historyBtns = screen.getAllByRole('button', {name: 'adminPlatform.settings.history'});
        fireEvent.click(historyBtns[0]!);
        await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy());
    });

    it('renders query error state when platform settings API fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Settings unavailable'}, 500)));
        renderPanel();
        await waitFor(() => expect(screen.getByText(/Settings unavailable/)).toBeTruthy());
    });
});
