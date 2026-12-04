import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';

const resolvePortalUrl = p => {
    for (const prefix of ['../../', '../../../customer/', '../../../operations/']) {
        const u = new URL(`${prefix}${p}`, import.meta.url);
        if (existsSync(u)) return u;
    }
    return new URL(`../../${p}`, import.meta.url);
};
const read = path => readFileSync(resolvePortalUrl(path), 'utf8');

const hasSiblingPortals = existsSync(new URL('../../../customer/package.json', import.meta.url));
test('customer and admin billing services, polling hooks, and trilingual PDF messages stay wired', {skip: !hasSiblingPortals}, () => {
    const customerHookSource = read('src/hooks/useCustomerBilling.ts');
    assert.match(customerHookSource, /refetchInterval:[\s\S]*?status\s*(?:!==|===)\s*'PENDING'[\s\S]*?(?:5000|5_000)/);
    assert.match(customerHookSource, /export function useDownloadInvoiceReceipt/);
    assert.match(read('src/hooks/useBillingAdmin.ts'), /export function useDownloadAdminInvoiceReceipt/);

    for (const locale of ['vi', 'en', 'ja']) {
        const customer = JSON.parse(read(`src/messages/customer/${locale}.json`));
        const customerPro = JSON.parse(read(`src/messages/sections/customerPro/${locale}.json`));
        const admin = JSON.parse(read(`src/messages/sections/admin/${locale}.json`)).admin;

        assert.ok(customer.billingPage.downloadPdf, `${locale}: billingPage.downloadPdf`);
        assert.ok(customer.billingPage.downloadPdfAria, `${locale}: billingPage.downloadPdfAria`);
        assert.ok(customer.billingPage.downloadPdfError, `${locale}: billingPage.downloadPdfError`);
        assert.ok(customerPro.payment.downloadPdf, `${locale}: payment.downloadPdf`);
        assert.ok(customerPro.payment.downloadPdfError, `${locale}: payment.downloadPdfError`);
        assert.ok(customerPro.payment.confirmation, `${locale}: payment.confirmation`);
        assert.ok(admin.invoices.downloadPdf, `${locale}: admin.invoices.downloadPdf`);
        assert.ok(admin.invoices.downloadPdfAria, `${locale}: admin.invoices.downloadPdfAria`);
        assert.ok(admin.invoices.downloadPdfFailed, `${locale}: admin.invoices.downloadPdfFailed`);
    }
});
