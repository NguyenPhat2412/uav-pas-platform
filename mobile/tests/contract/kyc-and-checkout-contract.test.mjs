import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const src = new URL('../../src/', import.meta.url).pathname;
const read = rel => readFileSync(`${src}${rel}`, 'utf8');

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
    assert.match(marketplaceApi, /discardDocumentUpload:/);
    assert.match(marketplaceApi, /providerDocumentUploadByMediaId\(mediaId\)/);

    const kycRow = read('components/marketplace/provider/ProviderKycTypeRow.tsx');
    const kycDoc = read('components/marketplace/provider/ProviderKycDocumentRow.tsx');
    const picker = read('components/marketplace/provider/kycFilePicker.ts');
    const screen = read('components/marketplace/provider/ProviderOnboardingScreen.tsx');
    // A file is required by the backend (DOCUMENT_FILE_REQUIRED): upload, then create the document from its mediaId.
    assert.match(kycRow, /actions\.onUploadAsset\(file\)\)\.mediaId/);
    assert.match(kycRow, /title:\s*label/);
    assert.match(kycRow, /mediaAssetId:\s*mediaId/);
    assert.match(kycRow, /onDiscardUpload\?\.\(mediaId\)/);
    assert.match(kycRow, /extractActionableError/);
    for (const source of [kycRow, read('components/marketplace/provider/ProviderKycDocumentsCard.tsx'), screen]) {
        assert.doesNotMatch(source, /fileUrl|docUrl|https:\/\/\.\.\./, 'KYC upload must not offer a link field');
    }
    assert.match(kycDoc, /onGetDocumentDownloadUrl\(doc\.id\)/);
    assert.match(picker, /Keyboard\.dismiss\(\)/);
    assert.match(picker, /KYC_MAX_BYTES/);
    assert.match(picker, /UIImagePickerPreferredAssetRepresentationMode\.Compatible/);
    assert.doesNotMatch(picker, /fileSize\s*>\s*0\s*\?\s*asset\.fileSize\s*:\s*1/);
    assert.match(screen, /mutations\.addDocument\.mutateAsync/);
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

    const customerApiSource = readFileSync(new URL('../../src/api/customer-billing.api.ts', import.meta.url), 'utf8');
    assert.match(customerApiSource, /receiptDataUri:/);
    assert.match(customerApiSource, /sendInvoiceEmail:/);
    assert.doesNotMatch(customerApiSource, /confirmPayment/, 'customer mobile app must never call admin-only confirmPayment');

    const hookSource = readFileSync(new URL('../../src/hooks/useCustomerBilling.ts', import.meta.url), 'utf8');
    assert.match(hookSource, /refetchInterval:.*status === 'PENDING' \? 5000 : false/);
    assert.match(hookSource, /downloadReceipt:/);
    assert.match(hookSource, /sendEmail:/);

    const screenSource = readFileSync(new URL('../../src/components/billing/InvoicePaymentScreen.tsx', import.meta.url), 'utf8');
    assert.match(screenSource, /Share\.share\(/);
    assert.match(screenSource, /mobile\.billing\.checkStatus/);
    assert.match(screenSource, /mobile\.billing\.shareReceiptPdf/);
    assert.match(screenSource, /mobile\.billing\.sendInvoiceEmail/);
    assert.match(screenSource, /mobile\.billing\.lastEmailedTo/);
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
