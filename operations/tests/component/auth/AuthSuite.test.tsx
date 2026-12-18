// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import {toast} from '@/providers/ToastContext';
import {AuthModalPopup, openAuthModal} from '@/components/auth/modal/AuthModalPopup';
import {PortalAuthEntry} from '@/components/auth/modal/PortalAuthEntry';
import {OtpCodeInput} from '@/components/auth/social/OtpCodeInput';
import {GoogleSignInButton} from '@/components/auth/social/GoogleSignInButton';
import {AppleSignInButton} from '@/components/auth/social/AppleSignInButton';

const pushMock = vi.fn();
const replaceMock = vi.fn();
const loginMock = vi.fn();
const completeAuthMock = vi.fn();
const retryAuthMock = vi.fn();
let currentSearch = '';
let authState = {
    user: null as { id: number; role: string; email?: string; fullName?: string; username?: string } | null,
    isAuthenticated: false,
    isLoading: false,
    isUnreachable: false,
};

const authFlowMock = {
    loginWithGoogle: vi.fn(),
    loginWithApple: vi.fn(),
    registerWithOtp: vi.fn(),
    verifyEmail: vi.fn(),
    verify2fa: vi.fn(),
    resendOtp: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
};

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: pushMock, replace: replaceMock}),
    usePathname: () => '/login',
    useSearchParams: () => new URLSearchParams(currentSearch),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        isAuthenticated: authState.isAuthenticated,
        isLoading: authState.isLoading,
        isUnreachable: authState.isUnreachable,
        retryAuth: retryAuthMock,
        login: loginMock,
        completeAuth: completeAuthMock,
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k, locale: 'vi'}),
}));

