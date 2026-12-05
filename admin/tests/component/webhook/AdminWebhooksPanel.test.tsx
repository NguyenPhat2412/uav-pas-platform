// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import WebhooksPage from '@/components/webhook/AdminWebhooksPanel';

const confirmMock = vi.hoisted(() => vi.fn(async () => true));
const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn()}));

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
        formatNumber: (v: number) => String(v),
    }),
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (msg: string) => confirmMock(msg),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        error: (...a: unknown[]) => toastMock.error(...a),
    },
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const SUBSCRIPTIONS = [
    {
        id: 10,
        name: 'ERP Sync',
        targetUrl: 'https://erp.example.com/uav-hook',
        eventsSubscribed: 'MISSION_COMPLETED,INVOICE_PAID',
        isActive: true,
        secretKey: 'whsec_***',
        createdAt: '2026-04-01T00:00:00Z',
    },
];

const DELIVERIES = [
    {
        id: 500,
        subscriptionName: 'ERP Sync',
        eventType: 'MISSION_COMPLETED',
        eventId: 'evt-500',
        deliveryStatus: 'FAILED',
        responseStatusCode: 502,
        retryCount: 3,
        attemptedAt: '2026-05-01T10:00:00Z',
    },
];

describe('AdminWebhooksPanel, WebhookSubscriptions & WebhookSecretDialog', () => {
    let qc: QueryClient;

    const renderPanel = () =>
        render(
            <QueryClientProvider client={qc}>
                <WebhooksPage />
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
        confirmMock.mockReset().mockResolvedValue(true);
        toastMock.success.mockReset();
        toastMock.error.mockReset();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-wh-ui';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('dispatches test event, retries FAILED delivery, rotates secret (shows one-time dialog), and toggles subscription', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            const method = init.method ?? 'GET';
            calls.push({method, path: url.pathname});

            if (url.pathname.endsWith('/status')) return json({status: 'QUEUED'});
            if (url.pathname.endsWith('/logs')) return json({content: DELIVERIES});
            if (url.pathname.endsWith('/test-dispatch')) return json({status: 'QUEUED', message: 'Test queued'});
            if (url.pathname.includes('/retry')) return json({id: 500, deliveryStatus: 'QUEUED'});
            if (url.pathname.includes('/rotate-secret')) {
                return json({subscriptionId: 10, secretKey: 'whsec_one_time_rotated_999', maskedSecret: 'whsec_***999', rotatedAt: '2026-05-01T00:00:00Z'});
            }
            if (method === 'PATCH' || method === 'PUT') return json({...SUBSCRIPTIONS[0], active: false});
            return json(SUBSCRIPTIONS);
        }));

        renderPanel();
        await waitFor(() => expect(screen.getAllByText('ERP Sync').length).toBeGreaterThan(0));

        // 1. Test dispatch
        fireEvent.click(screen.getByRole('button', {name: 'admin.webhooks.testEvent'}));
        await waitFor(() => expect(screen.getByText(/Test queued/)).toBeTruthy());

        // 2. Retry FAILED delivery
        fireEvent.click(screen.getByRole('button', {name: 'adminCommerce.webhooks.retry'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminCommerce.webhooks.retried'));

        // 3. Toggle subscription active
        const toggleSwitch = screen.getByRole('switch');
        fireEvent.click(toggleSwitch);
        await waitFor(() => expect(calls.some(c => c.method === 'PATCH' || c.method === 'PUT')).toBe(true));

        // 4. Rotate secret -> opens one-time secret dialog
        const rotateBtn = screen.getByRole('button', {name: /adminCommerce\.webhooks\.rotate/i});
        fireEvent.click(rotateBtn);
        await waitFor(() => expect(calls.some(c => c.path.includes('rotate'))).toBe(true));
        expect(await screen.findByDisplayValue('whsec_one_time_rotated_999')).toBeTruthy();
    });

    it('shows loadError alert when overview API fails and disables test button when UNCONFIGURED', async () => {
        let fail = true;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            if (fail) return json({message: 'Webhook service error'}, 500);
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/status')) return json({status: 'UNCONFIGURED'});
            if (path.endsWith('/logs')) return json({content: []});
            return json([]);
        }));

        renderPanel();
        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('admin.webhooks.loadError'));

        cleanup();
        fail = false;
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        renderPanel();
        await waitFor(() => expect(screen.getByText('admin.webhooks.noDeliveries')).toBeTruthy());
        const testBtn = screen.getByRole('button', {name: 'admin.webhooks.testEvent'}) as HTMLButtonElement;
        expect(testBtn.disabled).toBe(true);
    });
});
