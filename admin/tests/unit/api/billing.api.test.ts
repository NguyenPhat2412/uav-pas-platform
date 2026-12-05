import {afterEach, describe, expect, it, vi} from 'vitest';
import {bankTransferService, invoicesService, plansService} from '@/api/billing.api';

describe('api/billing.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('handles bank transfer confirmation, 204 free-plan subscribe, invoice filtering, and plan CRUD/stats', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                if (url.endsWith('/subscriptions')) return new Response(null, {status: 204});
                return Response.json({id: 1});
            }),
        );

        await bankTransferService.status();
        await bankTransferService.instructions(14);
        const freeSub = await bankTransferService.subscribe('BASIC');
        await bankTransferService.confirm(14, 'FT2600999');

        await invoicesService.page(2, {status: 'UNPAID', overdue: true});
        await invoicesService.page(0, {status: '', overdue: false});
        await invoicesService.create({userId: 5, amountVnd: 1500000, description: 'Mission fee'} as never);

        await plansService.all();
        await plansService.create({code: 'PRO', name: 'Pro', priceVnd: 500000} as never);
        await plansService.update(3, {name: 'Pro+', priceVnd: 600000} as never);
        await plansService.setActive(3, false);
        await plansService.stats(12);

        expect(freeSub).toBeUndefined();
        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/billing/bank-transfer',
            'GET /api/v1/billing/invoices/14/bank-transfer',
            'POST /api/v1/billing/subscriptions',
            'POST /api/v1/billing/admin/invoices/14/confirm-payment',
            'GET /api/v1/billing/invoices?page=2&size=20&status=UNPAID&overdue=true',
            'GET /api/v1/billing/invoices?page=0&size=20',
            'POST /api/v1/billing/invoices',
            'GET /api/v1/billing/admin/plans',
            'POST /api/v1/billing/admin/plans',
            'PUT /api/v1/billing/admin/plans/3',
            'PATCH /api/v1/billing/admin/plans/3/active?active=false',
            'GET /api/v1/billing/admin/plans/stats?months=12',
        ]);
        expect(JSON.parse(calls[3].body!)).toEqual({bankReference: 'FT2600999'});
    });

    it('localizes billing domain errors (400 whole VND, 409 duplicate plan code)', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => Response.json({message: 'INVOICE_AMOUNT_WHOLE_DONG_REQUIRED'}, {status: 400})),
        );
        await expect(invoicesService.create({} as never)).rejects.toMatchObject({
            status: 400,
            message: 'Số tiền hóa đơn phải là số đồng nguyên dương (không có phần thập phân).',
        });

        vi.stubGlobal(
            'fetch',
            vi.fn(async () => Response.json({message: 'Service plan code already exists'}, {status: 409})),
        );
        await expect(plansService.create({code: 'BASIC'} as never)).rejects.toMatchObject({
            status: 409,
            message: 'Mã gói cước này đã tồn tại.',
        });
    });
});
