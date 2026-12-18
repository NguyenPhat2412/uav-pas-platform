// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

vi.mock('qrcode', () => ({
    default: {
        toDataURL: vi.fn(async () => 'data:image/png;base64,FAKEQR'),
    },
}));

vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: React.ReactNode}) => <div data-testid="admin-page">{children}</div>,
}));

vi.mock('@/hooks/useBillingAdmin', async () => {
    const actual = await vi.importActual<typeof import('@/hooks/useBillingAdmin')>('@/hooks/useBillingAdmin');
    return {
        ...actual,
        useAdminBillingRealtime: vi.fn(),
    };
});

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.values(params).join(',')}` : key,
        formatDate: (v: string) => v || '—',
        formatCurrency: (v: number) => `${v} VND`,
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, fullName: 'Admin', email: 'admin@uav.vn', role: 'ADMIN'},
        permissionsReady: true,
        can: () => true,
        hasRole: () => true,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {success: vi.fn(), error: vi.fn(), info: vi.fn()},
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(async () => true),
}));

import AdminTransactionsPage, {AdminTransactionsPanel} from '@/components/billing/reconciliation/AdminTransactionsPanel';
import {PaymentGatewaySettingsSection} from '@/components/billing/reconciliation/PaymentGatewaySettingsSection';
import AdminOutboxPage, {AdminOutboxPanel} from '@/components/billing/reconciliation/AdminOutboxPanel';
import {CustomerBillingProfileCard} from '@/components/billing/invoices/CustomerBillingProfileCard';
import {toast} from '@/providers/ToastContext';

function jsonResp(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {'Content-Type': 'application/json'},
    });
}

function renderWithQuery(ui: React.ReactElement) {
    const qc = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: 0}, mutations: {retry: false}},
    });
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const SAMPLE_TXS = [
    {
        id: 501,
        transactionCode: 'TX-MISMATCH-501',
        invoiceId: 12,
        invoiceCode: 'INV-012',
        invoiceStatus: 'PENDING',
        invoiceAmount: 500000,
        customerName: 'VietGrid Corp',
        username: 'vietgrid',
        customerEmail: 'pay@vietgrid.vn',
        gatewayName: 'VIETQR_SEPAY_AUTO',
        amount: 450000,
        status: 'MISMATCH',
        bankBin: '970436',
        bankAccountNumber: '0123456789',
        rawCallback: '{"transferAmount":450000}',
        resolution: null,
        resolutionNote: null,
        resolvedBy: null,
        resolvedAt: null,
        createdAt: '2026-06-15T09:00:00Z',
        completedAt: null,
    },
    {
        id: 502,
        transactionCode: 'TX-SUCCESS-502',
        invoiceId: 13,
        invoiceCode: 'INV-013',
        invoiceStatus: 'PAID',
        invoiceAmount: 800000,
        customerName: null,
        username: 'pilot01',
        customerEmail: null,
        gatewayName: 'UNKNOWN_GW',
        amount: 800000,
        status: 'SUCCESS',
        bankBin: null,
        bankAccountNumber: null,
        rawCallback: null,
        resolution: null,
        resolutionNote: null,
        resolvedBy: null,
        resolvedAt: null,
        createdAt: '2026-06-14T09:00:00Z',
        completedAt: '2026-06-14T09:05:00Z',
    },
];

const SAMPLE_OUTBOX = [
    {
        id: 'evt-failed-1',
        eventType: 'INVOICE_PAID',
        invoiceId: 12,
        userId: 5,
        status: 'FAILED',
        attempts: 3,
        notificationCreated: false,
        lastError: 'SMTP timeout',
        nextAttemptAt: '2026-06-15T10:00:00Z',
        createdAt: '2026-06-15T09:00:00Z',
        payload: '{"invoiceId":12,"amount":500000}',
        retryable: true,
    },
    {
        id: 'evt-done-2',
        eventType: 'PLAN_UPGRADED',
        invoiceId: 13,
        userId: 6,
        status: 'LOCAL_COMPLETED',
        attempts: 1,
        notificationCreated: true,
        lastError: null,
        nextAttemptAt: '2026-06-14T10:00:00Z',
        createdAt: '2026-06-14T09:00:00Z',
        payload: 'raw-non-json-payload',
        retryable: false,
    },
];

beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=test-xsrf';
    if (!HTMLDialogElement.prototype.showModal) {
        HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
            this.open = true;
        };
    }
    if (!HTMLDialogElement.prototype.close) {
        HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
            this.open = false;
        };
    }
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('AdminTransactionsPanel & AdminTransactionsPage', () => {
    it('filters transactions, opens detail drawer, submits refund and renders page wrapper', async () => {
        vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
            const url = String(input);
            const method = (init?.method ?? 'GET').toUpperCase();
            if (url.includes('/refund') && method === 'POST') {
                return jsonResp({
                    ...SAMPLE_TXS[0],
                    resolution: 'REFUNDED',
                    resolutionNote: 'Bank ref FT999',
                    resolvedBy: 'Admin',
                    resolvedAt: '2026-06-15T11:00:00Z',
                });
            }
            return jsonResp({
                content: SAMPLE_TXS,
                totalElements: 30,
                totalPages: 2,
                number: 0,
                size: 20,
            });
        });

        renderWithQuery(<AdminTransactionsPanel />);

        await waitFor(() => {
            expect(screen.getByText('TX-MISMATCH-501')).toBeTruthy();
        });

        // Exercise filter controls + Apply + Reset
        fireEvent.change(document.getElementById('tx-keyword')!, {target: {value: 'TX-MISMATCH'}});
        fireEvent.change(document.getElementById('tx-status')!, {target: {value: 'MISMATCH'}});
        fireEvent.change(document.getElementById('tx-gateway')!, {target: {value: 'VIETQR_SEPAY_AUTO'}});
        fireEvent.change(document.getElementById('tx-from')!, {target: {value: '2026-06-01'}});
        fireEvent.change(document.getElementById('tx-to')!, {target: {value: '2026-06-30'}});
        fireEvent.change(document.getElementById('tx-invoice-id')!, {target: {value: 'abc12'}});
        fireEvent.click(screen.getByRole('button', {name: /adminCommerce\.tx\.apply/}));
        fireEvent.click(screen.getByRole('button', {name: /adminCommerce\.tx\.reset/}));

        // Open MISMATCH row drawer -> amount mismatch alert + raw callback + Refund form
        fireEvent.click(screen.getByText('TX-MISMATCH-501'));
        await waitFor(() => {
            expect(screen.getByText('adminCommerce.tx.detail.amountMismatch')).toBeTruthy();
        });

        fireEvent.change(screen.getByPlaceholderText('adminCommerce.refund.referencePlaceholder'), {
            target: {value: 'FT999'},
        });
        fireEvent.click(screen.getByRole('button', {name: 'adminCommerce.refund.submit'}));

        await waitFor(() => {
            expect(toast.success).toHaveBeenCalledWith('adminCommerce.refund.done');
            expect(screen.getByText('adminCommerce.refund.refunded')).toBeTruthy();
        });

        // Open SUCCESS row via keyboard Enter
        fireEvent.keyDown(screen.getByText('TX-SUCCESS-502').closest('tr')!, {key: 'Enter'});
        await waitFor(() => {
            expect(screen.getByText('adminCommerce.tx.detail.noRaw')).toBeTruthy();
        });

        // Page wrapper
        cleanup();
        renderWithQuery(<AdminTransactionsPage />);
        expect(screen.getByTestId('admin-page')).toBeTruthy();
    });
});

describe('PaymentGatewaySettingsSection', () => {
    it('renders gateway form with QR preview, edits bank fields, copies webhook URLs and saves', async () => {
        const onSaved = vi.fn();
        const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('denied'));
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {writeText},
        });

        const gatewayConfig = {
            bankBin: '970436',
            bankName: 'Vietcombank',
            accountNumber: '0123456789',
            accountName: 'CONG TY UAV PAS',
            vatRate: 0.08,
            bankTransferConfigured: true,
            webhookAutoReconcileReady: true,
            sepayWebhookPath: '/api/v1/webhooks/sepay',
            ipnWebhookPath: '/api/v1/webhooks/ipn',
            sampleQrPayload: '000201010212...',
        };

        const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (_input, init) => {
            if ((init?.method ?? 'GET').toUpperCase() === 'PUT') {
                return jsonResp(gatewayConfig);
            }
            return jsonResp(gatewayConfig);
        });

        renderWithQuery(<PaymentGatewaySettingsSection onSaved={onSaved} />);

        await waitFor(() => {
            expect(screen.getByAltText('Mã VietQR mẫu')).toBeTruthy();
        });

        // Select preset & edit inputs
        fireEvent.change(document.getElementById('gateway-bank-preset')!, {target: {value: '970422'}});
        fireEvent.change(document.getElementById('gateway-bank-bin')!, {target: {value: '970436'}});
        fireEvent.change(document.getElementById('gateway-bank-name')!, {target: {value: 'VCB'}});
        fireEvent.change(document.getElementById('gateway-vat-rate')!, {target: {value: '10'}});
        fireEvent.change(document.getElementById('gateway-account-number')!, {target: {value: '9988776655'}});
        fireEvent.change(document.getElementById('gateway-account-name')!, {target: {value: 'uav pas'}});

        // Copy SePay (succeeds) & HMAC IPN (clipboard fails -> error toast)
        fireEvent.click(screen.getByRole('button', {name: 'Sao chép URL SePay Webhook'}));
        fireEvent.click(screen.getByRole('button', {name: 'Sao chép URL HMAC IPN'}));

        await waitFor(() => {
            expect(writeText).toHaveBeenCalledTimes(2);
            expect(toast.error).toHaveBeenCalled();
        });

        // Submit form
        fireEvent.click(screen.getByRole('button', {name: /Lưu cấu hình thanh toán/}));
        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PUT')).toBe(true);
            expect(onSaved).toHaveBeenCalled();
        });
    });
});

describe('AdminOutboxPanel & AdminOutboxPage', () => {
    it('renders outbox list, opens detail drawer, retries failed event and handles non-retryable events', async () => {
        const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
            const url = String(input);
            const method = (init?.method ?? 'GET').toUpperCase();
            if (url.includes('/retry') && method === 'POST') {
                return jsonResp({...SAMPLE_OUTBOX[0], status: 'PENDING', retryable: false});
            }
            return jsonResp({
                content: SAMPLE_OUTBOX,
                totalElements: 25,
                totalPages: 2,
                number: 0,
                size: 20,
            });
        });

        renderWithQuery(<AdminOutboxPanel />);

        await waitFor(() => {
            expect(screen.getByText('INVOICE_PAID')).toBeTruthy();
        });

        // Open failed event drawer -> pretty JSON + retry button
        fireEvent.click(screen.getByText('INVOICE_PAID'));
        await waitFor(() => {
            expect(screen.getByText('adminCommerce.outbox.retryHint')).toBeTruthy();
        });

        const retryButtons = screen.getAllByRole('button', {name: /adminCommerce\.outbox\.retry/});
        fireEvent.click(retryButtons[retryButtons.length - 1]);

        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([u, i]) => String(u).includes('/retry') && i?.method === 'POST')).toBe(true);
            expect(toast.success).toHaveBeenCalled();
        });

        // Open non-retryable event with raw non-JSON payload via keyboard Enter
        fireEvent.keyDown(screen.getByText('PLAN_UPGRADED').closest('tr')!, {key: 'Enter'});
        await waitFor(() => {
            expect(screen.getByText('raw-non-json-payload')).toBeTruthy();
            expect(screen.getByText('adminCommerce.outbox.notRetryable')).toBeTruthy();
        });

        cleanup();
        renderWithQuery(<AdminOutboxPage />);
        expect(screen.getByTestId('admin-page')).toBeTruthy();
    });
});

describe('CustomerBillingProfileCard', () => {
    it('renders empty and populated billing profile cards', async () => {
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(jsonResp({version: 0}));
        renderWithQuery(<CustomerBillingProfileCard userId={7} />);
        await waitFor(() => {
            expect(screen.getByText('adminCommerce.profile.empty')).toBeTruthy();
        });

        cleanup();
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(
            jsonResp({
                version: 2,
                organizationName: 'VietGrid JSC',
                taxCode: '0109998887',
                billingEmail: 'finance@vietgrid.vn',
                billingAddress: 'Hanoi, VN',
                emergencyContactName: 'Nguyen A',
                emergencyContactPhone: '0901234567',
                updatedAt: '2026-06-10T10:00:00Z',
            }),
        );
        renderWithQuery(<CustomerBillingProfileCard userId={8} />);
        await waitFor(() => {
            expect(screen.getByText('VietGrid JSC')).toBeTruthy();
            expect(screen.getByText('0109998887')).toBeTruthy();
        });
    });
});
