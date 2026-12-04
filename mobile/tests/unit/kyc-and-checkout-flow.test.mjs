import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {uploadProviderDocumentAsset} from '../../src/lib/api/core.ts';
import {API_ROUTES} from '../../src/shared/lib/api/routes.ts';

const src = new URL('../../src/', import.meta.url).pathname;
const read = rel => readFileSync(`${src}${rel}`, 'utf8');

test('mobile KYC flow: missing fileSize resolves real blob.size before upload-url and uploads that same Blob once', async () => {
    const payload = new Uint8Array(4321);
    const fakeBlob = new Blob([payload], {type: 'image/jpeg'});
    const calls = [];
    let readCount = 0;
    let uploadedBlob = null;

    const result = await uploadProviderDocumentAsset(
        {uri: 'file:///tmp/kyc-license.jpg', fileName: 'kyc-license.jpg', mimeType: 'image/jpeg'},
        {
            uploadUrlPath: API_ROUTES.marketplace.providerDocumentUploadUrl,
            confirmUrlPath: API_ROUTES.marketplace.providerDocumentUploadConfirm,
            readBlob: async uri => {
                readCount += 1;
                calls.push({step: 'readBlob', uri});
                return fakeBlob;
            },
            post: async (path, body) => {
                calls.push({step: 'post', path, body});
                if (path === API_ROUTES.marketplace.providerDocumentUploadUrl) {
                    return {mediaId: 77, url: 'https://storage.test/signed-put'};
                }
                return undefined;
            },
            uploadBlob: async (signedUrl, blob, contentType) => {
                uploadedBlob = blob;
                calls.push({step: 'uploadBlob', signedUrl, size: blob.size, contentType});
            },
        },
    );

    assert.deepEqual(result, {mediaId: 77});
    assert.equal(readCount, 1, 'local asset URI should only be fetched once');
    assert.strictEqual(uploadedBlob, fakeBlob, 'exact Blob read for sizing must be uploaded');
    assert.deepEqual(
        calls.map(c => c.step),
        ['readBlob', 'post', 'uploadBlob', 'post'],
    );
    assert.equal(calls[1].body.size, fakeBlob.size);
    assert.equal(calls[1].body.size, 4321);
    assert.equal(calls[3].path, API_ROUTES.marketplace.providerDocumentUploadConfirm(77));
});

test('mobile KYC flow: 3-step presigned upload enforces upload-url -> PUT If-None-Match:* -> upload-confirm and refreshes expiring links', () => {
    const client = read('lib/api/client.ts');
    assert.match(client, /export async function uploadToSignedUrl\(/);
    assert.match(client, /method:\s*'PUT'/);
    assert.match(client, /'If-None-Match':\s*'\*'/);
    assert.match(client, /'Content-Type':\s*contentType/);

    const marketplaceApi = read('api/marketplace.api.ts');
    assert.match(marketplaceApi, /uploadProviderDocumentAsset/);
    assert.match(marketplaceApi, /providerDocumentUploadUrl/);
    assert.match(marketplaceApi, /providerDocumentUploadConfirm/);
    assert.match(marketplaceApi, /getDocumentDownloadUrl:/);
    assert.match(marketplaceApi, /providerDocumentDownloadUrl\(id\)/);

    const kycCard = read('components/marketplace/provider/ProviderKycDocumentsCard.tsx');
    assert.match(kycCard, /onUploadAsset\(\{/);
    assert.match(kycCard, /onGetDocumentDownloadUrl\(doc\.id\)/);
    assert.doesNotMatch(kycCard, /fileSize\s*>\s*0\s*\?\s*asset\.fileSize\s*:\s*1/);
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
