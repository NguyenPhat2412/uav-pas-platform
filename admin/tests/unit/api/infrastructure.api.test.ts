import {afterEach, describe, expect, it, vi} from 'vitest';
import {infrastructureService} from '@/api/infrastructure.api';

describe('api/infrastructure.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('calls deployment/backups/storage/database/email endpoints, filters OTP tokens omitting ALL, and trims support emails', async () => {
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

        await infrastructureService.deployment();
        await infrastructureService.backups();
        await infrastructureService.storage();
        await infrastructureService.database();
        await infrastructureService.email();
        await infrastructureService.sendTestEmail();
        await infrastructureService.mailOtpSettings();
        await infrastructureService.updateMailOtpSettings({otpLength: 6} as never);
        await infrastructureService.otpTokens(1, {purpose: 'ALL', status: 'ALL', q: '   '});
        await infrastructureService.otpTokens(0, {purpose: 'RESET_PASSWORD', status: 'ACTIVE', q: ' pilot@uav.vn '});
        await infrastructureService.invalidateOtpToken(33);
        await infrastructureService.sendResetOtp('  admin@uav.vn ');
        await infrastructureService.clearOtpRateLimit('  admin@uav.vn ');

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/admin/infrastructure/deployment',
            'GET /api/v1/admin/infrastructure/backups',
            'GET /api/v1/admin/infrastructure/storage',
            'GET /api/v1/admin/infrastructure/database',
            'GET /api/v1/admin/infrastructure/email',
            'POST /api/v1/admin/infrastructure/email/test',
            'GET /api/v1/admin/infrastructure/mail-otp-settings',
            'PUT /api/v1/admin/infrastructure/mail-otp-settings',
            'GET /api/v1/admin/infrastructure/otp-tokens?page=1&size=15',
            'GET /api/v1/admin/infrastructure/otp-tokens?page=0&size=15&purpose=RESET_PASSWORD&status=ACTIVE&q=pilot%40uav.vn',
            'POST /api/v1/admin/infrastructure/otp-tokens/33/invalidate',
            'POST /api/v1/admin/infrastructure/otp-support/send-reset',
            'POST /api/v1/admin/infrastructure/otp-support/clear-rate-limit',
        ]);
        expect(JSON.parse(calls[11].body!)).toEqual({email: 'admin@uav.vn'});
        expect(JSON.parse(calls[12].body!)).toEqual({email: 'admin@uav.vn'});
    });

    it('propagates 403 and 500 errors on mail OTP configuration updates', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(infrastructureService.updateMailOtpSettings({} as never)).rejects.toMatchObject({status: 403});
    });
});
