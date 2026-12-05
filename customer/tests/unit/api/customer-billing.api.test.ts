// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {customerBillingService} from '@/api/customer-billing.api';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('customerBillingService', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-cb';
    });

    it('calls quota, plans, invoices pagination, payInvoice, sendInvoiceEmail, and downloadReceipt (PDF Blob)', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({method: init.method ?? 'GET', path: u.pathname + u.search});
            if (u.pathname.endsWith('/receipt')) {
                return new Response('%PDF-1.4', {status: 200, headers: {'content-type': 'application/pdf'}});
            }
            return json({ok: true});
        }));

        await customerBillingService.quota();
        await customerBillingService.plans();
        await customerBillingService.invoices(3);
        await customerBillingService.payInvoice(55);
        await customerBillingService.sendInvoiceEmail(55);
        const blob = await customerBillingService.downloadReceipt(55);

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/billing/quota'},
            {method: 'GET', path: '/api/v1/billing/plans'},
            {method: 'GET', path: '/api/v1/billing/invoices?page=3&size=20'},
            {method: 'POST', path: '/api/v1/billing/invoices/55/pay'},
            {method: 'POST', path: '/api/v1/billing/invoices/55/send-email'},
            {method: 'GET', path: '/api/v1/billing/invoices/55/receipt'},
        ]);
        expect(await blob.text()).toBe('%PDF-1.4');
    });

    it('surfaces HTTP 403/500 errors from billing endpoints', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Forbidden'}, 403)));
        await expect(customerBillingService.payInvoice(12)).rejects.toMatchObject({status: 403});

        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Internal error'}, 500)));
        await expect(customerBillingService.downloadReceipt(12)).rejects.toMatchObject({status: 500});
    });
});
