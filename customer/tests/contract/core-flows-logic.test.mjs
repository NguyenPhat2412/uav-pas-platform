import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFile} from 'node:fs/promises';

const TS_OPTIONS = {
    compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
    },
};

async function toModuleUrl(relPath, replacements = []) {
    let source = await readFile(new URL(relPath, import.meta.url), 'utf8');
    for (const [pattern, replacement] of replacements) {
        source = source.replace(pattern, replacement);
    }
    const compiled = ts.transpileModule(source, TS_OPTIONS).outputText;
    return `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`;
}

const routesUrl = await toModuleUrl('../../src/lib/api/routes.ts');
const messagesUrl = await toModuleUrl('../../src/lib/api/messages.ts');
const apiLibUrl = await toModuleUrl('../../src/lib/api/index.ts', [
    [/(['"])@\/lib\/api\/routes\1/, `'${routesUrl}'`],
    [/(['"])@\/lib\/api\/messages\1/, `'${messagesUrl}'`],
]);
const providerDocsUrl = await toModuleUrl('../../src/api/provider-documents.api.ts', [
    [/(['"])@\/lib\/api\1/, `'${apiLibUrl}'`],
]);
const formatUrl = await toModuleUrl('../../src/lib/format.ts');
const missionFormUrl = await toModuleUrl('../../src/forms/mission-form.ts', [
    [/(['"])@\/lib\/format\1/, `'${formatUrl}'`],
]);
const marketplaceFormsUrl = await toModuleUrl('../../src/forms/marketplace-forms.ts');
const invoicePrintUrl = await toModuleUrl('../../src/utils/invoice-print.ts');
const vietqrUrl = await toModuleUrl('../../src/utils/vietqr.ts');

const {uploadProviderDocumentFile, getProviderDocumentDownloadUrl} = await import(providerDocsUrl);
const {flightPlanComplete, missionCreatePayload, missionDraftUpdatePayload, missionFormError} = await import(missionFormUrl);
const {estimateBookingSubtotal, formatVndCompact} = await import(marketplaceFormsUrl);
const {buildInvoiceSupportPrompt, printInvoice} = await import(invoicePrintUrl);
const {calculateCrc16Ccitt, generateVietQrPayload} = await import(vietqrUrl);

function installBrowserGlobals() {
    const store = new Map();
    globalThis.localStorage = {
        getItem: k => store.get(k) ?? null,
        setItem: (k, v) => store.set(k, v),
        removeItem: k => store.delete(k),
    };
    globalThis.window = Object.assign(new EventTarget(), {
        localStorage: globalThis.localStorage,
        location: {origin: 'http://localhost:3100', pathname: '/'},
    });
    globalThis.document = {cookie: ''};
}

const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json'},
});

test('KYC upload runs upload-url -> presigned PUT (with If-None-Match) -> upload-confirm in exact order', async () => {
    installBrowserGlobals();
    const calls = [];
    globalThis.fetch = async (url, options = {}) => {
        const method = options.method || 'GET';
        calls.push({url: String(url), method, headers: new Headers(options.headers), body: options.body});
        if (String(url).endsWith('/api/v1/marketplace/provider/documents/upload-url')) {
            return jsonResponse({mediaId: 77, url: 'https://storage.example.test/presigned/doc-77?sig=abc'});
        }
        if (String(url).startsWith('https://storage.example.test/presigned/doc-77')) {
            return new Response(null, {status: 200});
        }
        if (String(url).endsWith('/api/v1/marketplace/provider/documents/upload-confirm/77')) {
            return jsonResponse({ok: true});
        }
        throw new Error(`Unexpected fetch: ${method} ${url}`);
    };

    const pdfFile = new File(['%PDF-1.7'], 'license.pdf', {type: 'application/pdf'});
    const result = await uploadProviderDocumentFile(pdfFile);

    assert.deepEqual(result, {mediaId: 77});
    assert.equal(calls.length, 3);
    assert.equal(calls[0].method, 'POST');
    assert.match(calls[0].url, /\/api\/v1\/marketplace\/provider\/documents\/upload-url$/);
    assert.deepEqual(JSON.parse(calls[0].body), {
        originalName: 'license.pdf',
        contentType: 'application/pdf',
        size: pdfFile.size,
        type: 'DOCUMENT',
    });

    assert.equal(calls[1].method, 'PUT');
    assert.equal(calls[1].url, 'https://storage.example.test/presigned/doc-77?sig=abc');
    assert.equal(calls[1].headers.get('Content-Type'), 'application/pdf');
    assert.equal(calls[1].headers.get('If-None-Match'), '*');

    assert.equal(calls[2].method, 'POST');
    assert.match(calls[2].url, /\/api\/v1\/marketplace\/provider\/documents\/upload-confirm\/77$/);
});

test('KYC upload aborts and never calls upload-confirm when presigned PUT fails', async () => {
    installBrowserGlobals();
    const calls = [];
    globalThis.fetch = async (url, options = {}) => {
        const method = options.method || 'GET';
        calls.push({url: String(url), method});
        if (String(url).endsWith('/api/v1/marketplace/provider/documents/upload-url')) {
            return jsonResponse({mediaId: 99, url: 'https://storage.example.test/presigned/doc-99'});
        }
        if (String(url).startsWith('https://storage.example.test/presigned/doc-99')) {
            return new Response('Storage error', {status: 503});
        }
        throw new Error(`upload-confirm must not be called after PUT failure, got: ${method} ${url}`);
    };

    const imageFile = new File(['img-bytes'], 'id-card.png', {type: 'image/png'});
    await assert.rejects(
        () => uploadProviderDocumentFile(imageFile),
        err => err instanceof Error && err.message.includes('503'),
    );

    assert.equal(calls.length, 2);
    assert.equal(calls.some(c => c.url.includes('upload-confirm')), false);
});

test('KYC download URL fetches fresh signed link for document id', async () => {
    installBrowserGlobals();
    let requestedUrl = '';
    globalThis.fetch = async url => {
        requestedUrl = String(url);
        return jsonResponse({mediaId: 42, url: 'https://storage.example.test/download/42?sig=xyz'});
    };

    const res = await getProviderDocumentDownloadUrl(42);
    assert.match(requestedUrl, /\/api\/v1\/marketplace\/provider\/documents\/42\/download-url$/);
    assert.deepEqual(res, {mediaId: 42, url: 'https://storage.example.test/download/42?sig=xyz'});
});

test('Billing checkout calculates booking subtotal, formats VND, builds VietQR payload and renders VAT invoice safely', () => {
    assert.equal(estimateBookingSubtotal(1_500_000, 3, 1), 4_500_000);
    assert.equal(estimateBookingSubtotal(1_500_000, 0.2, 2), 3_000_000);
    assert.equal(estimateBookingSubtotal(1_500_000, Number.NaN, 1), 1_500_000);
    assert.equal(estimateBookingSubtotal(1_000_001, 0.5, 0.5), 500_001);

    assert.equal(formatVndCompact(null), 'Liên hệ');
    assert.equal(formatVndCompact(undefined), 'Liên hệ');
    assert.equal(formatVndCompact(Number.NaN), 'Liên hệ');
    assert.match(formatVndCompact(2_750_000), /2[.,]750[.,]000 ₫/);

    const qr = generateVietQrPayload({
        bankBin: '970436',
        accountNumber: '0123456789',
        amount: 2_750_000.4,
        memo: 'INV-2026#001 <test> extra long memo text',
    });
    assert.ok(qr.includes('5303704'), 'Currency must be VND (704)');
    assert.ok(qr.includes('54072750000'), 'Amount tag 54 must encode rounded integer VND');
    assert.equal(qr.slice(-4), calculateCrc16Ccitt(qr.slice(0, -4)), 'CRC-16/CCITT checksum must match payload');

    const promptConfigured = buildInvoiceSupportPrompt('INV-100', '1.100.000 ₫', true);
    assert.match(promptConfigured, /INV-100/);
    assert.match(promptConfigured, /1\.100\.000 ₫/);
    const promptUnconfigured = buildInvoiceSupportPrompt('INV-100', '1.100.000 ₫', false);
    assert.match(promptUnconfigured, /hướng dẫn chuyển khoản/);

    let writtenHtml = '';
    let closed = false;
    let blockedCount = 0;
    globalThis.window = {open: () => null};
    const sampleInvoice = {
        invoiceCode: 'INV-2026-009',
        status: 'PENDING',
        issuedAt: '2026-05-01T00:00:00Z',
        dueDate: '2026-05-08T00:00:00Z',
        itemName: 'Gói <Pro> & "Survey"',
        subtotal: 1_000_000,
        vat: 100_000,
        vatRate: 0.1,
        total: 1_100_000,
        bankBin: '970436',
        bankName: 'Vietcombank',
        accountName: 'UAV PAS',
        accountNumber: '0123456789',
        transferContent: 'UAVPAS INV009',
        qrPayload: qr,
    };
    const labels = {
        title: 'Hóa đơn',
        issued: 'Ngày phát hành',
        due: 'Hạn thanh toán',
        item: 'Dịch vụ',
        serviceFee: 'Tạm tính',
        vat: 'VAT (10%)',
        total: 'Tổng cộng',
        bank: 'Ngân hàng',
        accountName: 'Chủ tài khoản',
        accountNumber: 'Số tài khoản',
        content: 'Nội dung',
    };

    printInvoice(sampleInvoice, labels, n => `${n} VND`, v => v ?? '—', () => blockedCount++);
    assert.equal(blockedCount, 1);

    globalThis.window = {
        open: () => ({
            document: {
                write: html => {
                    writtenHtml += html;
                },
                close: () => {
                    closed = true;
                },
            },
        }),
    };
    printInvoice(sampleInvoice, labels, n => `${n} VND`, v => v ?? '—');
    assert.equal(closed, true);
    assert.ok(writtenHtml.includes('1000000 VND'));
    assert.ok(writtenHtml.includes('100000 VND'));
    assert.ok(writtenHtml.includes('1100000 VND'));
    assert.ok(writtenHtml.includes('Gói &lt;Pro&gt; &amp; &quot;Survey&quot;'), 'HTML special characters must be escaped');
});

test('Mission creation validates flight plan geometry, builds create/draft payloads, and sanitizes validation errors', () => {
    assert.equal(flightPlanComplete({areaType: 'POLYGON', vertices: [{lat: 21, lng: 105}, {lat: 21.1, lng: 105}]}), false);
    assert.equal(flightPlanComplete({
        areaType: 'POLYGON',
        vertices: [{lat: 21, lng: 105}, {lat: 21.1, lng: 105}, {lat: 21.1, lng: 105.1}],
    }), true);

    assert.equal(flightPlanComplete({areaType: 'CIRCLE', vertices: [{lat: 21, lng: 105}], radiusMeters: 0}), false);
    assert.equal(flightPlanComplete({areaType: 'CIRCLE', vertices: [], radiusMeters: 200}), false);
    assert.equal(flightPlanComplete({areaType: 'CIRCLE', vertices: [{lat: 21, lng: 105}], radiusMeters: 200}), true);

    assert.equal(flightPlanComplete({areaType: 'POINT', vertices: [], takeoffLatitude: 0, takeoffLongitude: 0}), true);
    assert.equal(flightPlanComplete({areaType: 'POINT', vertices: [], takeoffLatitude: 21, takeoffLongitude: null}), false);

    const baseForm = {
        missionType: 'AREA_INSPECTION',
        serviceId: 12,
        title: '  Khảo sát điện mặt trời  ',
        description: 'Kiểm tra tấm pin',
        requestedDate: '2026-06-15',
        startTime: '2026-06-15T08:00',
        expectedEndTime: '2026-06-15T10:00',
        locationName: '  Ninh Thuận  ',
        latitude: 11.564,
        longitude: 108.988,
        listingId: 55,
        bookingUnits: 4,
        openRfq: true,
    };
    const created = missionCreatePayload(baseForm);
    assert.equal(created.title, 'Khảo sát điện mặt trời');
    assert.equal(created.locationName, 'Ninh Thuận');
    assert.equal(created.priority, 'NORMAL');
    assert.equal(created.listingId, 55);
    assert.equal(created.bookingUnits, 4);
    assert.equal(created.openRfq, true);
    assert.equal('flightPlan' in created, false);

    assert.throws(() => missionDraftUpdatePayload(baseForm, -1));
    assert.throws(() => missionDraftUpdatePayload(baseForm, 1.5));
    assert.throws(() => missionDraftUpdatePayload(baseForm, Number.NaN));
    assert.equal(missionDraftUpdatePayload(baseForm, 0).expectedVersion, 0);
    assert.equal(missionDraftUpdatePayload(baseForm, 3).expectedVersion, 3);

    assert.match(missionFormError({code: 'AIRSPACE_PROHIBITED_ZONE'}), /vùng cấm bay/i);
    assert.equal(
        missionFormError({status: 400, fields: {title: 'Tiêu đề quá ngắn'}}),
        'Tiêu đề quá ngắn',
    );
    assert.doesNotMatch(
        missionFormError({status: 400, message: 'org.hibernate.exception.SQLGrammarException: SELECT *'}),
        /SQL|hibernate/i,
    );
});
