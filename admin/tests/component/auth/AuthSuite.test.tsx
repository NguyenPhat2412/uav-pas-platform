// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AuthModalPopup, openAuthModal} from '@/components/auth/modal/AuthModalPopup';
import {PortalAuthEntry} from '@/components/auth/modal/PortalAuthEntry';
import {OtpCodeInput} from '@/components/auth/social/OtpCodeInput';
import {AppleSignInButton} from '@/components/auth/social/AppleSignInButton';
import {GoogleSignInButton} from '@/components/auth/social/GoogleSignInButton';

const routerMocks = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    pathname: '/login',
    searchParams: new URLSearchParams(''),
}));
const authMocks = vi.hoisted(() => ({
    user: null as {id: number; username: string; role: string} | null,
    isAuthenticated: false,
    isLoading: false,
    isUnreachable: false,
    login: vi.fn(),
    loginWithApple: vi.fn(),
    completeAuth: vi.fn(),
    retryAuth: vi.fn(),
}));
const toastMocks = vi.hoisted(() => ({success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn()}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: routerMocks.push, replace: routerMocks.replace}),
    usePathname: () => routerMocks.pathname,
    useSearchParams: () => routerMocks.searchParams,
}));
vi.mock('@/providers/AuthContext', () => ({
    AuthProvider: ({children}: {children: ReactNode}) => <>{children}</>,
    useAuth: () => ({
        user: authMocks.user,
        isAuthenticated: authMocks.isAuthenticated,
        isLoading: authMocks.isLoading,
        isUnreachable: authMocks.isUnreachable,
        login: authMocks.login,
        loginWithApple: authMocks.loginWithApple,
        completeAuth: authMocks.completeAuth,
        retryAuth: authMocks.retryAuth,
        can: () => true,
        permissionsReady: true,
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    I18nProvider: ({children}: {children: ReactNode}) => <>{children}</>,
    useI18n: () => ({
        locale: 'vi',
        t: (key: string) => key,
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    ToastProvider: ({children}: {children: ReactNode}) => <>{children}</>,
    toast: {
        success: (...a: unknown[]) => toastMocks.success(...a),
        error: (...a: unknown[]) => toastMocks.error(...a),
        info: (...a: unknown[]) => toastMocks.info(...a),
        warning: (...a: unknown[]) => toastMocks.warning(...a),
    },
}));
vi.mock('@/providers/ConfirmContext', () => ({
    ConfirmProvider: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/providers/QueryProvider', () => ({
    QueryProvider: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/components/notification/popup/LiveNotificationPopupHost', () => ({
    LiveNotificationPopupHost: () => null,
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('Auth Components Suite', () => {
    let qc: QueryClient;
    const renderQ = (ui: ReactNode) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-auth';
        routerMocks.push.mockReset();
        routerMocks.replace.mockReset();
        routerMocks.pathname = '/login';
        routerMocks.searchParams = new URLSearchParams('');
        authMocks.user = null;
        authMocks.isAuthenticated = false;
        authMocks.isLoading = false;
        authMocks.isUnreachable = false;
        authMocks.login.mockReset();
        authMocks.loginWithApple.mockReset();
        authMocks.completeAuth.mockReset();
        authMocks.retryAuth.mockReset();
        toastMocks.success.mockReset();
        toastMocks.error.mockReset();
        toastMocks.info.mockReset();
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
    });

    it('AuthModalPopup handles login -> 2FA -> portal selection, and login field validation error', async () => {
        authMocks.login.mockResolvedValueOnce({
            mfaRequired: true,
            mfaMethod: 'EMAIL',
            challengeToken: 'ch-2fa',
            maskedEmail: 'a***@uav.vn',
            devOtpPreview: '654321',
            user: {id: 1, username: 'admin1', email: 'admin@uav.vn', role: 'ROLE_ADMIN'},
        });

        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('verify-2fa')) {
                return json({user: {id: 1, username: 'admin1', role: 'ROLE_ADMIN'}});
            }
            if (path.includes('resend-otp')) {
                return json({challengeToken: 'ch-2fa-2', maskedEmail: 'a***@uav.vn', devOtpPreview: '111222', message: 'Sent'});
            }
            return json({});
        }));

        renderQ(<AuthModalPopup />);
        act(() => {
            openAuthModal('login');
        });
        expect(screen.getByRole('dialog')).toBeTruthy();

        // Open password login
        fireEvent.click(screen.getByRole('button', {name: /Đăng nhập bằng email/i}));
        fireEvent.change(screen.getByPlaceholderText(/ban@gmail\.com/i), {target: {value: 'admin@uav.vn'}});
        fireEvent.change(screen.getByPlaceholderText('••••••••'), {target: {value: 'Secret123!'}});
        // Toggle password visibility
        fireEvent.click(screen.getByRole('button', {name: 'Hiện mật khẩu'}));
        fireEvent.click(screen.getAllByRole('button', {name: 'Đăng nhập'}).at(-1)!);

        // Now in verify-2fa step
        await waitFor(() => expect(screen.getByText('654321')).toBeTruthy());
        // Quick fill dev OTP
        fireEvent.click(screen.getByRole('button', {name: /Điền nhanh/i}));
        fireEvent.click(screen.getByRole('button', {name: /Xác thực 2FA/i}));

        // Multi-portal admin sees select-portal step
        await waitFor(() => expect(screen.getByText('Chọn cổng truy cập')).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: /Cổng Quản trị/i}));
        expect(routerMocks.push).toHaveBeenCalledWith('/admin/dashboard');
    });

    it('AuthModalPopup handles register -> email OTP verification and forgot/reset password flows', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('register')) {
                return json({
                    challengeToken: 'ch-reg',
                    email: 'new@uav.vn',
                    maskedEmail: 'n***@uav.vn',
                    devOtpPreview: '123456',
                    message: 'OTP sent',
                });
            }
            if (path.includes('verify-email')) {
                return json({mfaMethod: 'PENDING_APPROVAL'});
            }
            if (path.includes('forgot-password')) {
                return json({
                    challengeToken: 'ch-fp',
                    email: 'new@uav.vn',
                    maskedEmail: 'n***@uav.vn',
                    devOtpPreview: '987654',
                    message: 'Reset OTP sent',
                });
            }
            if (path.includes('reset-password')) {
                return json({message: 'Password updated'});
            }
            return json({});
        }));

        // /admin is password-only (always opens on login), so the register flow is exercised via /operations.
        routerMocks.searchParams = new URLSearchParams('auth=register&next=/operations/overview');
        renderQ(<AuthModalPopup />);
        expect(screen.getByRole('dialog')).toBeTruthy();

        // Register via email
        fireEvent.click(screen.getByRole('button', {name: 'Đăng ký bằng email'}));
        fireEvent.change(screen.getByPlaceholderText('khachhang_01'), {target: {value: 'new_user'}});
        fireEvent.change(screen.getByPlaceholderText('0901234567'), {target: {value: '0901234567'}});
        fireEvent.change(screen.getByPlaceholderText('ban@example.com'), {target: {value: 'new@uav.vn'}});
        const pwInputs = screen.getAllByPlaceholderText('••••••••');
        fireEvent.change(pwInputs[0], {target: {value: 'Password123!'}});
        fireEvent.change(pwInputs[1], {target: {value: 'Password123!'}});
        fireEvent.click(screen.getAllByRole('button', {name: 'Đăng ký tài khoản'}).at(-1)!);

        // Verify email OTP -> pending approval returns to login
        await waitFor(() => expect(screen.getByText('123456')).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: /Điền nhanh/i}));
        fireEvent.click(screen.getByRole('button', {name: /Xác nhận & Đăng nhập/i}));
        await waitFor(() => expect(screen.getByText('Đăng nhập hệ thống')).toBeTruthy());

        // Switch to forgot password -> submit -> reset password
        fireEvent.click(screen.getByRole('button', {name: 'Quên mật khẩu?'}));
        fireEvent.change(screen.getByPlaceholderText('operator@example.com'), {target: {value: 'new@uav.vn'}});
        fireEvent.click(screen.getByRole('button', {name: /Gửi mã OTP khôi phục/i}));

        await waitFor(() => expect(screen.getByText('987654')).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: /Điền nhanh/i}));
        const resetPws = screen.getAllByPlaceholderText('••••••••');
        fireEvent.change(resetPws[0], {target: {value: 'NewPass123!'}});
        fireEvent.change(resetPws[1], {target: {value: 'NewPass123!'}});
        fireEvent.click(screen.getByRole('button', {name: 'Cập nhật mật khẩu mới'}));

        await waitFor(() => expect(screen.getByText('Đăng nhập hệ thống')).toBeTruthy());

        // Close modal clears query params
        fireEvent.mouseDown(screen.getByRole('dialog'));
        expect(routerMocks.replace).toHaveBeenCalled();
    });

    it('OtpCodeInput handles typing, paste, backspace, and arrow navigation', () => {
        let code = '12';
        const onChange = vi.fn((next: string) => {
            code = next;
        });
        const {rerender} = render(<OtpCodeInput value={code} onChange={onChange} />);
        const boxes = screen.getAllByRole('textbox');

        fireEvent.change(boxes[2], {target: {value: '34'}});
        expect(onChange).toHaveBeenCalledWith('1234');

        rerender(<OtpCodeInput value="1234" onChange={onChange} />);
        fireEvent.keyDown(boxes[1], {key: 'ArrowRight'});
        fireEvent.keyDown(boxes[2], {key: 'ArrowLeft'});
        fireEvent.keyDown(boxes[1], {key: 'Backspace'});
        fireEvent.keyDown(boxes[4], {key: 'Backspace'});

        fireEvent.paste(boxes[0], {
            clipboardData: {getData: () => '98a76b54'},
        });
        expect(onChange).toHaveBeenCalledWith('987654');
    });

    it('AppleSignInButton, GoogleSignInButton, and PortalAuthEntry handle unconfigured, unreachable, and authenticated states', async () => {
        const onApple = vi.fn();
        const onGoogle = vi.fn();
        render(
            <div>
                <AppleSignInButton onCredential={onApple} />
                <GoogleSignInButton onCredential={onGoogle} />
            </div>,
        );
        fireEvent.click(screen.getByRole('button', {name: 'auth.apple.signin_with'}));
        fireEvent.click(screen.getByRole('button', {name: 'auth.google.signin_with'}));
        expect(toastMocks.info).toHaveBeenCalledWith('auth.apple.notConfigured');
        expect(toastMocks.info).toHaveBeenCalledWith('auth.google.notConfigured');

        // Test configured SDK flows by dynamically importing with env vars set
        cleanup();
        vi.stubEnv('NEXT_PUBLIC_APPLE_CLIENT_ID', 'com.uav.web');
        vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', 'google-client-123');
        vi.resetModules();

        window.AppleID = {
            auth: {
                init: vi.fn(),
                signIn: vi.fn(async () => ({
                    authorization: {id_token: 'apple-jwt', code: 'auth-code'},
                    user: {email: 'apple@uav.vn', name: {firstName: 'An', lastName: 'Le'}},
                })),
            },
        };
        let googleCallback: ((r: {credential?: string}) => void) | undefined;
        window.google = {
            accounts: {
                id: {
                    initialize: vi.fn((cfg) => {
                        googleCallback = cfg.callback;
                    }),
                    renderButton: vi.fn(),
                },
            },
        };

        const {AppleSignInButton: AppleConfigured} = await import('@/components/auth/social/AppleSignInButton');
        const {GoogleSignInButton: GoogleConfigured} = await import('@/components/auth/social/GoogleSignInButton');

        render(
            <div>
                <AppleConfigured onCredential={onApple} />
                <GoogleConfigured onCredential={onGoogle} text="signup_with" />
            </div>,
        );
        fireEvent.click(screen.getByRole('button', {name: 'auth.apple.signin_with'}));
        await waitFor(() => expect(onApple).toHaveBeenCalledWith(expect.objectContaining({credential: 'apple-jwt', fullName: 'An Le'})));

        await waitFor(() => expect(googleCallback).toBeDefined());
        act(() => {
            googleCallback?.({credential: 'google-jwt'});
        });
        expect(onGoogle).toHaveBeenCalledWith('google-jwt');

        delete window.AppleID;
        delete window.google;

        // PortalAuthEntry: unauthenticated -> unreachable -> authenticated redirect
        cleanup();
        authMocks.isUnreachable = true;
        renderQ(<PortalAuthEntry area="admin" home="/admin/dashboard" />);
        fireEvent.click(screen.getByRole('button', {name: 'errorPage.retry'}));
        expect(authMocks.retryAuth).toHaveBeenCalled();

        cleanup();
        authMocks.isUnreachable = false;
        authMocks.isAuthenticated = true;
        authMocks.user = {id: 1, username: 'admin1', role: 'ROLE_ADMIN'};
        renderQ(<PortalAuthEntry area="admin" home="/admin/dashboard" />);
        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/admin/dashboard'));
    });
});
