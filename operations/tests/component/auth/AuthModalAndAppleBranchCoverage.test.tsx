// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {AuthResponse} from '@/types/auth.types';

const routerPush = vi.fn();
const completeAuth = vi.fn();
const toastSuccess = vi.fn();
const toastInfo = vi.fn();
const toastError = vi.fn();
const navigatePortalPathMock = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: routerPush}),
    usePathname: () => '/operations',
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({completeAuth}),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastSuccess(...a),
        info: (...a: unknown[]) => toastInfo(...a),
        error: (...a: unknown[]) => toastError(...a),
    },
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));

vi.mock('@/utils/auth-entry', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/utils/auth-entry')>();
    return {
        ...actual,
        navigatePortalPath: (...a: unknown[]) => navigatePortalPathMock(...a),
    };
});

vi.mock('@/components/auth/steps/AuthLoginStep', () => ({
    AuthLoginStep: (props: {
        usernameOrEmail: string;
        onUsernameOrEmailChange: (v: string) => void;
        onForgotPassword: () => void;
        runAuthAction: (fb: string, fn: () => Promise<void>) => Promise<void>;
        onSignInResult: (res: AuthResponse, fbEmail: string) => void;
    }) => (
        <div data-testid="login-step">
            <button type="button" onClick={() => props.onUsernameOrEmailChange('user@example.com')}>set-email</button>
            <button type="button" onClick={() => props.onUsernameOrEmailChange('plainuser')}>set-plain</button>
            <button type="button" onClick={props.onForgotPassword}>go-forgot</button>
            <button type="button" onClick={() => void props.runAuthAction('fallback-err', async () => { throw new Error('Plain failure'); })}>trigger-err</button>
            <button type="button" onClick={() => props.onSignInResult({mfaRequired: true, mfaMethod: 'EMAIL_VERIFY', challengeToken: 'ct1'} as AuthResponse, 'fb@x.com')}>mfa-email-verify</button>
            <button type="button" onClick={() => props.onSignInResult({mfaRequired: true, mfaMethod: 'TOTP', challengeToken: 'ct2', maskedEmail: 'a***@x.com', devOtpPreview: '123456'} as AuthResponse, 'fb@x.com')}>mfa-totp</button>
            <button type="button" onClick={() => props.onSignInResult({mfaRequired: true, mfaMethod: 'EMAIL', user: {email: 'u@x.com'}} as AuthResponse, 'fb@x.com')}>mfa-email</button>
            <button type="button" onClick={() => props.onSignInResult({user: {role: 'CUSTOMER', username: 'cust1'}} as AuthResponse, '')}>signin-customer</button>
            <button type="button" onClick={() => props.onSignInResult({user: {role: 'OPERATOR'}} as AuthResponse, '')}>signin-operator</button>
            <button type="button" onClick={() => props.onSignInResult({user: {role: 'ADMIN', fullName: 'Boss'}} as AuthResponse, '')}>signin-admin</button>
        </div>
    ),
}));

vi.mock('@/components/auth/steps/AuthPasswordRecoveryStep', () => ({
    AuthPasswordRecoveryStep: ({forgotEmail, onBack}: {forgotEmail: string; onBack: (v: 'login') => void}) => (
        <div data-testid="forgot-step" data-email={forgotEmail}>
            <button type="button" onClick={() => onBack('login')}>back-login</button>
        </div>
    ),
}));

vi.mock('@/components/auth/steps/AuthVerificationStep', () => ({
    AuthVerificationStep: ({mode, onBack}: {mode: string; onBack: (v: 'login') => void}) => (
        <div data-testid="verify-step" data-mode={mode}>
            <button type="button" onClick={() => onBack('login')}>verify-back</button>
        </div>
    ),
}));

vi.mock('@/components/auth/steps/AuthPortalSelectStep', () => ({
    AuthPortalSelectStep: ({onSelectPortal}: {onSelectPortal: (d: string) => void}) => (
        <div data-testid="portal-step">
            <button type="button" onClick={() => onSelectPortal('/operations/overview')}>pick-ops</button>
        </div>
    ),
}));

import {AuthModalPopup, openAuthModal} from '@/components/auth/modal/AuthModalPopup';

