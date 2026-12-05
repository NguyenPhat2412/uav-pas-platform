// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {authService} from '@/api/auth.api';

type Call = {url: string; method: string; body: unknown; headers: Headers};

function stubFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
    const calls: Call[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
        const url = String(input);
        const rawBody = init.body ? String(init.body) : undefined;
        calls.push({
            url,
            method: init.method ?? 'GET',
            body: rawBody ? JSON.parse(rawBody) : undefined,
            headers: new Headers(init.headers),
        });
        return handler(url, init);
    }));
    return calls;
}

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('authService', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-auth-1';
    });

    it('posts login, Google, Apple, register, OTP, and password reset endpoints with exact payloads', async () => {
        const calls = stubFetch(() => json({ok: true}));

        await authService.login({usernameOrEmail: 'pilot@uav.vn', password: 'secret'});
        await authService.loginWithGoogle('google-id-token');
        await authService.loginWithApple({identityToken: 'apple-id-token', fullName: 'Minh'});
        await authService.register({username: 'u1', email: 'u1@uav.vn', password: 'Password#1', fullName: 'U1'});
        await authService.registerWithOtp({username: 'u2', email: 'u2@uav.vn', password: 'Password#1', fullName: 'U2'});
        await authService.verifyEmail({challengeToken: 'c1', otpCode: '123456'});
        await authService.verify2fa({challengeToken: 'c2', otpCode: '654321'});
        await authService.resendOtp({challengeToken: 'c1'});
        await authService.forgotPassword({email: 'u1@uav.vn'});
        await authService.resetPassword({challengeToken: 'c3', otpCode: '111222', newPassword: 'NewPassword#1'});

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
        ]);
        expect(calls[1].body).toEqual({credential: 'google-id-token'});
        expect(calls[2].body).toEqual({identityToken: 'apple-id-token', fullName: 'Minh'});
        expect(calls[0].headers.get('x-xsrf-token')).toBe('csrf-auth-1');
    });

    it('handles 2FA management, refresh, getMe, and swallows logout network errors gracefully', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const calls = stubFetch(url => {
            if (url.endsWith('/auth/logout')) return json({message: 'expired'}, 500);
            return json({enabled: true});
        });

        await authService.get2faStatus();
        await authService.setup2fa({method: 'TOTP'});
        await authService.enable2fa({code: '123456'});
        await authService.disable2fa();
        await authService.refreshToken('rt-1');
        await authService.getMe();
        await expect(authService.logout('rt-1')).resolves.toBeUndefined();

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
            'GET /api/v1/auth/2fa/status',
            'POST /api/v1/auth/2fa/setup',
            'POST /api/v1/auth/2fa/enable',
            'POST /api/v1/auth/2fa/disable',
            'POST /api/v1/auth/refresh',
            'GET /api/v1/auth/me',
            'POST /api/v1/auth/logout',
        ]);
        expect(calls[3].body).toEqual({});
        expect(calls[4].body).toEqual({refreshToken: 'rt-1'});
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('propagates 401/429 errors from login without swallowing them', async () => {
        stubFetch(() => json({message: 'Invalid username/email or password'}, 401));
        await expect(authService.login({usernameOrEmail: 'bad', password: 'wrong'})).rejects.toMatchObject({status: 401});

        stubFetch(() => json({message: 'Too Many Requests'}, 429));
        await expect(authService.forgotPassword({email: 'a@b.vn'})).rejects.toMatchObject({status: 429, code: 'RATE_LIMITED'});
    });
});
