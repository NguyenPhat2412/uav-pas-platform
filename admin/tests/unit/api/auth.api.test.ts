import {afterEach, describe, expect, it, vi} from 'vitest';
import {authService} from '@/api/auth.api';

describe('api/auth.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('routes all auth, OTP, 2FA, OAuth, refresh, and getMe endpoints with exact payloads', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({ok: true});
            }),
        );

        await authService.login({usernameOrEmail: 'admin@uav.vn', password: 'Secret#1'});
        await authService.loginWithGoogle('google-id-token');
        await authService.loginWithApple({identityToken: 'apple-tok', fullName: 'Admin'});
        await authService.register({username: 'u1', email: 'u1@uav.vn', password: 'Password#1', phoneNumber: '0901234567'});
        await authService.registerWithOtp({username: 'u2', email: 'u2@uav.vn', password: 'Password#1', phoneNumber: '0901234568'});
        await authService.verifyEmail({email: 'u2@uav.vn', code: '123456'});
        await authService.verify2fa({email: 'u2@uav.vn', code: '654321'});
        await authService.resendOtp({email: 'u2@uav.vn', purpose: 'REGISTER'});
        await authService.forgotPassword({email: 'u2@uav.vn'});
        await authService.resetPassword({email: 'u2@uav.vn', code: '123456', newPassword: 'NewPassword#1'});
        await authService.get2faStatus();
        await authService.setup2fa({method: 'TOTP'});
        await authService.enable2fa({code: '111222'});
        await authService.disable2fa();
        await authService.refreshToken('ref-tok');
        await authService.logout('ref-tok');
        await authService.getMe();

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
            'POST /api/v1/auth/login',
            'POST /api/v1/auth/google',
            'POST /api/v1/auth/apple',
            'POST /api/v1/auth/register',
            'POST /api/v1/auth/register-otp',
            'POST /api/v1/auth/verify-email',
            'POST /api/v1/auth/verify-2fa',
            'POST /api/v1/auth/resend-otp',
            'POST /api/v1/auth/forgot-password',
            'POST /api/v1/auth/reset-password',
            'GET /api/v1/auth/2fa/status',
            'POST /api/v1/auth/2fa/setup',
            'POST /api/v1/auth/2fa/enable',
            'POST /api/v1/auth/2fa/disable',
            'POST /api/v1/auth/refresh',
            'POST /api/v1/auth/logout',
            'GET /api/v1/auth/me',
        ]);
        expect(JSON.parse(calls[1].body!)).toEqual({credential: 'google-id-token'});
        expect(JSON.parse(calls[13].body!)).toEqual({});
        expect(JSON.parse(calls[14].body!)).toEqual({refreshToken: 'ref-tok'});
    });

    it('swallows backend logout failures gracefully while propagating login 401 errors', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Invalid username/email or password'}, {status: 401})));

        await expect(authService.logout('expired')).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalledTimes(1);

        await expect(authService.login({usernameOrEmail: 'bad', password: 'bad'})).rejects.toMatchObject({
            status: 401,
            code: 'INVALID_CREDENTIALS',
        });
    });
});
