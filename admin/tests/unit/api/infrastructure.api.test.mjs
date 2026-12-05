import assert from 'node:assert/strict';
import {test, vi} from 'vitest';

const {calls, blobCalls} = vi.hoisted(() => ({calls: [], blobCalls: []}));
vi.mock('@/lib/api', async () => {
    const {API_ROUTES} = await import('@/lib/api/routes');
    return {
        API_ROUTES,
        apiClient: {
            get: async url => {
                calls.push(['GET', url]);
                return {};
            },
            put: async (url, body) => {
                calls.push(['PUT', url, body]);
                return {};
            },
            post: async (url, body) => {
                calls.push(['POST', url, body]);
                return {};
            },
            getBlob: async endpoint => {
                calls.push(['BLOB', endpoint]);
                blobCalls.push(endpoint);
                return new Blob(['%PDF-1.4'], {type: 'application/pdf'});
            },
        },
    };
});

import {infrastructureService} from '@/api/infrastructure.api';
import {billingAdminService} from '@/api/billing-admin.api';
import {customerBillingService} from '../../../../customer/src/api/customer-billing.api';

test('infrastructureService and billingAdminService call exact SMTP/OTP and invoice email endpoints', async () => {
    calls.length = 0;
    blobCalls.length = 0;

    await infrastructureService.mailOtpSettings();
    await infrastructureService.updateMailOtpSettings({mailEnabled: true});
    await infrastructureService.otpTokens(1, {purpose: 'PASSWORD_RESET', status: 'ACTIVE', q: ' user@uav.vn '});
    await infrastructureService.invalidateOtpToken(17);
    await infrastructureService.sendResetOtp(' forgot@uav.vn ');
    await infrastructureService.clearOtpRateLimit(' locked@uav.vn ');
    await billingAdminService.sendInvoiceEmail(99);

    assert.deepEqual(calls, [
        ['GET', '/api/v1/admin/infrastructure/mail-otp-settings'],
        ['PUT', '/api/v1/admin/infrastructure/mail-otp-settings', {mailEnabled: true}],
        ['GET', '/api/v1/admin/infrastructure/otp-tokens?page=1&size=15&purpose=PASSWORD_RESET&status=ACTIVE&q=user%40uav.vn'],
        ['POST', '/api/v1/admin/infrastructure/otp-tokens/17/invalidate', undefined],
        ['POST', '/api/v1/admin/infrastructure/otp-support/send-reset', {email: 'forgot@uav.vn'}],
        ['POST', '/api/v1/admin/infrastructure/otp-support/clear-rate-limit', {email: 'locked@uav.vn'}],
        ['POST', '/api/v1/billing/invoices/99/send-email', undefined],
    ]);

    await customerBillingService.downloadReceipt(12);
    await billingAdminService.downloadReceipt(34);
    assert.deepEqual(blobCalls, [
        '/api/v1/billing/invoices/12/receipt',
        '/api/v1/billing/invoices/34/receipt',
    ]);
});
