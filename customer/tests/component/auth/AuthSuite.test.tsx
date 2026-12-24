// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, renderHook, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

const mocks = vi.hoisted(() => ({
    replace: vi.fn(),
    push: vi.fn(),
    pathname: '/services',
    searchParams: new URLSearchParams(),
    toastInfo: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    login: vi.fn(),
    loginWithApple: vi.fn(),
    authFlow: {
        forgotPassword: vi.fn(),
        resetPassword: vi.fn(),
        verifyEmail: vi.fn(),
        verify2fa: vi.fn(),
        resendOtp: vi.fn(),
        registerWithOtp: vi.fn(),
        loginWithGoogle: vi.fn(),
    },
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: mocks.replace, push: mocks.push}),
    usePathname: () => mocks.pathname,
    useSearchParams: () => mocks.searchParams,
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string) => k,
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {info: mocks.toastInfo, success: mocks.toastSuccess, error: mocks.toastError},
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        login: mocks.login,
        loginWithApple: mocks.loginWithApple,
    }),
}));
vi.mock('@/hooks/useAuthFlow', () => ({
    useAuthFlow: () => mocks.authFlow,
}));

import {OtpCodeInput} from '@/components/auth/social/OtpCodeInput';
import {AuthPasswordRecoveryStep} from '@/components/auth/steps/AuthPasswordRecoveryStep';
import {AuthVerificationStep} from '@/components/auth/steps/AuthVerificationStep';
import {AuthRegisterStep} from '@/components/auth/steps/AuthRegisterStep';
import {AuthLoginStep} from '@/components/auth/steps/AuthLoginStep';
import {AuthPortalSelectStep} from '@/components/auth/steps/AuthPortalSelectStep';
import {AuthModalTopBar, INITIAL_CHALLENGE, INITIAL_REGISTER_DRAFT} from '@/components/auth/modal/AuthModalChrome';
import {useAuthModalSync} from '@/components/auth/modal/useAuthModalSync';

const runAction = async (_fallback: string, action: () => Promise<void>) => {
    await action();
};

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    delete window.AppleID;
    delete window.google;
});

describe('AppleSignInButton & GoogleSignInButton', () => {
    it('shows notConfigured toast when env is missing, and executes SDK flows when configured', async () => {
        vi.resetModules();
        vi.stubEnv('NEXT_PUBLIC_APPLE_CLIENT_ID', '');
        vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', '');
        const {AppleSignInButton: AppleUnconf} = await import('@/components/auth/social/AppleSignInButton');
        const {GoogleSignInButton: GoogleUnconf} = await import('@/components/auth/social/GoogleSignInButton');

        const {unmount} = render(
            <div>
                <AppleUnconf onCredential={vi.fn()} />
                <GoogleUnconf onCredential={vi.fn()} text="signup_with" />
            </div>
        );
        fireEvent.click(screen.getAllByRole('button')[0]);
        expect(mocks.toastInfo).toHaveBeenCalledWith('auth.apple.notConfigured');
        fireEvent.click(screen.getAllByRole('button')[1]);
        expect(mocks.toastInfo).toHaveBeenCalledWith('auth.google.notConfigured');
        unmount();

        // Now configured with mocked window.AppleID & window.google
        vi.resetModules();
        vi.stubEnv('NEXT_PUBLIC_APPLE_CLIENT_ID', 'com.uav.web');
        vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', 'google-client-1');

        const appleSignIn = vi.fn()
            .mockResolvedValueOnce({
                authorization: {id_token: 'apple-jwt'},
                user: {email: 'a@icloud.com', name: {firstName: 'An', lastName: 'Le'}},
            })
            .mockResolvedValueOnce({authorization: {}})
            .mockRejectedValueOnce({error: 'popup_closed_by_user'})
            .mockRejectedValueOnce(new Error('network_fail'));

        window.AppleID = {
            auth: {init: vi.fn(), signIn: appleSignIn},
        };

        let googleCallback: ((r: {credential?: string}) => void) | undefined;
        window.google = {
            accounts: {
                id: {
                    initialize: vi.fn(cfg => {
                        googleCallback = cfg.callback;
                    }),
                    renderButton: vi.fn(),
                },
            },
        };

        const {AppleSignInButton: AppleConf} = await import('@/components/auth/social/AppleSignInButton');
        const {GoogleSignInButton: GoogleConf} = await import('@/components/auth/social/GoogleSignInButton');
        const onApple = vi.fn();
        const onGoogle = vi.fn();

        render(
            <div>
                <AppleConf onCredential={onApple} text="signup_with" />
                <GoogleConf onCredential={onGoogle} />
            </div>
        );

        await waitFor(() => expect(window.google?.accounts.id.initialize).toHaveBeenCalled());
        googleCallback?.({credential: 'google-jwt'});
        expect(onGoogle).toHaveBeenCalledWith('google-jwt');

        const appleBtn = screen.getByRole('button');
        // 1. Success
        fireEvent.click(appleBtn);
        await waitFor(() => expect(onApple).toHaveBeenCalledWith(expect.objectContaining({credential: 'apple-jwt'})));
        // 2. Missing id_token returns quietly
        fireEvent.click(appleBtn);
        await waitFor(() => expect(appleSignIn).toHaveBeenCalledTimes(2));
        expect(onApple).toHaveBeenCalledTimes(1);
        // 3. Dismissed popup (no error toast)
        mocks.toastError.mockClear();
        fireEvent.click(appleBtn);
        await waitFor(() => expect(appleSignIn).toHaveBeenCalledTimes(3));
        expect(mocks.toastError).not.toHaveBeenCalled();
        // 4. Generic error
        fireEvent.click(appleBtn);
        await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('auth.loginFailed'));
    });
});

