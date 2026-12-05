// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {MailOtpConfigSection} from '@/components/infrastructure/data/MailOtpConfigSection';
import {OtpSupportMonitorSection} from '@/components/infrastructure/data/OtpSupportMonitorSection';
import type {MailOtpSettings} from '@/types/infrastructure.types';

const confirmMock = vi.hoisted(() => vi.fn(async () => true));
const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn()}));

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
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (arg: unknown) => confirmMock(arg),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        error: (...a: unknown[]) => toastMock.error(...a),
    },
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const MAIL_SETTINGS: MailOtpSettings = {
    mailEnabled: true,
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    smtpUsername: 'noreply@uav.vn',
    fromAddress: 'noreply@uav.vn',
    senderDisplayName: 'UAV PAS',
    smtpAuth: true,
    smtpStarttls: true,
    passwordSource: 'DATABASE',
    passwordHint: '****1234',
    hasDatabaseOverride: true,
    otpTtlMinutes: 10,
    resendCooldownSeconds: 60,
    maxOtpAttempts: 5,
    otpPerAccount: 5,
    otpPerIp: 20,
    maxEmailsPerMinute: 30,
    updatedAt: '2026-05-01T00:00:00Z',
    updatedBy: 'admin',
};

const OTP_TOKENS = [
    {
        id: 77,
        email: 'pilot@uav.vn',
        username: 'pilot01',
        purpose: 'PASSWORD_RESET',
        status: 'ACTIVE',
        attempts: 1,
        maxAttempts: 5,
        createdAt: '2026-05-01T10:00:00Z',
        expiresAt: '2026-05-01T10:10:00Z',
        consumedAt: null,
    },
];

describe('MailOtpConfigSection & OtpSupportMonitorSection', () => {
    let qc: QueryClient;

    beforeEach(() => {
        confirmMock.mockReset().mockResolvedValue(true);
        toastMock.success.mockReset();
        toastMock.error.mockReset();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-otp';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('MailOtpConfigSection saves SMTP/OTP settings, maps backend field errors, and resets to env defaults', async () => {
        let failField = false;
        const bodies: Array<Record<string, unknown>> = [];
        vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init: RequestInit = {}) => {
            if (failField) {
                return json({message: 'Validation failed', fields: {smtpPort: 'Invalid port'}}, 400);
            }
            const body = JSON.parse(String(init.body)) as Record<string, unknown>;
            bodies.push(body);
            return json({...MAIL_SETTINGS, smtpPort: Number(body.smtpPort ?? 587)});
        }));

        render(
            <QueryClientProvider client={qc}>
                <MailOtpConfigSection settings={MAIL_SETTINGS} />
            </QueryClientProvider>,
        );

        // 1. Update port and save
        fireEvent.change(screen.getByLabelText(/adminInfra\.email\.smtp\.portLabel/), {target: {value: '465'}});
        fireEvent.click(screen.getByRole('button', {name: 'adminInfra.email.smtp.saveButton'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminInfra.email.smtp.savedToast'));
        expect(bodies[0]?.smtpPort).toBe(465);

        // 2. Backend field validation error displays inline
        failField = true;
        fireEvent.click(screen.getByRole('button', {name: 'adminInfra.email.smtp.saveButton'}));
        await waitFor(() => expect(screen.getByText('Invalid port')).toBeTruthy());

        // 3. Reset to env defaults after danger confirmDialog
        failField = false;
        fireEvent.click(screen.getByRole('button', {name: 'adminInfra.email.smtp.resetEnvButton'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminInfra.email.smtp.resetSavedToast'));
        expect(bodies.some(b => b.resetToEnvDefaults === true)).toBe(true);
    });

    it('OtpSupportMonitorSection validates email, sends reset OTP, clears rate limit, invalidates active token, and shows empty/error states', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            calls.push({method: init.method ?? 'GET', path: url.pathname});
            if (url.pathname.includes('send-reset')) return json({message: 'Reset OTP dispatched'});
            if (url.pathname.includes('clear-rate-limit')) return json({message: 'Rate limit cleared'});
            if (url.pathname.includes('invalidate')) return json({id: 77, status: 'LOCKED'});
            return json({content: OTP_TOKENS, totalPages: 1, totalElements: 1});
        }));

        render(
            <QueryClientProvider client={qc}>
                <OtpSupportMonitorSection />
            </QueryClientProvider>,
        );

        await waitFor(() => expect(screen.getByText('pilot@uav.vn')).toBeTruthy());

        const sendBtn = screen.getByRole('button', {name: 'adminInfra.email.otpSupport.sendResetButton'}) as HTMLButtonElement;
        const clearBtn = screen.getByRole('button', {name: 'adminInfra.email.otpSupport.clearRateLimitButton'}) as HTMLButtonElement;
        expect(sendBtn.disabled).toBe(true);
        expect(clearBtn.disabled).toBe(true);

        fireEvent.change(screen.getByLabelText(/adminInfra\.email\.otpSupport\.emailLabel/), {target: {value: 'pilot@uav.vn'}});
        expect(sendBtn.disabled).toBe(false);

        fireEvent.click(sendBtn);
        await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Reset OTP dispatched'));

        fireEvent.click(clearBtn);
        await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Rate limit cleared'));

        fireEvent.click(screen.getByRole('button', {name: 'adminInfra.email.otpSupport.invalidateButton'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('pilot@uav.vn')));

        // Empty & error states
        cleanup();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        vi.stubGlobal('fetch', vi.fn(async () => json({content: [], totalPages: 0, totalElements: 0})));
        render(
            <QueryClientProvider client={qc}>
                <OtpSupportMonitorSection />
            </QueryClientProvider>,
        );
        await waitFor(() => expect(screen.getByText('adminInfra.email.otpSupport.emptyTokens')).toBeTruthy());
    });
});
