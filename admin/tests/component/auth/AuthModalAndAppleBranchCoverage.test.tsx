// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AuthModalPopup, openAuthModal} from '@/components/auth/modal/AuthModalPopup';
import {ApiError} from '@/lib/api';
import type {AuthResponse} from '@/types/auth.types';

const state = vi.hoisted(() => ({
    completeAuth: vi.fn(),
    routerPush: vi.fn(),
    navigatePortalPath: vi.fn(),
    loginAction: vi.fn(),
    toastSuccess: vi.fn(),
    toastInfo: vi.fn(),
    toastError: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: state.routerPush, replace: vi.fn()}),
    usePathname: () => '/admin',
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({completeAuth: state.completeAuth, isAuthenticated: false, user: null}),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {success: state.toastSuccess, info: state.toastInfo, error: state.toastError},
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string) => key,
    }),
}));

vi.mock('@/utils/auth-entry', async (orig) => {
    const mod = await orig<typeof import('@/utils/auth-entry')>();
    return {
        ...mod,
        navigatePortalPath: (...args: unknown[]) => state.navigatePortalPath(...args),
    };
});

// Capture step callbacks cleanly so we can drive every AuthModalPopup branch directly!
const capturedSteps = vi.hoisted(() => ({
    loginProps: null as Record<string, (...args: unknown[]) => unknown> | null,
    registerProps: null as Record<string, (...args: unknown[]) => unknown> | null,
    verifyProps: null as Record<string, (...args: unknown[]) => unknown> | null,
    recoveryProps: null as Record<string, (...args: unknown[]) => unknown> | null,
    portalProps: null as Record<string, (...args: unknown[]) => unknown> | null,
}));

vi.mock('@/components/auth/steps/AuthLoginStep', () => ({
    AuthLoginStep: (props: Record<string, (...args: unknown[]) => unknown>) => {
        capturedSteps.loginProps = props;
        return (
            <div>
                <input name="usernameOrEmail" aria-invalid={props.invalid?.('usernameOrEmail') as boolean | undefined} />
                <input name="password" aria-invalid={props.invalid?.('password') as boolean | undefined} />
                <button type="button" onClick={() => props.onForgotPassword?.()}>go-forgot</button>
            </div>
        );
    },
}));

vi.mock('@/components/auth/steps/AuthRegisterStep', () => ({
    AuthRegisterStep: (props: Record<string, (...args: unknown[]) => unknown>) => {
        capturedSteps.registerProps = props;
        return <div>register-step</div>;
    },
}));

vi.mock('@/components/auth/steps/AuthVerificationStep', () => ({
    AuthVerificationStep: (props: Record<string, (...args: unknown[]) => unknown>) => {
        capturedSteps.verifyProps = props;
        return <div>verify-step</div>;
    },
}));

vi.mock('@/components/auth/steps/AuthPasswordRecoveryStep', () => ({
    AuthPasswordRecoveryStep: (props: Record<string, (...args: unknown[]) => unknown>) => {
        capturedSteps.recoveryProps = props;
        return <div>recovery-step</div>;
    },
}));

vi.mock('@/components/auth/steps/AuthPortalSelectStep', () => ({
    AuthPortalSelectStep: (props: Record<string, (...args: unknown[]) => unknown>) => {
        capturedSteps.portalProps = props;
        return <div>portal-step</div>;
    },
}));

