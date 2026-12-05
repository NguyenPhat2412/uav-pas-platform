import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = rel => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');

test('customer billing email UI and trilingual copy stay wired', () => {
    const enterprisePanel = read('src/components/profile/EnterpriseProfilePanel.tsx');
    assert.match(enterprisePanel, /enterprise\.billingEmailHint/);

    const invoicesCard = read('src/components/billing/CustomerBillingInvoicesCard.tsx');
    assert.match(invoicesCard, /billingPage\.sendEmail/);
    assert.match(invoicesCard, /billingPage\.emailedTo/);

    for (const locale of ['vi', 'en', 'ja']) {
        const customer = JSON.parse(read(`src/messages/customer/${locale}.json`));
        const customerPro = JSON.parse(read(`src/messages/sections/customerPro/${locale}.json`));
        assert.ok(customer.billingPage.sendEmail, `${locale}: billingPage.sendEmail`);
        assert.ok(customer.billingPage.sendEmailSuccess, `${locale}: billingPage.sendEmailSuccess`);
        assert.ok(customerPro.enterprise.field.billingEmail, `${locale}: enterprise.field.billingEmail`);
        assert.ok(customerPro.enterprise.billingEmailHint, `${locale}: enterprise.billingEmailHint`);
    }
});
