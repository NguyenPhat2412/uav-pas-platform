import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync, readFileSync} from 'node:fs';

const root = new URL('../../', import.meta.url).pathname;
const read = rel => readFileSync(`${root}${rel}`, 'utf8');

test('critical flows: private KYC document upload uses presigned binary helper with If-None-Match and confirm step', () => {
    const apiClient = read('src/lib/api/index.ts');
    assert.match(apiClient, /export async function uploadPresignedBinary\(/);
    assert.match(apiClient, /'If-None-Match': '\*'/);

    const providerDocsApi = read('src/api/provider-documents.api.ts');
    assert.match(providerDocsApi, /API_ROUTES\.marketplace\.providerDocumentUploadUrl/);
    assert.match(providerDocsApi, /uploadPresignedBinary\(signed\.url,\s*file,\s*mime\)/);
    assert.match(providerDocsApi, /API_ROUTES\.marketplace\.providerDocumentUploadConfirm\(signed\.mediaId\)/);
    assert.match(providerDocsApi, /API_ROUTES\.marketplace\.providerDocumentDownloadUrl\(id\)/);

    const marketplaceApi = read('src/api/marketplace.api.ts');
    assert.match(marketplaceApi, /uploadProviderDocumentFile/);
    assert.match(marketplaceApi, /getProviderDocumentDownloadUrl/);
    assert.doesNotMatch(marketplaceApi, /\bfetch\(/, 'KYC presigned upload must stay in lib/api helper');
});

test('critical flows: VietQR checkout, bank transfer instructions, and PDF invoice receipt endpoints are wired', () => {
    const routes = read('src/lib/api/routes.ts');
    assert.match(routes, /bankTransferInstructions:/);
    assert.match(routes, /invoiceReceipt:/);
    assert.match(routes, /subscriptions:\s*'\/api\/v1\/billing\/subscriptions'/);

    const billingApi = read('src/api/billing.api.ts');
    assert.match(billingApi, /API_ROUTES\.billing\.bankTransferInstructions\(invoiceId\)/);

    const customerBillingApi = read('src/api/customer-billing.api.ts');
    assert.match(customerBillingApi, /API_ROUTES\.billing\.invoiceReceipt\(id\)/);
});

test('critical flows: Customer Playwright E2E critical-flows suite covers Projects, Billing VietQR, and Private KYC', () => {
    assert.ok(existsSync(`${root}tests/e2e/critical-flows.mjs`));
    const suite = read('tests/e2e/critical-flows.mjs');
    assert.match(suite, /\/api\/v1\/projects/);
    assert.match(suite, /\/bank-transfer/);
    assert.match(suite, /\/api\/v1\/marketplace\/provider\/documents\/upload-url/);
    assert.match(suite, /upload-confirm/);
    assert.match(suite, /\/download-url/);
});
