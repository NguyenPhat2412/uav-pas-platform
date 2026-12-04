import assert from 'node:assert/strict';
import {test} from 'vitest';
import {API_ROUTES} from '@/lib/api/routes';

test('API_ROUTES exposes Sign in with Apple, billing invoice email, and self-service account deletion endpoints', () => {
    assert.equal(API_ROUTES.auth.apple, '/api/v1/auth/apple');
    assert.equal(API_ROUTES.users.deletionPolicy, '/api/v1/users/profile/deletion-policy');
    assert.equal(API_ROUTES.users.deleteOwnAccount, '/api/v1/users/profile/delete');
    assert.equal(API_ROUTES.billing.sendInvoiceEmail(88), '/api/v1/billing/invoices/88/send-email');
});
