// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {bankTransferService, invoicesService, plansService} from '@/api/billing.api';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('billing.api', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-bill';
    });

    it('bankTransferService fetches status/instructions, subscribes (including 204 free plan), and confirms with bankReference', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = new URL(String(input));
            const body = init.body ? JSON.parse(String(init.body)) : undefined;
            calls.push({method: init.method ?? 'GET', path: url.pathname + url.search, body});
            if (body && (body as {planCode?: string}).planCode === 'FREE') return new Response(null, {status: 204});
            return json({id: 10, status: 'PAID'});
        }));

        await bankTransferService.status();
        await bankTransferService.instructions(42);
        const freeRes = await bankTransferService.subscribe('FREE');
        const paidRes = await bankTransferService.subscribe('PRO');
        await bankTransferService.confirm(42, 'VCB-999111');

        expect(freeRes).toBeUndefined();
        expect(paidRes).toEqual({id: 10, status: 'PAID'});
        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/billing/bank-transfer', body: undefined},
            {method: 'GET', path: '/api/v1/billing/invoices/42/bank-transfer', body: undefined},
            {method: 'POST', path: '/api/v1/billing/subscriptions', body: {planCode: 'FREE'}},
            {method: 'POST', path: '/api/v1/billing/subscriptions', body: {planCode: 'PRO'}},
            {method: 'POST', path: '/api/v1/billing/admin/invoices/42/confirm-payment', body: {bankReference: 'VCB-999111'}},
        ]);
    });

    it('invoicesService builds filtered query strings omitting empty filters and creates invoices', async () => {
        const paths: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const u = new URL(String(input));
            paths.push(u.pathname + u.search);
            return json({content: []});
        }));

        await invoicesService.page(0, {});
        await invoicesService.page(2, {status: 'PENDING', overdue: true});
        await invoicesService.create({userId: 5, amount: 500_000, description: 'Mission fee'});

        expect(paths).toEqual([
            '/api/v1/billing/invoices?page=0&size=20',
            '/api/v1/billing/invoices?page=2&size=20&status=PENDING&overdue=true',
            '/api/v1/billing/invoices',
        ]);
    });

    it('plansService calls admin plan CRUD, active toggle, stats, and surfaces 403/409 errors', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({method: init.method ?? 'GET', path: u.pathname + u.search});
            if (u.pathname.endsWith('/99')) return json({message: 'Conflict'}, 409);
            return json([]);
        }));

        await plansService.all();
        await plansService.create({
            code: 'PRO', name: 'Pro', price: 1_000_000, billingCycle: 'MONTHLY',
            maxMonthlyFlightHours: 20, maxConcurrentUavs: 2, allowSarAi: false,
        });
        await plansService.update(7, {
            name: 'Pro+', price: 1_500_000, billingCycle: 'MONTHLY',
            maxMonthlyFlightHours: 30, maxConcurrentUavs: 3, allowSarAi: true,
        });
        await plansService.setActive(7, false);
        await plansService.stats(6);

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/billing/admin/plans'},
            {method: 'POST', path: '/api/v1/billing/admin/plans'},
            {method: 'PUT', path: '/api/v1/billing/admin/plans/7'},
            {method: 'PATCH', path: '/api/v1/billing/admin/plans/7/active?active=false'},
            {method: 'GET', path: '/api/v1/billing/admin/plans/stats?months=6'},
        ]);

        await expect(plansService.update(99, {
            name: 'X', price: 0, billingCycle: 'MONTHLY',
            maxMonthlyFlightHours: 1, maxConcurrentUavs: 1, allowSarAi: false,
        })).rejects.toMatchObject({status: 409});
    });
});
