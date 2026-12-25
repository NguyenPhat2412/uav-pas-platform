import React from 'react';
import {afterAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Platform} from 'react-native';
import {LoginScreen} from '@/components/auth/LoginScreen';
import {RegisterScreen} from '@/components/auth/RegisterScreen';
import {GoogleSignInButton} from '@/components/auth/GoogleSignInButton';
import {SocialSignInRow} from '@/components/auth/SocialSignInRow';
import {renderWithProviders} from '../_setup/render';
import {m} from '../_setup/query';
import {router} from '../_setup/native-mocks';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => {
    // Intercept CommonJS require() used lazily inside GoogleSignInButton & AppleSignInButton.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Module = require('node:module') as {
        _load: (req: string, parent: unknown, isMain: boolean) => unknown;
    };
    const origLoad = Module._load;
    const state = {
        login: vi.fn(),
        loginWithGoogle: vi.fn(),
        loginWithApple: vi.fn(),
        register: {} as Record<string, unknown>,
        googleSignIn: vi.fn(),
        googleSignOut: vi.fn(async () => undefined),
        googleHasPlay: vi.fn(async () => true),
        appleAvailable: vi.fn(async () => true),
        appleSignIn: vi.fn(),
        restoreModuleLoad: () => {
            Module._load = origLoad;
        },
    };
    const googleMock = {
        GoogleSignin: {
            configure: vi.fn(),
            hasPlayServices: () => state.googleHasPlay(),
            signIn: (...a: unknown[]) => state.googleSignIn(...a),
            signOut: () => state.googleSignOut(),
        },
        isSuccessResponse: (res: {type?: string}) => res?.type === 'success',
        isErrorWithCode: (err: {code?: string}) => Boolean(err && typeof err === 'object' && 'code' in err),
        statusCodes: {IN_PROGRESS: 'IN_PROGRESS'},
    };
    const appleMock = {
        isAvailableAsync: () => state.appleAvailable(),
        signInAsync: (...a: unknown[]) => state.appleSignIn(...a),
        AppleAuthenticationScope: {FULL_NAME: 0, EMAIL: 1},
    };
    Module._load = function patchedLoad(request: string, parent: unknown, isMain: boolean) {
        if (request === '@react-native-google-signin/google-signin') return googleMock;
        if (request === 'expo-apple-authentication') return appleMock;
        return origLoad.call(this, request, parent, isMain);
    };
    return state;
});

vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        status: 'signed-out',
        user: null,
        login: h.login,
        loginWithGoogle: h.loginWithGoogle,
        loginWithApple: h.loginWithApple,
    }),
}));
vi.mock('@/hooks/useAuthFlows', () => ({
    useAuthFlows: () => ({register: h.register}),
}));
vi.mock('@/config/env', async importOriginal => {
    const actual = await importOriginal<typeof import('@/config/env')>();
    return {
        ...actual,
        GOOGLE_CLIENT_IDS: {web: 'web-id', ios: 'ios-id'},
    };
});

