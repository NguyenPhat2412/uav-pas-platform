import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const src = new URL('../src/', import.meta.url).pathname;
const read = rel => readFileSync(`${src}${rel}`, 'utf8');

test('mobile KYC flow: 3-step presigned upload enforces upload-url -> PUT If-None-Match:* -> upload-confirm', () => {
    const client = read('lib/api/client.ts');
    assert.match(client, /export async function uploadToSignedUrl\(/);
    assert.match(client, /method:\s*'PUT'/);
    assert.match(client, /'If-None-Match':\s*'\*'/);
    assert.match(client, /'Content-Type':\s*contentType/);

    const marketplaceApi = read('api/marketplace.api.ts');
    const uploadFnIdx = marketplaceApi.indexOf('uploadDocumentAsset:');
    assert.ok(uploadFnIdx > -1, 'expected uploadDocumentAsset in mobileMarketplaceApi');
    const uploadFnBlock = marketplaceApi.slice(uploadFnIdx, uploadFnIdx + 1000);
    const reqUrlPos = uploadFnBlock.indexOf('providerDocumentUploadUrl');
    const putPos = uploadFnBlock.indexOf('uploadToSignedUrl(signed.url');
    const confirmPos = uploadFnBlock.indexOf('providerDocumentUploadConfirm(signed.mediaId)');
    assert.ok(reqUrlPos > -1 && putPos > reqUrlPos && confirmPos > putPos, 'expected strict 3-step upload ordering');

    const kycCard = read('components/marketplace/provider/ProviderKycDocumentsCard.tsx');
    assert.match(kycCard, /onUploadAsset\(\{/);
    assert.match(kycCard, /mediaId:\s*uploaded\.mediaId/);
    assert.match(kycCard, /extractActionableError/);
});

test('mobile checkout & VietQR flow: subscribe, bank transfer instructions, WS reconciliation, and native PDF receipt', () => {
    const billingApi = read('api/customer-billing.api.ts');
    assert.match(billingApi, /API_ROUTES\.billing\.subscriptions/);
    assert.match(billingApi, /API_ROUTES\.billing\.bankTransferInstructions\(invoiceId\)/);
    assert.match(billingApi, /fetchApiBase64DataUri\(API_ROUTES\.billing\.invoiceReceipt\(invoiceId\)/);

    const paymentScreen = read('components/billing/InvoicePaymentScreen.tsx');
    assert.match(paymentScreen, /useBankTransferInstructions\(invoiceId\)/);
    assert.match(paymentScreen, /useBillingRealtime\(invoiceId\)/);
    assert.match(paymentScreen, /previousStatus\.current === 'PENDING' && data\?\.status === 'PAID'/);
    assert.match(paymentScreen, /Share\.share\(/);
    assert.match(paymentScreen, /Clipboard\.setStringAsync\(/);
});

test('mobile project & subscription checkout flow: CRUD + subscription lifecycle routes are cleanly separated in api layer', () => {
    const projectsApi = read('api/projects.api.ts');
    assert.match(projectsApi, /API_ROUTES\.projects\.list/);
    assert.match(projectsApi, /API_ROUTES\.projects\.subscriptions\(projectId\)/);
    assert.match(projectsApi, /API_ROUTES\.projects\.subscriptionById\(projectId,\s*subId\)/);
    assert.match(projectsApi, /createSubscription:/);
    assert.match(projectsApi, /updateSubscription:/);
    assert.match(projectsApi, /cancelSubscription:/);

    const mediaApi = read('api/media.api.ts');
    assert.match(mediaApi, /API_ROUTES\.media\.downloadUrl\(id\)/);
    assert.match(mediaApi, /API_ROUTES\.missions\.mediaUploadUrl\(missionId\)/);
    assert.match(mediaApi, /API_ROUTES\.missions\.mediaConfirm\(missionId,\s*signed\.mediaId\)/);
});