vi.mock('@/providers/PortalProviders', () => ({
    PortalProviders: ({children}: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/hooks/useAuthFlow', () => ({
    useAuthFlow: () => authFlowMock,
}));

describe('AuthSuite', () => {
    beforeEach(() => {
        currentSearch = '';
        authState = {user: null, isAuthenticated: false, isLoading: false, isUnreachable: false};
        pushMock.mockReset();
        replaceMock.mockReset();
        loginMock.mockReset();
        completeAuthMock.mockReset();
        retryAuthMock.mockReset();
        Object.values(authFlowMock).forEach(fn => fn.mockReset());
        vi.spyOn(toast, 'info').mockReturnValue('t1');
        vi.spyOn(toast, 'success').mockReturnValue('t2');
        vi.spyOn(toast, 'error').mockReturnValue('t3');
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllEnvs();
        delete window.google;
        delete window.AppleID;
    });

    it('exercises OtpCodeInput typing, backspace, arrow navigation, and paste', () => {
        let code = '';
        const onChange = vi.fn((next: string) => {
            code = next;
        });
        const {rerender} = render(<OtpCodeInput value={code} onChange={onChange}/>);

        const inputs = screen.getAllByRole('textbox');
        fireEvent.change(inputs[0], {target: {value: '12'}});
        expect(onChange).toHaveBeenCalledWith('12');

        rerender(<OtpCodeInput value="12" onChange={onChange}/>);
        fireEvent.keyDown(inputs[1], {key: 'Backspace'});
        expect(onChange).toHaveBeenCalledWith('1');

        fireEvent.keyDown(inputs[1], {key: 'ArrowLeft'});
        fireEvent.keyDown(inputs[0], {key: 'ArrowRight'});

        rerender(<OtpCodeInput value="1" onChange={onChange}/>);
        fireEvent.keyDown(inputs[1], {key: 'Backspace'});

        fireEvent.paste(inputs[0], {
            clipboardData: {getData: () => '987654'},
        });
        expect(onChange).toHaveBeenLastCalledWith('987654');
    });

    it('exercises AuthModalPopup login -> 2FA -> resend -> multi-portal selection, register -> email verify, forgot -> reset password', async () => {
        currentSearch = 'auth=login&next=/operations/overview';
        render(<AuthModalPopup/>);
        expect(screen.getByRole('dialog')).toBeTruthy();

        // Staff nextPath opens password login automatically
        fireEvent.change(screen.getByPlaceholderText('ban@gmail.com hoặc username'), {target: {value: 'ops@uav.vn'}});
        fireEvent.change(screen.getByPlaceholderText('••••••••'), {target: {value: 'Secret123!'}});
        fireEvent.click(screen.getByLabelText('Hiện mật khẩu'));
        fireEvent.click(screen.getByLabelText('Ẩn mật khẩu'));

        // First login fails with field errors -> shows alert
        loginMock.mockRejectedValueOnce(new ApiError(400, 'BAD_REQUEST', 'Invalid', '/login', 'VALIDATION', {password: 'Wrong'}));
        fireEvent.click(screen.getAllByRole('button', {name: 'Đăng nhập'})[1]);
        expect(await screen.findByRole('alert')).toBeTruthy();

        // Second login returns 2FA challenge
        loginMock.mockResolvedValueOnce({
            mfaRequired: true,
            mfaMethod: 'EMAIL',
            challengeToken: 'tok-2fa',
            maskedEmail: 'o***@uav.vn',
            devOtpPreview: '654321',
            user: {email: 'ops@uav.vn'},
        });
        fireEvent.click(screen.getAllByRole('button', {name: 'Đăng nhập'})[1]);
        expect(await screen.findByText('Mã OTP bảo mật qua Email')).toBeTruthy();

        // Quick fill dev OTP and verify 2FA -> completes login
        fireEvent.click(screen.getByRole('button', {name: 'Điền nhanh'}));
        authFlowMock.verify2fa.mockResolvedValueOnce({
            accessToken: 'jwt',
            user: {id: 1, role: 'ROLE_OPERATOR', fullName: 'Ops', username: 'ops'},
        });
        fireEvent.click(screen.getByRole('button', {name: /Xác thực 2FA/i}));
        await waitFor(() => expect(completeAuthMock).toHaveBeenCalled());

        // Re-open via custom event without nextPath -> multi-portal role opens AuthPortalSelectStep
        act(() => {
            openAuthModal('login');
        });
        expect(await screen.findByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /Đăng nhập bằng email & mật khẩu/i}));
        loginMock.mockResolvedValueOnce({
            accessToken: 'jwt2',
            user: {id: 1, role: 'ROLE_ADMIN', fullName: 'Admin', username: 'admin'},
        });
        fireEvent.click(screen.getAllByRole('button', {name: 'Đăng nhập'})[1]);
        expect(await screen.findByText('Chọn cổng truy cập')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /Cổng Điều hành/i}));

        // Open Register flow -> submit -> verify-email PENDING_APPROVAL
        act(() => {
            openAuthModal('register');
        });
        fireEvent.click(await screen.findByRole('button', {name: 'Đăng ký bằng email'}));
        fireEvent.change(screen.getByPlaceholderText('khachhang_01'), {target: {value: 'pilot01'}});
        fireEvent.change(screen.getByPlaceholderText('0901234567'), {target: {value: '0901234567'}});
        fireEvent.change(screen.getByPlaceholderText('ban@example.com'), {target: {value: 'pilot@uav.vn'}});
        const pwInputs = screen.getAllByPlaceholderText('••••••••');
        fireEvent.change(pwInputs[0], {target: {value: 'StrongPass1!'}});
        fireEvent.change(pwInputs[1], {target: {value: 'StrongPass1!'}});

        authFlowMock.registerWithOtp.mockResolvedValueOnce({
            challengeToken: 'reg-tok',
            email: 'pilot@uav.vn',
            maskedEmail: 'p***@uav.vn',
            devOtpPreview: '112233',
            message: 'OTP sent',
        });
        fireEvent.click(screen.getAllByRole('button', {name: 'Đăng ký tài khoản'})[1]);
        expect(await screen.findByText('Nhập mã OTP 6 chữ số')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Điền nhanh'}));
        authFlowMock.verifyEmail.mockResolvedValueOnce({mfaMethod: 'PENDING_APPROVAL'});
        fireEvent.click(screen.getByRole('button', {name: /Xác nhận & Đăng nhập ngay/i}));
        await waitFor(() => expect(screen.getByText('Đăng nhập hệ thống')).toBeTruthy());

        // Forgot password -> Reset password flow
        act(() => {
            openAuthModal('forgot-password');
        });
        fireEvent.change(await screen.findByPlaceholderText('operator@example.com'), {target: {value: 'ops@uav.vn'}});
        authFlowMock.forgotPassword.mockResolvedValueOnce({
            challengeToken: 'rst-tok',
            email: 'ops@uav.vn',
            maskedEmail: 'o***@uav.vn',
            devOtpPreview: '223344',
            message: 'Sent',
        });
        fireEvent.click(screen.getByRole('button', {name: /Gửi mã OTP khôi phục/i}));
        expect(await screen.findByText(/Xác nhận OTP & Mật khẩu mới/i)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Điền nhanh'}));
        const resetPws = screen.getAllByPlaceholderText('••••••••');
        fireEvent.change(resetPws[0], {target: {value: 'NewPass123!'}});
        fireEvent.change(resetPws[1], {target: {value: 'NewPass123!'}});
        authFlowMock.resetPassword.mockResolvedValueOnce({message: 'Updated'});
        fireEvent.click(screen.getByRole('button', {name: /Cập nhật mật khẩu mới/i}));
        await waitFor(() => expect(screen.getByText('Đăng nhập hệ thống')).toBeTruthy());

        // Close modal via close button
        fireEvent.click(screen.getByLabelText('Đóng cửa sổ đăng nhập'));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('exercises GoogleSignInButton and AppleSignInButton in unconfigured and configured SDK modes', async () => {
        // 1. Unconfigured fallback clicks
        render(
            <div>
                <GoogleSignInButton onCredential={vi.fn()}/>
                <AppleSignInButton onCredential={vi.fn()}/>
            </div>,
        );
        fireEvent.click(screen.getByLabelText('auth.google.signin_with'));
        fireEvent.click(screen.getByLabelText('auth.apple.signin_with'));
        expect(toast.info).toHaveBeenCalledTimes(2);
        cleanup();

        // 2. Configured SDK modes via dynamic import with env vars
        vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', 'test-google-client');
        vi.stubEnv('NEXT_PUBLIC_APPLE_CLIENT_ID', 'test-apple-client');
        vi.resetModules();

        let googleCb: ((r: { credential?: string }) => void) | undefined;
        window.google = {
            accounts: {
                id: {
                    initialize: vi.fn(({callback}) => {
                        googleCb = callback;
                    }),
                    renderButton: vi.fn(),
                },
            },
        };
        const appleSignIn = vi.fn().mockResolvedValue({
            authorization: {id_token: 'apple-jwt', code: 'acode'},
            user: {email: 'a@icloud.com', name: {firstName: 'An', lastName: 'Le'}},
        });
        window.AppleID = {
            auth: {
                init: vi.fn(),
                signIn: appleSignIn,
            },
        };

        const {toast: freshToast} = await import('@/providers/ToastContext');
        const freshErrSpy = vi.spyOn(freshToast, 'error').mockReturnValue('e1');
        const {GoogleSignInButton: GBtn} = await import('@/components/auth/social/GoogleSignInButton');
        const {AppleSignInButton: ABtn} = await import('@/components/auth/social/AppleSignInButton');

        const onGoogle = vi.fn();
        const onApple = vi.fn();
        render(
            <div>
                <GBtn onCredential={onGoogle} text="signup_with"/>
                <ABtn onCredential={onApple} text="signin_with"/>
            </div>,
        );

        await waitFor(() => expect(window.google?.accounts.id.renderButton).toHaveBeenCalled());
        act(() => {
            googleCb?.({credential: 'google-jwt'});
        });
        expect(onGoogle).toHaveBeenCalledWith('google-jwt');

        fireEvent.click(screen.getByLabelText('auth.apple.signin_with'));
        await waitFor(() =>
            expect(onApple).toHaveBeenCalledWith(expect.objectContaining({credential: 'apple-jwt', fullName: 'An Le', email: 'a@icloud.com'})),
        );

        // Dismissed popup should not toast error; generic error should toast error
        appleSignIn.mockRejectedValueOnce({error: 'popup_closed_by_user'});
        fireEvent.click(screen.getByLabelText('auth.apple.signin_with'));
        await waitFor(() => expect(appleSignIn).toHaveBeenCalledTimes(2));

        appleSignIn.mockRejectedValueOnce(new Error('Apple down'));
        fireEvent.click(screen.getByLabelText('auth.apple.signin_with'));
        await waitFor(() => expect(freshErrSpy).toHaveBeenCalled());
    });

    it('exercises PortalAuthEntry for unauthenticated, unreachable, allowed, and wrong-role users', () => {
        const {rerender} = render(<PortalAuthEntry area="operations" home="/operations/overview"/>);
        fireEvent.click(screen.getByRole('button', {name: 'auth.loginBtn'}));

        authState.isUnreachable = true;
        rerender(<PortalAuthEntry area="admin" home="/admin/dashboard"/>);
        fireEvent.click(screen.getByRole('button', {name: 'errorPage.retry'}));
        expect(retryAuthMock).toHaveBeenCalled();

        authState.isUnreachable = false;
        authState.isAuthenticated = true;
        authState.user = {id: 1, role: 'ROLE_OPERATOR'};
        rerender(<PortalAuthEntry area="operations" home="/operations/overview"/>);
        expect(replaceMock).toHaveBeenCalledWith('/operations/overview');

        authState.user = {id: 2, role: 'ROLE_CUSTOMER'};
        rerender(<PortalAuthEntry area="operations" home="/operations/overview"/>);
        expect(replaceMock).toHaveBeenCalled();
    });
});