describe('LoginScreen, RegisterScreen & Social Sign-In buttons', () => {
    afterAll(() => {
        h.restoreModuleLoad();
    });

    beforeEach(() => {
        h.login.mockReset();
        h.loginWithGoogle.mockReset();
        h.loginWithApple.mockReset();
        h.googleHasPlay.mockResolvedValue(true);
        h.googleSignIn.mockReset();
        h.googleSignOut.mockResolvedValue(undefined);
        h.appleAvailable.mockResolvedValue(true);
        h.appleSignIn.mockReset();
        h.register = m({message: 'Đã gửi mã', challengeToken: 'ch1', maskedEmail: 'a**@x.com'});
        toast.show.mockClear();
    });

    test('LoginScreen: expand staff form, validation, verify redirect, pending-approval & error', async () => {
        renderWithProviders(<LoginScreen/>);
        // Toggle staff form open
        fireEvent.click(screen.getByRole('button', {name: /nhân sự/i}));

        // Empty submit shows error toast
        const submitBtn = screen.getByRole('button', {name: /^đăng nhập$/i});
        fireEvent.click(submitBtn);
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error');

        // Fill credentials -> verify step
        const boxes = screen.getAllByRole('textbox');
        fireEvent.change(boxes[0], {target: {value: 'staff@example.com'}});
        const pwInputs = document.querySelectorAll('input[type="password"]');
        fireEvent.change(pwInputs[0], {target: {value: 'Secret123!'}});

        h.login.mockResolvedValueOnce({mfaRequired: true, mfaMethod: 'EMAIL', challengeToken: 'tok1', maskedEmail: 's**@example.com'});
        fireEvent.click(submitBtn);
        await waitFor(() => expect(router.push).toHaveBeenCalledWith(expect.objectContaining({pathname: '/verify'})));

        await waitFor(() => expect(submitBtn.getAttribute('aria-disabled')).not.toBe('true'));
        // Pending approval branch
        h.login.mockResolvedValueOnce({mfaMethod: 'PENDING_APPROVAL'});
        fireEvent.click(submitBtn);
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'info'));

        await waitFor(() => expect(submitBtn.getAttribute('aria-disabled')).not.toBe('true'));
        // Error branch
        h.login.mockRejectedValueOnce(new Error('Invalid password'));
        fireEvent.click(submitBtn);
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error'));
    });

    test('RegisterScreen: fill fields, success redirect, field error & generic error', () => {
        const r = renderWithProviders(<RegisterScreen/>);
        document.querySelectorAll('input').forEach(inp => fireEvent.change(inp, {target: {value: 'val123'}}));
        fireEvent.click(screen.getByRole('button', {name: /tạo tài khoản/i}));
        expect(router.push).toHaveBeenCalledWith(expect.objectContaining({pathname: '/verify'}));

        // Field validation error branch
        h.register = {
            ...m({}),
            mutate: vi.fn((_v: unknown, opts?: {onError?: (e: unknown) => void}) =>
                opts?.onError?.({status: 400, fieldErrors: {username: 'Trùng tên'}})),
        };
        r.rerender(<RegisterScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /tạo tài khoản/i}));

        // Generic error branch
        h.register = {
            ...m({}),
            mutate: vi.fn((_v: unknown, opts?: {onError?: (e: unknown) => void}) =>
                opts?.onError?.(new Error('Server down'))),
        };
        r.rerender(<RegisterScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /tạo tài khoản/i}));
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error');
    });

    test('GoogleSignInButton: canceled, missing idToken, verify, pending, IN_PROGRESS & failure', async () => {
        renderWithProviders(<GoogleSignInButton mode="signup"/>);
        const btn = screen.getByRole('button');
        const clickReady = async () => {
            await waitFor(() => expect(btn.getAttribute('aria-disabled')).not.toBe('true'));
            fireEvent.click(btn);
        };

        // Not success response (canceled)
        h.googleSignIn.mockResolvedValueOnce({type: 'cancelled'});
        await clickReady();
        await waitFor(() => expect(h.googleSignIn).toHaveBeenCalledTimes(1));

        // Missing idToken
        h.googleSignIn.mockResolvedValueOnce({type: 'success', data: {idToken: null, user: {email: 'a@b.c'}}});
        await clickReady();
        await waitFor(() => expect(h.googleSignIn).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'info'));

        // Verify step
        h.googleSignIn.mockResolvedValueOnce({type: 'success', data: {idToken: 'id-1', user: {email: 'a@b.c'}}});
        h.loginWithGoogle.mockResolvedValueOnce({mfaRequired: true, mfaMethod: 'EMAIL', challengeToken: 'g1'});
        await clickReady();
        await waitFor(() => expect(router.push).toHaveBeenCalled());

        // Pending approval
        h.googleSignIn.mockResolvedValueOnce({type: 'success', data: {idToken: 'id-2', user: {email: 'a@b.c'}}});
        h.loginWithGoogle.mockResolvedValueOnce({mfaMethod: 'PENDING_APPROVAL'});
        await clickReady();
        await waitFor(() => expect(h.googleSignIn).toHaveBeenCalledTimes(4));

        // IN_PROGRESS error ignored
        h.googleSignIn.mockRejectedValueOnce({code: 'IN_PROGRESS'});
        await clickReady();
        await waitFor(() => expect(h.googleSignIn).toHaveBeenCalledTimes(5));
        expect(h.googleSignOut).not.toHaveBeenCalled();

        // Generic failure signs out & toasts
        h.googleSignIn.mockRejectedValueOnce(new Error('OAuth fail'));
        await clickReady();
        await waitFor(() => expect(h.googleSignOut).toHaveBeenCalled());
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error');
    });

    test('AppleSignInButton & SocialSignInRow: non-ios fallback, ios verify, pending, cancel & error', async () => {
        const origOs = Platform.OS;
        renderWithProviders(<SocialSignInRow mode="signin"/>);
        const appleBtn = screen.getByRole('button', {name: /apple/i});
        const clickReady = async () => {
            await waitFor(() => expect(appleBtn.getAttribute('aria-disabled')).not.toBe('true'));
            fireEvent.click(appleBtn);
        };

        // Non-ios platform -> notConfigured toast
        Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
        await clickReady();
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'info'));

        // iOS available -> missing identityToken
        Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
        h.appleSignIn.mockResolvedValueOnce({identityToken: null});
        await clickReady();
        await waitFor(() => expect(h.appleSignIn).toHaveBeenCalledTimes(1));

        // iOS verify flow
        h.appleSignIn.mockResolvedValueOnce({
            identityToken: 'apple-jwt',
            authorizationCode: 'code1',
            email: 'a@icloud.com',
            fullName: {givenName: 'An', familyName: 'Nguyen'},
        });
        h.loginWithApple.mockResolvedValueOnce({mfaRequired: true, mfaMethod: 'TOTP', challengeToken: 'ap1'});
        await clickReady();
        await waitFor(() => expect(router.push).toHaveBeenCalled());

        // iOS pending approval
        h.appleSignIn.mockResolvedValueOnce({identityToken: 'apple-jwt-2', authorizationCode: 'c2'});
        h.loginWithApple.mockResolvedValueOnce({mfaMethod: 'PENDING_APPROVAL'});
        await clickReady();
        await waitFor(() => expect(h.appleSignIn).toHaveBeenCalledTimes(3));

        // iOS user canceled
        h.appleSignIn.mockRejectedValueOnce({code: 'ERR_REQUEST_CANCELED'});
        await clickReady();
        await waitFor(() => expect(h.appleSignIn).toHaveBeenCalledTimes(4));

        // iOS disabled error
        h.appleSignIn.mockRejectedValueOnce({code: 'APPLE_AUTH_DISABLED'});
        await clickReady();
        await waitFor(() => expect(h.appleSignIn).toHaveBeenCalledTimes(5));

        // iOS generic error
        h.appleSignIn.mockRejectedValueOnce(new Error('Apple err'));
        await clickReady();
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error'));

        Object.defineProperty(Platform, 'OS', {value: origOs, configurable: true});
    });
});
