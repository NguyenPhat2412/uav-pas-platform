import {afterEach, describe, expect, it, vi} from 'vitest';
import {billingAdminService} from '@/api/billing-admin.api';

describe('api/billing-admin.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('sends transaction filters, refund payload, gateway config, outbox retry encoding, receipt blob, and invoice email', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                if (url.endsWith('/receipt')) {
                    return new Response('%PDF-1.4', {status: 200, headers: {'content-type': 'application/pdf'}});
                }
                return Response.json({ok: true});
            }),
        );

        await billingAdminService.transactions(1, {
            status: 'SUCCESS',
            gateway: 'SEPAY',
            from: '2026-11-01',
            to: '2026-11-30',
            invoiceId: ' 88 ',
            q: ' INV-01 ',
        });
        await billingAdminService.refundTransaction(55, {bankReference: 'FT26123', note: 'Duplicate charge'});
        await billingAdminService.paymentGateway();
        await billingAdminService.updatePaymentGateway({provider: 'SEPAY', enabled: true} as never);
        await billingAdminService.outbox(0, 'FAILED');
        await billingAdminService.retryOutbox('evt/42?x');
        await billingAdminService.userBillingProfile(9);
        const receipt = await billingAdminService.downloadReceipt(88);
        await billingAdminService.sendInvoiceEmail(88);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/billing/admin/transactions?page=1&size=20&status=SUCCESS&gateway=SEPAY&from=2026-11-01&to=2026-11-30&invoiceId=88&q=INV-01',
            'POST /api/v1/billing/admin/transactions/55/refund',
            'GET /api/v1/billing/admin/payment-gateway',
            'PUT /api/v1/billing/admin/payment-gateway',
            'GET /api/v1/billing/admin/outbox?page=0&size=20&status=FAILED',
            'POST /api/v1/billing/admin/outbox/evt%2F42%3Fx/retry',
            'GET /api/v1/admin/users/9/billing-profile',
            'GET /api/v1/billing/invoices/88/receipt',
            'POST /api/v1/billing/invoices/88/send-email',
        ]);
        expect(JSON.parse(calls[1].body!)).toEqual({bankReference: 'FT26123', note: 'Duplicate charge'});
        expect(await receipt.text()).toBe('%PDF-1.4');
    });

    it('propagates 409 conflict on double-refund and 403 on unauthorized gateway update', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Already refunded'}, {status: 409})));
        await expect(billingAdminService.refundTransaction(1, {bankReference: 'REF'})).rejects.toMatchObject({
            status: 409,
        });

        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(billingAdminService.updatePaymentGateway({} as never)).rejects.toMatchObject({status: 403});
    });
});
