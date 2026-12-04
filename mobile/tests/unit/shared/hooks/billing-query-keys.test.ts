import {describe, expect, test} from 'vitest';
import {billingKeys} from '@/shared/hooks/billing-query-keys';

describe('shared/hooks/billing-query-keys', () => {
    test('builds hierarchical admin and customer billing cache keys', () => {
        expect(billingKeys.admin(1)).toEqual(['session', 1, 'billing-admin']);
        expect(billingKeys.plans(1)).toEqual(['session', 1, 'billing-admin', 'plans']);
        expect(billingKeys.allPlans(1)).toEqual(['session', 1, 'billing-admin', 'plans', 'all']);
        expect(billingKeys.planStats(1, 6)).toEqual(['session', 1, 'billing-admin', 'plans', 'stats', 6]);
        expect(billingKeys.quotas(1)).toEqual(['session', 1, 'billing-admin', 'quotas']);
        expect(billingKeys.invoices(1, 'PENDING', 0)).toEqual(['session', 1, 'billing-admin', 'invoices', 'PENDING', 0]);
        expect(billingKeys.outbox(1, 0)).toEqual(['session', 1, 'billing-admin', 'outbox', 0]);
        expect(billingKeys.transactions(1, 0)).toEqual(['session', 1, 'billing-admin', 'transactions', 0]);
        expect(billingKeys.customerSearch(1, 'abc')).toEqual(['session', 1, 'billing-admin', 'customers', 'abc']);
        expect(billingKeys.userProfile(1, 7)).toEqual(['session', 1, 'billing-admin', 'billing-profile', 7]);
        expect(billingKeys.customer(1, 'invoices', 0)).toEqual(['session', 1, 'customer', 'billing', 'invoices', 0]);
    });
});
