import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const readSrc = rel => readFileSync(new URL(`../../src/${rel}`, import.meta.url), 'utf8');

test('mobile support & billing hooks and screens wire realtime WebSocket cleanly', () => {
    const publicHook = readSrc('hooks/usePublicSupportMobile.ts');
    assert.match(publicHook, /SUPPORT_THREAD_UPDATED/);
    assert.match(publicHook, /SUPPORT_THREAD_DELETED/);
    assert.match(publicHook, /SUPPORT_ADMIN_TYPING/);
    assert.match(publicHook, /wsConnected \? 30_000 : 5_000/);

    const publicScreen = readSrc('components/support/PublicSupportSheetScreen.tsx');
    assert.match(publicScreen, /mobile\.support\.liveRealtime/);
    assert.match(publicScreen, /mobile\.support\.adminTyping/);
    assert.match(publicScreen, /notifyVisitorTyping/);

    const adminHook = readSrc('hooks/useAdminSupportMobile.ts');
    assert.match(adminHook, /ADMIN_SUPPORT_UPDATED/);
    assert.match(adminHook, /SUPPORT_SUMMARY_UPDATED/);
    assert.match(adminHook, /SUPPORT_THREAD_DELETED/);
    assert.match(adminHook, /SUPPORT_VISITOR_TYPING/);
    assert.match(adminHook, /notifyAdminTyping/);

    const adminInbox = readSrc('components/support/AdminSupportInboxScreen.tsx');
    assert.match(adminInbox, /mobile\.support\.liveRealtime/);
    assert.match(adminInbox, /mobile\.support\.visitorTyping/);

    const adminThreadCard = readSrc('components/support/AdminSupportThreadCard.tsx');
    assert.match(adminThreadCard, /mobile\.support\.visitorTyping/);
    assert.match(adminThreadCard, /notifyAdminTyping/);

    const billingHook = readSrc('hooks/useCustomerBilling.ts');
    assert.match(billingHook, /INVOICE_UPDATED/);
    assert.match(billingHook, /wsConnected/);

    const billingScreen = readSrc('components/billing/BillingScreen.tsx');
    assert.match(billingScreen, /router\.push\('\/customer\/support'\)/);
    const invoiceScreen = readSrc('components/billing/InvoicePaymentScreen.tsx');
    assert.match(invoiceScreen, /router\.push\('\/customer\/support'\)/);
});
