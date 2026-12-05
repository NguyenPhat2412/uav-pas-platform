import {afterEach, describe, expect, test, vi} from 'vitest';
import {authService, permissionService} from '@/api/auth.api';
import {ApiError} from '@/lib/api/client';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));


describe('authService & permissionService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('routes login, google, and apple auth endpoints while omitting null optional Apple fields', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({accessToken: 'a'}), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await authService.login({usernameOrEmail: 'pilot@uav.vn', password: 'secret'});
        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/auth\/login$/);

        await authService.google('google-id-token');
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/auth\/google$/);
        expect(JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body))).toEqual({credential: 'google-id-token'});

        await authService.apple({credential: 'apple-jwt', authorizationCode: null, fullName: null});
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/auth\/apple$/);
        expect(JSON.parse(String((fetchMock.mock.calls[2]?.[1] as RequestInit).body))).toEqual({credential: 'apple-jwt'});

        await authService.loginWithApple({
            credential: 'apple-jwt-2',
            authorizationCode: 'code-1',
            fullName: 'Nguyen Van A',
            nonce: 'nonce-1',
        });
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/auth\/apple$/);
        expect(JSON.parse(String((fetchMock.mock.calls[3]?.[1] as RequestInit).body))).toEqual({
            credential: 'apple-jwt-2',
            authorizationCode: 'code-1',
            fullName: 'Nguyen Van A',
            nonce: 'nonce-1',
        });
    });

    test('routes OTP registration, verification, password reset, 2FA, logout, me, and permissions', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ok: true}), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await authService.registerWithOtp({username: 'u', email: 'u@x.vn', password: 'p'} as never);
        await authService.verifyEmail({email: 'u@x.vn', code: '123456'} as never);
        await authService.verify2fa({email: 'u@x.vn', code: '654321'} as never);
        await authService.resendOtp({email: 'u@x.vn', purpose: 'REGISTER'} as never);
        await authService.forgotPassword({email: 'u@x.vn'} as never);
        await authService.resetPassword({email: 'u@x.vn', code: '123456', newPassword: 'new'} as never);
        await authService.twoFactorStatus();
        await authService.logout('refresh-tok-1');
        await authService.me();
        await permissionService.mine();

        const paths = fetchMock.mock.calls.map(c => new URL(String(c[0])).pathname);
        expect(paths).toEqual([
            '/api/v1/auth/register-otp',
            '/api/v1/auth/verify-email',
            '/api/v1/auth/verify-2fa',
            '/api/v1/auth/resend-otp',
            '/api/v1/auth/forgot-password',
            '/api/v1/auth/reset-password',
            '/api/v1/auth/2fa/status',
            '/api/v1/auth/logout',
            '/api/v1/auth/me',
            '/api/v1/permissions/me',
        ]);
        expect(JSON.parse(String((fetchMock.mock.calls[7]?.[1] as RequestInit).body))).toEqual({refreshToken: 'refresh-tok-1'});
    });

    test('surfaces 401 ApiError on invalid credentials', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'Invalid username/email or password'}), {status: 401, headers: {'content-type': 'application/json'}})));
        await expect(authService.login({usernameOrEmail: 'a', password: 'wrong'})).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 401 && err.code === 'INVALID_CREDENTIALS',
        );
    });
});
