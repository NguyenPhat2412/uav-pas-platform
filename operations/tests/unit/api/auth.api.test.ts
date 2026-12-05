import {describe, expect, it, vi} from 'vitest';
import {authService} from '@/api/auth.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/auth.api', () => {
    it('routes all authentication, OTP, password reset, 2FA, refresh, and getMe endpoints', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({ok: true});
        }));

        await authService.login({usernameOrEmail: 'op', password: 'pw'});
        await authService.loginWithGoogle('google-id-token');
        await authService.loginWithApple({identityToken: 'apple-jwt'});
        await authService.register({username: 'u', email: 'u@x.vn', phoneNumber: '0901', password: 'pw', confirmPassword: 'pw', role: 'ROLE_PILOT'});
        await authService.registerWithOtp({username: 'u', email: 'u@x.vn', phoneNumber: '0901', password: 'pw', confirmPassword: 'pw', role: 'ROLE_PILOT'});
        await authService.verifyEmail({challengeToken: 'c', email: 'u@x.vn', code: '123456', method: 'EMAIL_OTP'});
        await authService.verify2fa({challengeToken: 'c', email: 'u@x.vn', code: '123456', method: 'TOTP'});
        await authService.resendOtp({challengeToken: 'c', email: 'u@x.vn'});
        await authService.forgotPassword({email: 'u@x.vn'});
        await authService.resetPassword({challengeToken: 'c', email: 'u@x.vn', code: '123456', newPassword: 'n', confirmPassword: 'n'});
        await authService.get2faStatus();
        await authService.setup2fa({method: 'TOTP'});
        await authService.enable2fa({method: 'TOTP', code: '123456'});
        await authService.disable2fa({password: 'pw'});
        await authService.refreshToken('rt-1');
        await authService.getMe();

        expect(calls.map(c => `${c.method} ${c.url.replace('http://localhost:8080', '')}`)).toEqual([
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
            'GET /api/v1/auth/me',
        ]);
        expect(calls[1].body).toEqual({credential: 'google-id-token'});
        expect(calls[14].body).toEqual({refreshToken: 'rt-1'});
    });

    it('swallows backend logout failures gracefully so client sign-out always completes', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Session gone'}, 401)));

        await expect(authService.logout('rt-expired')).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('propagates 401 invalid credentials and 429 rate limits on login', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce(json({message: 'Invalid username/email or password'}, 401))
            .mockResolvedValueOnce(json({}, 429)));

        await expect(authService.login({usernameOrEmail: 'x', password: 'bad'})).rejects.toMatchObject({
            status: 401,
            code: 'INVALID_CREDENTIALS',
        });
        await expect(authService.login({usernameOrEmail: 'x', password: 'bad'})).rejects.toMatchObject({
            status: 429,
            code: 'RATE_LIMITED',
        });
    });
});
