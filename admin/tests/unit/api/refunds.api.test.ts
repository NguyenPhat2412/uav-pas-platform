import {afterEach, expect, it, vi} from 'vitest';
import {profileService} from '@/api/profile.api';
import {billingAdminService} from '@/api/billing-admin.api';

const calls: { method: string; path: string; body: unknown }[] = [];

afterEach(() => {
    calls.length = 0;
    vi.unstubAllGlobals();
});

it('sends saved bank accounts and refund decisions to the addresses the server listens on', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
        const {pathname, search} = new URL(String(url));
        calls.push({method: init.method ?? 'GET', path: pathname + search, body: init.body ? JSON.parse(String(init.body)) : undefined});
        return new Response('[]', {status: 200, headers: {'content-type': 'application/json'}});
    }));
    const account = {bankName: 'ACB', accountNumber: '12345678', accountHolder: 'NGUYEN A'};
    await profileService.bankAccounts();
    await profileService.addBankAccount(account);
    await profileService.makeDefaultBankAccount(4);
    await profileService.removeBankAccount(4);
    await billingAdminService.refunds('PENDING', 1);
    await billingAdminService.completeRefund(5, {bankReference: 'FT1', paidAccountNumber: '12345678'});
    await billingAdminService.disputes();
    await billingAdminService.resolveDispute(9, {refundCustomer: true, note: 'x'});

    expect(calls).toEqual([
        {method: 'GET', path: '/api/v1/users/profile/bank-accounts', body: undefined},
        {method: 'POST', path: '/api/v1/users/profile/bank-accounts', body: account},
        {method: 'PUT', path: '/api/v1/users/profile/bank-accounts/4/default', body: undefined},
        {method: 'DELETE', path: '/api/v1/users/profile/bank-accounts/4', body: undefined},
        {method: 'GET', path: '/api/v1/billing/admin/refunds?status=PENDING&page=1&size=20', body: undefined},
        {method: 'POST', path: '/api/v1/billing/admin/refunds/5/complete', body: {bankReference: 'FT1', paidAccountNumber: '12345678'}},
        {method: 'GET', path: '/api/v1/billing/admin/disputes', body: undefined},
        {method: 'POST', path: '/api/v1/billing/admin/disputes/9/resolve', body: {refundCustomer: true, note: 'x'}},
    ]);
});
