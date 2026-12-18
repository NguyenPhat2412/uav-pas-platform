// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminProfilePanel} from '@/components/profile/AdminProfilePanel';
import {AccountDeletionCard} from '@/components/profile/AccountDeletionCard';
import {SecuritySessionsPanel} from '@/components/security/SecuritySessionsPanel';
import {SecurityPolicyPanel} from '@/components/security/SecurityPolicyPanel';
import {SecuritySecretsPanel} from '@/components/security/SecuritySecretsPanel';

const authState = vi.hoisted(() => ({
    user: {id: 1, username: 'admin1', email: 'admin@uav.vn', fullName: 'Admin One', role: 'ROLE_ADMIN', avatarUrl: '/api/v1/users/1/avatar'} as {
        id: number; username: string; email: string; fullName: string; role: string; avatarUrl?: string | null;
    },
    refreshUser: vi.fn(async () => {}),
    logout: vi.fn(async () => {}),
}));
const routerReplace = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn()}));
const confirmDialogMock = vi.hoisted(() => vi.fn(async () => true));
const confirmWithOptionMock = vi.hoisted(() => vi.fn(async () => ({confirmed: true, checked: true})));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: routerReplace, push: vi.fn()}),
}));
vi.mock('qrcode', () => ({
    default: {toDataURL: vi.fn(async () => 'data:image/png;base64,abc')},
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        refreshUser: authState.refreshUser,
        logout: authState.logout,
        isAuthenticated: true,
        can: () => true,
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatDate: (v: string) => v,
        formatNumber: (v: number) => String(v),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        error: (...a: unknown[]) => toastMock.error(...a),
        info: (...a: unknown[]) => toastMock.info(...a),
        warning: (...a: unknown[]) => toastMock.warning(...a),
    },
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (...a: unknown[]) => confirmDialogMock(...a),
    confirmWithOption: (...a: unknown[]) => confirmWithOptionMock(...a),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('Profile & Security Components Suite', () => {
    let qc: QueryClient;
    const renderQ = (ui: ReactNode) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-prof';
        authState.refreshUser.mockReset();
        authState.logout.mockReset();
        routerReplace.mockReset();
        toastMock.success.mockReset();
        toastMock.error.mockReset();
        toastMock.info.mockReset();
        confirmDialogMock.mockReset().mockResolvedValue(true);
        confirmWithOptionMock.mockReset().mockResolvedValue({confirmed: true, checked: true});
        Object.assign(navigator, {clipboard: {writeText: vi.fn(async () => {})}});
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('AdminProfilePanel edits profile, uploads/removes avatar, changes password, and sets up/disables 2FA', async () => {
        let twoFactorEnabled = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            const method = init.method ?? 'GET';
            if (path.endsWith('/profile') && method === 'GET') {
                return json({fullName: 'Admin One', phoneNumber: '0901234567', revision: 'a'.repeat(64)});
            }
            if (path.endsWith('/profile') && (method === 'PATCH' || method === 'PUT')) {
                return json({fullName: 'Admin Updated', phoneNumber: '0909999999', revision: 'b'.repeat(64)});
            }
            if (path.includes('upload-url') && method === 'POST') {
                return json({url: 'http://localhost:8080/signed-put', mediaId: 'med-1'});
            }
            if (path.includes('/signed-put') && method === 'PUT') return new Response(null, {status: 200});
            if (path.includes('/avatar') && method === 'PUT') return json({avatarUrl: '/api/v1/users/1/avatar?v=2'});
            if (path.includes('/avatar') && method === 'DELETE') return json({ok: true});
            if (path.includes('/password')) return json({ok: true});
            if (path.includes('/2fa/status')) return json({enabled: twoFactorEnabled, method: 'TOTP', maskedEmail: 'a***@uav.vn'});
            if (path.includes('/2fa/setup')) {
                return json({
                    method: 'TOTP',
                    challengeToken: 'tok-123',
                    otpauthUri: 'otpauth://totp/UAV:admin?secret=JBSWY3DPEHPK3PXP',
                    secret: 'JBSWY3DPEHPK3PXP',
                    devOtpPreview: '123456',
                    message: 'Scan QR',
                });
            }
            if (path.includes('/2fa/enable')) {
                twoFactorEnabled = true;
                return json({enabled: true, method: 'TOTP'});
            }
            if (path.includes('/2fa/disable')) {
                twoFactorEnabled = false;
                return json({enabled: false});
            }
            if (path.includes('/account-deletion')) {
                return json({
                    enabled: true,
                    eligible: true,
                    mode: 'ANONYMIZE',
                    requirePassword: true,
                    hasPassword: true,
                    requireReason: false,
                    confirmationPhrase: 'DELETE',
                    noticeMessage: 'Permanent action',
                    activeMissionCount: 0,
                    unpaidInvoiceCount: 0,
                });
            }
            return json({});
        }));

        renderQ(<AdminProfilePanel />);
        await waitFor(() => expect((screen.getByLabelText(/admin\.profile\.fullName/) as HTMLInputElement).value).toBe('Admin One'));

        // 1. Update profile
        fireEvent.change(screen.getByLabelText(/admin\.profile\.fullName/), {target: {value: 'Admin Updated'}});
        fireEvent.change(screen.getByLabelText(/admin\.profile\.phone/), {target: {value: '0909999999'}});
        fireEvent.click(screen.getByRole('button', {name: 'admin.profile.save'}));
        await waitFor(() => expect(screen.getByText('admin.profile.saved')).toBeTruthy());

        // 2. Avatar upload wrong type -> valid png -> remove
        const fileInput = document.getElementById('officer-avatar-file') as HTMLInputElement;
        fireEvent.change(fileInput, {target: {files: [new File(['bad'], 'x.txt', {type: 'text/plain'})]}});
        expect(screen.getByText('avatar.wrongType')).toBeTruthy();

        fireEvent.change(fileInput, {target: {files: [new File(['png'], 'pic.png', {type: 'image/png'})]}});
        await waitFor(() => expect(screen.getByText('avatar.saved')).toBeTruthy());

        fireEvent.click(screen.getByRole('button', {name: 'avatar.remove'}));
        await waitFor(() => expect(screen.getByText('avatar.removed')).toBeTruthy());

        // 3. Password change (ModalDialog popup)
        fireEvent.click(screen.getByRole('button', {name: 'admin.profile.password.submit'}));
        fireEvent.change(screen.getByLabelText(/admin\.profile\.password\.current/), {target: {value: 'OldPass1!'}});
        fireEvent.change(screen.getByLabelText(/admin\.profile\.password\.new/), {target: {value: 'NewPass123!'}});
        fireEvent.change(screen.getByLabelText(/admin\.profile\.password\.confirm/), {target: {value: 'NewPass123!'}});
        fireEvent.submit(document.getElementById('password-current')!.closest('form')!);
        await waitFor(() => expect(screen.getByText('admin.profile.password.done')).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: 'admin.profile.password.signInAgain'}));
        expect(authState.logout).toHaveBeenCalled();

        // 4. 2FA setup wizard -> copy secret -> autofill devOtp -> enable -> disable
        fireEvent.click(screen.getByRole('button', {name: /Bật 2FA/i}));
        await waitFor(() => expect(screen.getByText('JBSWY3DPEHPK3PXP')).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: 'Sao chép'}));
        fireEvent.click(screen.getByRole('button', {name: 'Điền nhanh'}));
        fireEvent.click(screen.getByRole('button', {name: 'Xác nhận bật 2FA'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalled());

        await waitFor(() => expect(screen.getByRole('button', {name: 'Tắt 2FA'})).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: 'Tắt 2FA'}));
        fireEvent.change(screen.getByPlaceholderText('Mật khẩu tài khoản'), {target: {value: 'MySecret123'}});
        fireEvent.click(screen.getByRole('button', {name: 'Xác nhận tắt'}));
        await waitFor(() => expect(toastMock.info).toHaveBeenCalled());
    });

    it('AccountDeletionCard renders disabled, ineligible, and eligible deletion dialog flows', async () => {
        let mode: 'disabled' | 'ineligible' | 'eligible' = 'disabled';
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            if (init.method === 'DELETE' || init.method === 'POST') return json({message: 'Account removed'});
            if (path.includes('deletion')) {
                if (mode === 'disabled') {
                    return json({enabled: false, eligible: false, mode: 'ANONYMIZE', confirmationPhrase: 'DELETE', activeMissionCount: 0, unpaidInvoiceCount: 0});
                }
                if (mode === 'ineligible') {
                    return json({
                        enabled: true, eligible: false, mode: 'HARD_DELETE', confirmationPhrase: 'DELETE',
                        ineligibleReason: 'Active orders', activeMissionCount: 2, unpaidInvoiceCount: 1,
                    });
                }
                return json({
                    enabled: true, eligible: true, mode: 'HARD_DELETE', requirePassword: true, hasPassword: true,
                    requireReason: true, confirmationPhrase: 'DELETE', noticeMessage: 'Careful!', activeMissionCount: 0, unpaidInvoiceCount: 0,
                });
            }
            return json({});
        }));

        renderQ(<AccountDeletionCard />);
        await waitFor(() => expect(screen.getByText('accountDeletion.disabledNotice')).toBeTruthy());

        cleanup();
        mode = 'ineligible';
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        renderQ(<AccountDeletionCard />);
        await waitFor(() => expect(screen.getByText('Active orders')).toBeTruthy());

        cleanup();
        mode = 'eligible';
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        renderQ(<AccountDeletionCard />);
        await waitFor(() => expect(screen.getByRole('button', {name: 'accountDeletion.openAction'})).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: 'accountDeletion.openAction'}));
        expect(screen.getByRole('dialog')).toBeTruthy();

        fireEvent.change(screen.getByPlaceholderText('DELETE'), {target: {value: 'DELETE'}});
        fireEvent.change(screen.getByPlaceholderText('accountDeletion.passwordPlaceholder'), {target: {value: 'Pass123!'}});
        fireEvent.change(screen.getByPlaceholderText('accountDeletion.reasonPlaceholder'), {target: {value: 'Leaving'}});
        fireEvent.click(screen.getByRole('button', {name: 'accountDeletion.confirmDelete'}));
        await waitFor(() => expect(routerReplace).toHaveBeenCalledWith('/'));
    });

    it('SecuritySessionsPanel, SecurityPolicyPanel, and SecuritySecretsPanel render data and trigger actions', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            if (init.method === 'POST') {
                return json({action: 'REVOKE_USER', affectedUsers: 1, refreshTokensRevoked: 2, includesCurrentUser: true});
            }
            if (path.includes('/security/sessions')) {
                return json({
                    content: [
                        {
                            userId: 1, username: 'admin1', fullName: 'Admin One', email: 'a@uav.vn', role: 'ROLE_ADMIN',
                            sessionState: 'ACTIVE', sessionCreatedAt: '2026-01-01', sessionExpiresAt: '2026-01-02',
                            twoFactorEnabled: true, twoFactorMethod: 'TOTP', sessionsRevokedAt: null, sessionsRevokedBy: null,
                        },
                        {
                            userId: 2, username: 'pilot2', fullName: 'Pilot Two', email: 'p@uav.vn', role: 'ROLE_PILOT',
                            sessionState: 'REVOKED', sessionCreatedAt: null, sessionExpiresAt: null,
                            twoFactorEnabled: false, twoFactorMethod: null, sessionsRevokedAt: '2026-01-01', sessionsRevokedBy: 'admin1',
                        },
                    ],
                    page: 0, totalPages: 2, totalElements: 20,
                });
            }
            if (path.includes('/security/policy')) {
                return json({
                    warnings: [
                        {severity: 'CRITICAL', code: 'DEV_PREVIEW', subject: 'app.auth.otp-dev-preview'},
                        {severity: 'WARNING', code: 'WEAK_COOKIE', subject: 'app.cookie.secure'},
                        {severity: 'INFO', code: 'NOTE', subject: 'runtime'},
                    ],
                    accessTokenExpirationMs: 3600000,
                    refreshTokenExpirationMs: 86400000 * 7,
                    otpTtlMinutes: 5,
                    totpIssuer: 'UAV-PAS',
                    otpDevPreview: true,
                    cookieSecure: false,
                    cookieSameSite: 'Lax',
                    cookieDomain: null,
                    mailEnabled: true,
                    corsAllowedOrigins: ['https://admin.uav.vn'],
                    activeProfiles: ['prod'],
                    productionLike: true,
                });
            }
            if (path.includes('/security/secrets')) {
                return json({
                    warnings: [],
                    secrets: [
                        {
                            property: 'app.jwt.secret', envVar: 'JWT_SECRET', status: 'OK', required: true,
                            configured: true, meetsMinimumLength: true, minimumLength: 32, usesKnownDefault: false,
                            managedIn: 'ENV', rotationKey: 'jwt', note: 'jwt_note',
                        },
                        {
                            property: 'app.mail.pass', envVar: 'MAIL_PASS', status: 'MISSING', required: false,
                            configured: false, meetsMinimumLength: false, minimumLength: 16, usesKnownDefault: true,
                            managedIn: 'VAULT', rotationKey: 'mail',
                        },
                    ],
                    aiProviderKey: {configured: true, updatedAt: '2026-01-01', updatedBy: 'admin1'},
                });
            }
            return json({});
        }));

        renderQ(
            <div>
                <SecuritySessionsPanel />
                <SecurityPolicyPanel />
                <SecuritySecretsPanel />
            </div>,
        );

        await waitFor(() => expect(screen.getByText('Admin One')).toBeTruthy());
        expect(screen.getByText('https://admin.uav.vn')).toBeTruthy();
        expect(screen.getByText('JWT_SECRET')).toBeTruthy();

        // Filter & actions on SecuritySessionsPanel
        fireEvent.change(screen.getByPlaceholderText('adminSecurity.sessions.filters.searchPlaceholder'), {target: {value: 'pilot'}});
        fireEvent.click(screen.getByRole('button', {name: 'adminSecurity.sessions.filters.searchButton'}));
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', {name: 'adminSecurity.sessions.revokeAll.action'}));
        fireEvent.click(screen.getAllByRole('button', {name: 'adminSecurity.sessions.actions.revoke'})[0]);
        fireEvent.click(screen.getByRole('button', {name: 'adminSecurity.sessions.actions.reset2fa'}));

        await waitFor(() => expect(confirmDialogMock).toHaveBeenCalled());
        await waitFor(() => expect(confirmWithOptionMock).toHaveBeenCalled());
    });
});
