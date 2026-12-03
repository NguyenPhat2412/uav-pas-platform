import {
    api,
    assert,
    check,
    errors,
    finish,
    fixture,
    launch,
    origin,
    pageFor,
    secretValues,
} from './common.mjs';

function syntheticKycPdf() {
    const objects = [
        '<</Type /Catalog /Pages 2 0 R>>',
        '<</Type /Pages /Kids [3 0 R] /Count 1>>',
        '<</Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R>>',
        '<</Length 0>>\nstream\n\nendstream',
    ];
    let text = '%PDF-1.4\n';
    const offsets = [0];
    for (const [index, body] of objects.entries()) {
        offsets.push(Buffer.byteLength(text));
        text += `${index + 1} 0 obj\n${body}\nendobj\n`;
    }
    const xref = Buffer.byteLength(text);
    text +=
        'xref\n0 5\n0000000000 65535 f \n' +
        offsets
            .slice(1)
            .map(n => String(n).padStart(10, '0') + ' 00000 n \n')
            .join('') +
        `trailer\n<</Size 5 /Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(text);
}

const kycPdf = syntheticKycPdf();
const stamp = Date.now();
let browser;
let error;
let customer;

try {
    browser = await launch();

    await check('Flow 1: Customer Projects & Mission creation portal flow', async () => {
        customer = await pageFor(browser, 'customer:projects', 'customer', 'customer', '/projects');
        assert.equal(
            await customer.page.getByText(/Application error:|Unhandled Runtime Error/).count(),
            0,
        );

        const createdProject = await api(
            customer.token,
            'POST',
            '/api/v1/projects',
            {
                name: `E2E Critical Project ${stamp}`,
                description: 'Automated critical flow verification project',
                locationName: 'Hà Nội',
                latitude: 21.0285,
                longitude: 105.8542,
                areaHectares: 12.5,
            },
            201,
        );
        assert.ok(createdProject.id, 'expected created project id');

        await customer.page.goto(`${origin('customer')}/missions`);
        await customer.page.waitForLoadState('domcontentloaded');
        assert.equal(
            await customer.page.getByText(/Application error:|Unhandled Runtime Error/).count(),
            0,
        );
        return {projectId: createdProject.id};
    });

    await check('Flow 2: Customer VietQR Billing & Invoice receipt flow', async () => {
        await customer.page.goto(`${origin('customer')}/billing`);
        await customer.page.waitForLoadState('domcontentloaded');
        assert.equal(
            await customer.page.getByText(/Application error:|Unhandled Runtime Error/).count(),
            0,
        );

        const plans = await api(customer.token, 'GET', '/api/v1/billing/plans');
        assert.ok(Array.isArray(plans), 'expected billing plans array');

        const invoicesPage = await api(
            customer.token,
            'GET',
            '/api/v1/billing/invoices?page=0&size=10',
        );
        const invoices = Array.isArray(invoicesPage?.content) ? invoicesPage.content : [];
        let inspectedInvoiceId = null;
        if (invoices.length > 0) {
            inspectedInvoiceId = invoices[0].id;
            const instructions = await api(
                customer.token,
                'GET',
                `/api/v1/billing/invoices/${inspectedInvoiceId}/bank-transfer`,
            );
            assert.ok(instructions.invoiceCode, 'expected invoiceCode in VietQR instructions');
            assert.ok(instructions.transferContent, 'expected transferContent in VietQR instructions');
        }
        return {planCount: plans.length, inspectedInvoiceId};
    });

    await check('Flow 3: Private Provider KYC presigned upload, confirm & private storage guard', async () => {
        const signed = await api(
            customer.token,
            'POST',
            '/api/v1/marketplace/provider/documents/upload-url',
            {
                originalName: `kyc-license-${stamp}.pdf`,
                contentType: 'application/pdf',
                size: kycPdf.length,
                type: 'DOCUMENT',
            },
            200,
        );
        assert.ok(signed.mediaId, 'expected presigned KYC mediaId');
        assert.ok(signed.url, 'expected presigned KYC upload url');
        secretValues.add(signed.url);

        const putRes = await fetch(signed.url, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/pdf',
                'If-None-Match': '*',
            },
            body: kycPdf,
        });
        assert.equal(putRes.status, 200, `expected presigned PUT 200, got ${putRes.status}`);

        const confirmed = await api(
            customer.token,
            'POST',
            `/api/v1/marketplace/provider/documents/${signed.mediaId}/upload-confirm`,
        );
        assert.equal(confirmed.id, signed.mediaId);

        // Anonymous download of private KYC asset must be rejected.
        const anonRes = await fetch(
            `${fixture.base}/api/v1/media/${signed.mediaId}/download-url`,
        );
        assert.ok(
            anonRes.status === 401 || anonRes.status === 403,
            `expected anonymous private KYC download-url rejected, got ${anonRes.status}`,
        );

        const signedDownload = await api(
            customer.token,
            'GET',
            `/api/v1/media/${signed.mediaId}/download-url`,
        );
        assert.ok(signedDownload.url, 'expected signed download url for KYC owner');
        secretValues.add(signedDownload.url);
        return {mediaId: signed.mediaId};
    });

    assert.equal(errors.length, 0, `unexpected page errors: ${errors.length}`);
} catch (caught) {
    error = caught;
} finally {
    if (browser) await browser.close();
    await finish('critical-flows', error);
    if (error) process.exit(1);
}