describe('OtpCodeInput', () => {
    it('supports digit entry, clearing, Backspace, arrow keys, and paste', () => {
        const onChange = vi.fn();
        const {rerender} = render(<OtpCodeInput value="12" onChange={onChange} />);
        const inputs = screen.getAllByRole('textbox');

        fireEvent.change(inputs[2], {target: {value: '34'}});
        expect(onChange).toHaveBeenCalledWith('1234');

        fireEvent.change(inputs[1], {target: {value: ''}});
        expect(onChange).toHaveBeenCalledWith('1');

        fireEvent.keyDown(inputs[1], {key: 'Backspace'});
        fireEvent.keyDown(inputs[2], {key: 'Backspace'});
        fireEvent.keyDown(inputs[2], {key: 'ArrowLeft'});
        fireEvent.keyDown(inputs[1], {key: 'ArrowRight'});

        rerender(<OtpCodeInput value="" onChange={onChange} />);
        fireEvent.paste(inputs[0], {clipboardData: {getData: () => '98-76-54'}});
        expect(onChange).toHaveBeenCalledWith('987654');
    });
});

describe('Auth steps & modal chrome', () => {
    it('handles AuthPasswordRecoveryStep in forgot-password and reset-password modes', async () => {
        mocks.authFlow.forgotPassword.mockResolvedValue({
            challengeToken: 'tok-reset',
            email: 'u@uav.vn',
            maskedEmail: 'u***@uav.vn',
            devOtpPreview: '654321',
            message: 'Sent',
        });
        mocks.authFlow.resetPassword.mockResolvedValue({message: 'Password updated'});

        const onResetIssued = vi.fn();
        const onComplete = vi.fn();
        const onOtpChange = vi.fn();
        const onBack = vi.fn();

        const {rerender} = render(
            <AuthPasswordRecoveryStep
                mode="forgot-password"
                forgotEmail="u@uav.vn"
                challenge={INITIAL_CHALLENGE}
                otpCode=""
                submitting={false}
                invalid={() => undefined}
                onForgotEmailChange={vi.fn()}
                onOtpCodeChange={onOtpChange}
                onBack={onBack}
                runAuthAction={runAction}
                onResetChallengeIssued={onResetIssued}
                onPasswordResetComplete={onComplete}
            />
        );

        fireEvent.submit(document.getElementById('auth-forgot-email')!.closest('form')!);
        await waitFor(() => expect(onResetIssued).toHaveBeenCalledWith(expect.objectContaining({token: 'tok-reset'})));

        rerender(
            <AuthPasswordRecoveryStep
                mode="reset-password"
                forgotEmail="u@uav.vn"
                challenge={{token: 'tok-reset', email: 'u@uav.vn', maskedEmail: 'u***@uav.vn', mfaMethod: 'EMAIL', devOtpPreview: '654321'}}
                otpCode="654321"
                submitting={false}
                invalid={() => undefined}
                onForgotEmailChange={vi.fn()}
                onOtpCodeChange={onOtpChange}
                onBack={onBack}
                runAuthAction={runAction}
                onResetChallengeIssued={onResetIssued}
                onPasswordResetComplete={onComplete}
            />
        );
        fireEvent.click(screen.getByRole('button', {name: /Điền nhanh/}));
        expect(onOtpChange).toHaveBeenCalledWith('654321');
        fireEvent.change(document.getElementById('auth-reset-new')!, {target: {value: 'NewPass123!'}});
        fireEvent.change(document.getElementById('auth-reset-confirm')!, {target: {value: 'NewPass123!'}});
        fireEvent.submit(document.getElementById('auth-reset-new')!.closest('form')!);
        await waitFor(() => expect(onComplete).toHaveBeenCalledWith('u@uav.vn'));
    });

    it('handles AuthVerificationStep in verify-email (normal & pending approval) and verify-2fa modes + resend', async () => {
        mocks.authFlow.verifyEmail
            .mockResolvedValueOnce({mfaMethod: 'PENDING_APPROVAL'})
            .mockResolvedValueOnce({accessToken: 'jwt', user: {id: 1}});
        mocks.authFlow.verify2fa.mockResolvedValue({accessToken: 'jwt2', user: {id: 1}});
        mocks.authFlow.resendOtp.mockResolvedValue({
            challengeToken: 'tok-2',
            maskedEmail: 'u***@uav.vn',
            devOtpPreview: '111222',
            message: 'Resent',
        });

        const onVerified = vi.fn();
        const onPending = vi.fn();
        const onRefreshed = vi.fn();

        const {rerender} = render(
            <AuthVerificationStep
                mode="verify-email"
                challenge={{token: 'tok-1', email: 'u@uav.vn', maskedEmail: 'u***@uav.vn', mfaMethod: 'EMAIL', devOtpPreview: '123456'}}
                otpCode="123456"
                resendCooldown={0}
                submitting={false}
                onOtpCodeChange={vi.fn()}
                onBack={vi.fn()}
                runAuthAction={runAction}
                onVerified={onVerified}
                onPendingApproval={onPending}
                onChallengeRefreshed={onRefreshed}
            />
        );

        const form = screen.getByRole('group').closest('form')!;
        fireEvent.submit(form);
        await waitFor(() => expect(onPending).toHaveBeenCalledTimes(1));

        fireEvent.submit(form);
        await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(1));

        fireEvent.click(screen.getByRole('button', {name: /Gửi lại mã/i}));
        await waitFor(() => expect(onRefreshed).toHaveBeenCalledTimes(1));

        rerender(
            <AuthVerificationStep
                mode="verify-2fa"
                challenge={{token: 'tok-2', email: 'u@uav.vn', maskedEmail: 'u***@uav.vn', mfaMethod: 'TOTP', devOtpPreview: null}}
                otpCode="222333"
                resendCooldown={15}
                submitting={false}
                onOtpCodeChange={vi.fn()}
                onBack={vi.fn()}
                runAuthAction={runAction}
                onVerified={onVerified}
                onPendingApproval={onPending}
                onChallengeRefreshed={onRefreshed}
            />
        );
        fireEvent.submit(screen.getByRole('group').closest('form')!);
        await waitFor(() => expect(mocks.authFlow.verify2fa).toHaveBeenCalledTimes(1));
    });

    it('renders AuthRegisterStep, AuthLoginStep, AuthPortalSelectStep, and AuthModalTopBar', async () => {
        mocks.authFlow.registerWithOtp.mockResolvedValue({
            challengeToken: 'reg-tok',
            email: 'new@uav.vn',
            maskedEmail: 'n***@uav.vn',
            devOtpPreview: '000111',
            message: 'OTP sent',
        });
        mocks.login.mockResolvedValue({accessToken: 'jwt', user: {id: 2}});

        const onRegChallenge = vi.fn();
        const onSignIn = vi.fn();
        const onSelectPortal = vi.fn();
        const onSwitch = vi.fn();
        const onClose = vi.fn();

        render(
            <div>
                <AuthModalTopBar view="login" onSwitchMode={onSwitch} onClose={onClose} />
                <AuthRegisterStep
                    draft={{...INITIAL_REGISTER_DRAFT, username: 'pilot2', email: 'new@uav.vn', phoneNumber: '0909123456', password: 'Password123!', confirmPassword: 'Password123!'}}
                    emailSignupOpen
                    submitting={false}
                    invalid={() => undefined}
                    onDraftChange={vi.fn()}
                    onOpenEmailSignup={vi.fn()}
                    runAuthAction={runAction}
                    onSignInResult={onSignIn}
                    onRegisteredChallenge={onRegChallenge}
                />
                <AuthLoginStep
                    usernameOrEmail="pilot2"
                    password="Password123!"
                    passwordLoginOpen
                    staffGate
                    submitting={false}
                    invalid={() => undefined}
                    onUsernameOrEmailChange={vi.fn()}
                    onPasswordChange={vi.fn()}
                    onOpenPasswordLogin={vi.fn()}
                    onForgotPassword={vi.fn()}
                    runAuthAction={runAction}
                    onSignInResult={onSignIn}
                />
                <AuthPortalSelectStep portals={['admin', 'operations', 'customer']} onSelectPortal={onSelectPortal} />
            </div>
        );

        fireEvent.click(screen.getAllByRole('button', {name: 'Đăng ký tài khoản'})[0]);
        expect(onSwitch).toHaveBeenCalledWith('register');

        fireEvent.submit(document.getElementById('auth-reg-username')!.closest('form')!);
        await waitFor(() => expect(onRegChallenge).toHaveBeenCalledTimes(1));

        fireEvent.submit(document.getElementById('auth-login-user')!.closest('form')!);
        await waitFor(() => expect(onSignIn).toHaveBeenCalledTimes(1));

        fireEvent.click(screen.getByRole('button', {name: /Cổng Quản trị/}));
        fireEvent.click(screen.getByRole('button', {name: /Cổng Điều hành/}));
        fireEvent.click(screen.getByRole('button', {name: /Cổng Khách hàng/}));
        expect(onSelectPortal).toHaveBeenCalledTimes(3);
    });

    it('synchronizes modal state via query params, custom event, cooldown timer, and closeModal in useAuthModalSync', () => {
        vi.useFakeTimers();
        mocks.searchParams = new URLSearchParams('auth=forgot&next=/admin/dashboard');
        const onClear = vi.fn();

        const {result} = renderHook(() =>
            useAuthModalSync({
                eventName: 'uav:open-auth',
                isStaffPortalPath: p => Boolean(p?.startsWith('/admin')),
                isPasswordOnlyPath: p => Boolean(p?.startsWith('/admin')),
                onClearFeedback: onClear,
            })
        );

        expect(result.current.isOpen).toBe(true);
        expect(result.current.view).toBe('forgot-password');
        expect(result.current.passwordLoginOpen).toBe(true);

        act(() => {
            result.current.issueChallenge('verify-email', {
                token: 't1',
                email: 'a@b.com',
                maskedEmail: 'a***@b.com',
                devOtpPreview: '123456',
            });
        });
        expect(result.current.resendCooldown).toBe(60);
        act(() => {
            vi.advanceTimersByTime(2000);
        });
        expect(result.current.resendCooldown).toBe(58);

        act(() => {
            result.current.refreshChallenge({
                token: 't2',
                maskedEmail: 'a***@b.com',
                devOtpPreview: null,
                forceEmail2fa: true,
            });
            result.current.closeModal();
        });
        expect(result.current.isOpen).toBe(false);
        expect(mocks.replace).toHaveBeenCalled();

        act(() => {
            window.dispatchEvent(new CustomEvent('uav:open-auth', {
                detail: {view: 'register', next: '/customer/services', bookingContext: {title: 'Spray', unitsSummary: '2 ha', totalFormatted: '1M', escrowDays: 3}},
            }));
        });
        expect(result.current.isOpen).toBe(true);
        expect(result.current.bookingContext?.title).toBe('Spray');
        vi.useRealTimers();
    });
});