describe('AuthModalPopup branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });
    afterEach(cleanup);

    it('covers resolvePostLoginPath across roles/next paths, MFA email/TOTP/email-verify, field errors vs generic errors, backdrop click, and forgot email prefill', async () => {
        render(<AuthModalPopup/>);
        expect(screen.queryByRole('dialog')).toBeNull();

        // Open with staff portal path /operations/flights
        act(() => openAuthModal('login', '/operations/flights'));
        expect(screen.getByRole('dialog')).toBeTruthy();

        // 1. Backdrop mousedown outside inner card closes modal; mousedown on inner element does not
        const dialog = screen.getByRole('dialog');
        fireEvent.mouseDown(dialog.firstElementChild!);
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.mouseDown(dialog);
        expect(screen.queryByRole('dialog')).toBeNull();

        // 2. Re-open with /admin/users, test fieldErrors rejection AND generic rejection via runAuthAction
        act(() => openAuthModal('login', '/admin/users'));
        await act(async () => {
            await capturedSteps.loginProps!.runAuthAction('fallback-err', async () => {
                throw new ApiError(400, 'Bad', 'Invalid fields', '/auth/login', 'VALIDATION', {
                    usernameOrEmail: 'Required',
                });
            });
        });
        expect(screen.getByRole('alert')).toBeTruthy();

        await act(async () => {
            await capturedSteps.loginProps!.runAuthAction('fallback-err', async () => {
                throw new Error('Server unreachable');
            });
        });
        expect(screen.getByRole('alert').textContent).toContain('Server unreachable');

        // 3. MFA flows: EMAIL_VERIFY, TOTP, and EMAIL 2FA
        act(() => {
            capturedSteps.loginProps!.onSignInResult({
                mfaRequired: true,
                mfaMethod: 'EMAIL_VERIFY',
                challengeToken: 'tok1',
                maskedEmail: 'a***@x.com',
            } as AuthResponse, 'fallback@x.com');
        });
        expect(screen.getByText('verify-step')).toBeTruthy();

        act(() => openAuthModal('login', '/customer/orders'));
        act(() => {
            capturedSteps.loginProps!.onSignInResult({
                mfaRequired: true,
                mfaMethod: 'TOTP',
                user: {email: 'u@x.com'},
            } as AuthResponse, 'fallback@x.com');
        });
        expect(state.toastInfo).toHaveBeenCalledWith(expect.stringContaining('Google Authenticator'));

        act(() => openAuthModal('login', '/other-path'));
        act(() => {
            capturedSteps.loginProps!.onSignInResult({
                mfaRequired: true,
                mfaMethod: 'EMAIL',
            } as AuthResponse, 'fb@x.com');
        });
        expect(state.toastInfo).toHaveBeenCalledWith(expect.stringContaining('2FA'));

        // 4. Forgot password email prefill with '@' vs without '@'
        act(() => openAuthModal('login'));
        act(() => capturedSteps.loginProps!.onUsernameOrEmailChange('user@example.com'));
        fireEvent.click(screen.getByText('go-forgot'));
        expect(screen.getByText('recovery-step')).toBeTruthy();

        act(() => openAuthModal('login'));
        act(() => capturedSteps.loginProps!.onUsernameOrEmailChange('plainuser'));
        fireEvent.click(screen.getByText('go-forgot'));
        expect(screen.getByText('recovery-step')).toBeTruthy();

        // 5. Direct finishAuthentication across roles & next paths:
        //    - CUSTOMER trying to access /admin -> falls back to customer home
        act(() => openAuthModal('login', '/admin/secret'));
        act(() => {
            capturedSteps.loginProps!.onSignInResult({
                user: {id: 1, role: 'ROLE_CUSTOMER', username: 'cust1'},
            } as AuthResponse, '');
        });
        expect(state.navigatePortalPath).toHaveBeenLastCalledWith('/customer/dashboard', expect.any(Function));

        //    - OPERATOR with no nextPath (single/multi portal) or /operations/tasks
        act(() => openAuthModal('login', '/operations/tasks'));
        act(() => {
            capturedSteps.loginProps!.onSignInResult({
                user: {id: 2, role: 'ROLE_OPERATOR', fullName: 'Op One'},
            } as AuthResponse, '');
        });
        expect(state.navigatePortalPath).toHaveBeenLastCalledWith('/operations/tasks', expect.any(Function));

        //    - OPERATOR trying /admin (disallowed) -> fallback /operations/overview
        act(() => openAuthModal('login', '/admin/settings'));
        act(() => {
            capturedSteps.loginProps!.onSignInResult({
                user: {id: 2, role: 'ROLE_OPERATOR'},
            } as AuthResponse, '');
        });
        expect(state.navigatePortalPath).toHaveBeenLastCalledWith('/operations/overview', expect.any(Function));

        //    - PILOT with /customer/missions (allowed) and no nextPath (fallback)
        act(() => openAuthModal('login', '/customer/missions'));
        act(() => {
            capturedSteps.loginProps!.onSignInResult({
                user: {id: 3, role: 'ROLE_PILOT'},
            } as AuthResponse, '');
        });
        expect(state.navigatePortalPath).toHaveBeenLastCalledWith('/customer/missions', expect.any(Function));

        act(() => openAuthModal('login'));
        act(() => {
            capturedSteps.loginProps!.onSignInResult({
                user: {id: 4, role: 'ROLE_CUSTOMER'},
            } as AuthResponse, '');
        });
        expect(state.navigatePortalPath).toHaveBeenLastCalledWith('/customer/dashboard', expect.any(Function));

        //    - ADMIN with /custom-neutral (targetPortal === null -> keeps nextParam)
        act(() => openAuthModal('login', '/docs'));
        act(() => {
            capturedSteps.loginProps!.onSignInResult({
                user: {id: 5, role: 'ROLE_ADMIN'},
            } as AuthResponse, '');
        });
        expect(state.navigatePortalPath).toHaveBeenLastCalledWith('/docs', expect.any(Function));
    });
});

