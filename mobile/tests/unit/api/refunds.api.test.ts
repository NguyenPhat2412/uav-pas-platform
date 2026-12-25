import {afterEach, expect, test as it, vi} from 'vitest';
import {profileService} from '@/api/profile.api';
import {customerBillingService} from '@/api/customer-billing.api';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));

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
    await customerBillingService.refunds();
    await customerBillingService.chooseRefundAccount(5, 4);

    expect(calls).toEqual([
        {method: 'GET', path: '/api/v1/users/profile/bank-accounts', body: undefined},
        {method: 'POST', path: '/api/v1/users/profile/bank-accounts', body: account},
        {method: 'PUT', path: '/api/v1/users/profile/bank-accounts/4/default', body: undefined},
        {method: 'DELETE', path: '/api/v1/users/profile/bank-accounts/4', body: undefined},
        {method: 'GET', path: '/api/v1/billing/refunds', body: undefined},
        {method: 'PUT', path: '/api/v1/billing/refunds/5/account', body: {bankAccountId: 4}},
    ]);
});