describe('AuthModalPopup & AppleSignInButton branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        delete window.AppleID;
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllEnvs();
        vi.resetModules();
    });

    it('covers AuthModalPopup backdrop close, forgotPassword email/non-email, non-field failure, MFA methods (EMAIL_VERIFY/TOTP/EMAIL), and resolvePostLoginPath across roles/portals', async () => {
        render(<AuthModalPopup />);

        // Open with /admin next path -> CUSTOMER cannot use /admin -> falls back to customer home
        act(() => openAuthModal('login', '/admin/users'));
        expect(screen.getByRole('dialog')).toBeTruthy();

        // Non-field error shows generic authErrorMessage
        fireEvent.click(screen.getByText('trigger-err'));
        await waitFor(() => expect(screen.getByText('Plain failure')).toBeTruthy());

        // Forgot password with non-email vs email
        fireEvent.click(screen.getByText('set-plain'));
        fireEvent.click(screen.getByText('go-forgot'));
        expect(screen.getByTestId('forgot-step').getAttribute('data-email')).toBe('');
        fireEvent.click(screen.getByText('back-login'));

        fireEvent.click(screen.getByText('set-email'));
        fireEvent.click(screen.getByText('go-forgot'));
        expect(screen.getByTestId('forgot-step').getAttribute('data-email')).toBe('user@example.com');
        fireEvent.click(screen.getByText('back-login'));

        // MFA: EMAIL_VERIFY, TOTP, EMAIL
        fireEvent.click(screen.getByText('mfa-email-verify'));
        expect(screen.getByTestId('verify-step').getAttribute('data-mode')).toBe('verify-email');
        fireEvent.click(screen.getByText('verify-back'));

        fireEvent.click(screen.getByText('mfa-totp'));
        expect(screen.getByTestId('verify-step').getAttribute('data-mode')).toBe('verify-2fa');
        fireEvent.click(screen.getByText('verify-back'));

        fireEvent.click(screen.getByText('mfa-email'));
        expect(screen.getByTestId('verify-step').getAttribute('data-mode')).toBe('verify-2fa');
        fireEvent.click(screen.getByText('verify-back'));

        // Customer trying /admin/users -> fallback
        fireEvent.click(screen.getByText('signin-customer'));
        expect(navigatePortalPathMock).toHaveBeenCalled();

        // Operator with /customer/orders next path
        act(() => openAuthModal('login', '/customer/orders'));
        fireEvent.click(screen.getByText('signin-operator'));

        // Operator with /operations/missions next path
        act(() => openAuthModal('login', '/operations/missions'));
        fireEvent.click(screen.getByText('signin-operator'));

        // Operator with non-portal path /pricing
        act(() => openAuthModal('login', '/pricing'));
        fireEvent.click(screen.getByText('signin-operator'));

        // Operator with no next path -> default operations overview or select-portal
        act(() => openAuthModal('login'));
        fireEvent.click(screen.getByText('signin-admin'));
        if (screen.queryByTestId('portal-step')) {
            fireEvent.click(screen.getByText('pick-ops'));
        }

        // Backdrop mousedown closes modal; clicking inner element does not
        act(() => openAuthModal('login'));
        const dialog = screen.getByRole('dialog');
        fireEvent.mouseDown(screen.getByTestId('login-step'));
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.mouseDown(dialog);
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('covers AppleSignInButton script load error, onload success/missing SDK, popup dismissed (object/Error/string), missing id_token, and full credential', async () => {
        vi.stubEnv('NEXT_PUBLIC_APPLE_CLIENT_ID', 'com.uav.web');
        vi.stubEnv('NEXT_PUBLIC_APPLE_REDIRECT_URI', '');
        vi.resetModules();

        // Intercept script append so we control onload / onerror
        const appendedScripts: HTMLScriptElement[] = [];
        const origAppend = document.head.appendChild.bind(document.head);
        vi.spyOn(document.head, 'appendChild').mockImplementation(<T extends Node>(node: T): T => {
            if (node instanceof HTMLScriptElement) {
                appendedScripts.push(node);
                return node;
            }
            return origAppend(node);
        });

        const {AppleSignInButton} = await import('@/components/auth/social/AppleSignInButton');
        const onCredential = vi.fn();
        render(<AppleSignInButton onCredential={onCredential} text="signup_with" />);

        // 1. Preload script fails onerror -> clicking retries and fails onload without AppleID
        expect(appendedScripts.length).toBe(1);
        act(() => { appendedScripts[0].onerror?.(new Event('error')); });
        await new Promise(r => setTimeout(r, 5));

        const btn = screen.getByRole('button', {name: 'auth.apple.signup_with'});
        fireEvent.click(btn);
        await waitFor(() => expect(appendedScripts.length).toBe(2));
        act(() => { appendedScripts[1].onload?.(new Event('load')); });
        await waitFor(() => expect(toastInfo).toHaveBeenCalledWith('auth.apple.loading'));

        // 2. Next click succeeds script load with AppleID; signIn returns missing id_token -> no onCredential
        const signIn = vi.fn().mockResolvedValueOnce({authorization: {}});
        const init = vi.fn();
        fireEvent.click(btn);
        await waitFor(() => expect(appendedScripts.length).toBe(3));
        window.AppleID = {auth: {init, signIn}};
        act(() => { appendedScripts[2].onload?.(new Event('load')); });
        await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
        expect(onCredential).not.toHaveBeenCalled();

        // 3. signIn rejects with {error: 'popup_closed_by_user'}, Error('user_cancelled_authorize'), and generic string error
        signIn.mockRejectedValueOnce({error: 'popup_closed_by_user'});
        fireEvent.click(btn);
        await waitFor(() => expect(signIn).toHaveBeenCalledTimes(2));
        expect(toastError).not.toHaveBeenCalled();

        signIn.mockRejectedValueOnce(new Error('user_cancelled_authorize'));
        fireEvent.click(btn);
        await waitFor(() => expect(signIn).toHaveBeenCalledTimes(3));
        expect(toastError).not.toHaveBeenCalled();

        signIn.mockRejectedValueOnce('unexpected-apple-err');
        fireEvent.click(btn);
        await waitFor(() => expect(toastError).toHaveBeenCalledWith('auth.loginFailed'));

        // 4. signIn succeeds with full payload (and sparse user)
        signIn.mockResolvedValueOnce({
            authorization: {id_token: 'tok-apple', code: 'code-1'},
            user: {email: 'a@apple.com', name: {firstName: 'An', lastName: 'Le'}},
        });
        fireEvent.click(btn);
        await waitFor(() => expect(onCredential).toHaveBeenCalledWith(expect.objectContaining({
            credential: 'tok-apple',
            authorizationCode: 'code-1',
            fullName: 'An Le',
            email: 'a@apple.com',
        })));
    });
});