describe('AppleSignInButton full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        delete window.AppleID;
        document.head.innerHTML = '';
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllEnvs();
        vi.resetModules();
    });

    it('loads Apple SDK script (onerror, onload missing AppleID, onload ok) and handles all signIn success/error/dismiss paths', async () => {
        vi.stubEnv('NEXT_PUBLIC_APPLE_CLIENT_ID', 'com.uav.admin');
        vi.stubEnv('NEXT_PUBLIC_APPLE_REDIRECT_URI', '');
        vi.resetModules();

        const {AppleSignInButton} = await import('@/components/auth/social/AppleSignInButton');
        const onCredential = vi.fn();

        // 1. Mount triggers preload script -> trigger onerror so preload fails cleanly
        const {rerender} = render(<AppleSignInButton onCredential={onCredential} text="signup_with"/>);
        const preloadScript = document.head.querySelector('script');
        expect(preloadScript).toBeTruthy();
        await act(async () => {
            preloadScript!.onerror?.(new Event('error'));
            await Promise.resolve();
        });

        // 2. Click while SDK still fails to load (onload without window.AppleID) -> shows loading info toast
        const btn = screen.getByRole('button');
        fireEvent.click(btn);
        const retryScript = document.head.querySelectorAll('script')[1];
        await act(async () => {
            retryScript.onload?.(new Event('load'));
            await Promise.resolve();
        });
        await waitFor(() => expect(state.toastInfo).toHaveBeenCalledWith('auth.apple.loading'));

        // 3. Click again -> onload WITH window.AppleID -> signIn returns no id_token (early return)
        const signInMock = vi.fn(async () => ({authorization: {}}));
        const initMock = vi.fn();
        fireEvent.click(btn);
        const okScript = document.head.querySelectorAll('script')[2];
        window.AppleID = {auth: {init: initMock, signIn: signInMock}};
        await act(async () => {
            okScript.onload?.(new Event('load'));
            await Promise.resolve();
        });
        await waitFor(() => expect(signInMock).toHaveBeenCalledTimes(1));
        expect(onCredential).not.toHaveBeenCalled();

        // 4. signIn succeeds with id_token, code, first+last name, email
        signInMock.mockResolvedValueOnce({
            authorization: {id_token: 'apple-jwt', code: 'auth-code'},
            user: {email: 'a@icloud.com', name: {firstName: 'An', lastName: 'Le'}},
        });
        fireEvent.click(btn);
        await waitFor(() => expect(onCredential).toHaveBeenCalledWith(expect.objectContaining({
            credential: 'apple-jwt',
            authorizationCode: 'auth-code',
            fullName: 'An Le',
            email: 'a@icloud.com',
        })));

        // 5. signIn succeeds with id_token only (missing code/name/email)
        signInMock.mockResolvedValueOnce({authorization: {id_token: 'apple-jwt-2'}});
        fireEvent.click(btn);
        await waitFor(() => expect(onCredential).toHaveBeenCalledWith(expect.objectContaining({
            credential: 'apple-jwt-2',
            authorizationCode: undefined,
            fullName: undefined,
            email: undefined,
        })));

        // 6. Popup dismissed via {error: 'popup_closed_by_user'}, Error('user_cancelled_authorize'), and null/string error (triggers toast.error)
        signInMock.mockRejectedValueOnce({error: 'popup_closed_by_user'});
        fireEvent.click(btn);
        await waitFor(() => expect(signInMock).toHaveBeenCalledTimes(4));
        expect(state.toastError).not.toHaveBeenCalled();

        signInMock.mockRejectedValueOnce(new Error('user_cancelled_authorize'));
        fireEvent.click(btn);
        await waitFor(() => expect(signInMock).toHaveBeenCalledTimes(5));
        expect(state.toastError).not.toHaveBeenCalled();

        signInMock.mockRejectedValueOnce({error: null});
        fireEvent.click(btn);
        await waitFor(() => expect(state.toastError).toHaveBeenCalledWith('auth.loginFailed'));

        signInMock.mockRejectedValueOnce(null);
        fireEvent.click(btn);
        await waitFor(() => expect(state.toastError).toHaveBeenCalledTimes(2));

        // 7. Disabled button guard
        rerender(<AppleSignInButton onCredential={onCredential} disabled/>);
        fireEvent.click(screen.getByRole('button'));
        expect(signInMock).toHaveBeenCalledTimes(7);
    });
});
