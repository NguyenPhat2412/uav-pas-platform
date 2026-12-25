// @vitest-environment jsdom
import assert from 'node:assert/strict';
import {beforeEach, describe, expect, it, test, vi} from 'vitest';
import {
    discardProviderDocumentUpload,
    getProviderDocumentDownloadUrl,
    uploadProviderDocumentFile,
} from '@/api/provider-documents.api';

const API = 'http://localhost:8080';
const SIGNED_PUT = 'https://r2.example.com/kyc/abc.jpg?X-Amz-Signature=xyz';

type Call = {url: string; init: RequestInit};

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

/** Fake network: answers the three KYC steps and records every request in order. */
function stubNetwork({putStatus = 200}: {putStatus?: number} = {}) {
    const calls: Call[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
        const url = String(input);
        calls.push({url, init});
        if (url.endsWith('/provider/documents/upload-url')) return json({mediaId: 42, url: SIGNED_PUT});
        if (url === SIGNED_PUT) return new Response(null, {status: putStatus});
        if (url.includes('/upload-confirm/')) return new Response(null, {status: 204});
        if (url.includes('/download-url')) return json({mediaId: 42, url: 'https://r2.example.com/fresh'});
        return new Response('unexpected request', {status: 500});
    }));
    return calls;
}

const photo = () => new File([new Uint8Array(2048)], 'giay-phep.jpg', {type: 'image/jpeg'});

describe('KYC document upload (signed URL -> PUT -> confirm)', () => {
    beforeEach(() => {
        document.cookie = 'XSRF-TOKEN=csrf-123';
    });

    it('registers the real file size and type, uploads, then confirms the same media id', async () => {
        const calls = stubNetwork();

        await expect(uploadProviderDocumentFile(photo())).resolves.toEqual({mediaId: 42});

        expect(calls.map(c => c.url)).toEqual([
            `${API}/api/v1/marketplace/provider/documents/upload-url`,
            SIGNED_PUT,
            `${API}/api/v1/marketplace/provider/documents/upload-confirm/42`,
        ]);
        // The server compares this size with the stored object on confirm (409 if they differ).
        expect(JSON.parse(String(calls[0].init.body))).toEqual({
            originalName: 'giay-phep.jpg',
            contentType: 'image/jpeg',
            size: 2048,
            type: 'IMAGE',
        });
    });

    it('sends PDFs as DOCUMENT', async () => {
        const calls = stubNetwork();
        await uploadProviderDocumentFile(new File(['%PDF-1.4'], 'cv.pdf', {type: 'application/pdf'}));
        expect(JSON.parse(String(calls[0].init.body)).type).toBe('DOCUMENT');
    });

    it('PUTs to storage without cookies or the CSRF/API headers, so the signature stays valid', async () => {
        const calls = stubNetwork();
        await uploadProviderDocumentFile(photo());

        const put = calls[1].init;
        expect(put.method).toBe('PUT');
        expect(put.credentials).toBe('omit');
        const headers = new Headers(put.headers);
        expect(headers.get('If-None-Match')).toBe('*');
        expect(headers.get('Content-Type')).toBe('image/jpeg');
        expect(headers.get('x-xsrf-token')).toBeNull();
        expect(headers.get('authorization')).toBeNull();
    });

    it('does not confirm when the storage PUT fails, and says so without an HTTP status', async () => {
        const calls = stubNetwork({putStatus: 403});

        await expect(uploadProviderDocumentFile(photo())).rejects.toThrow(/^Tải tệp lên kho lưu trữ thất bại\. Bạn thử tải lại/);
        expect(calls.some(c => c.url.includes('upload-confirm'))).toBe(false);
    });

    it('asks the API for a fresh signed download URL each time a document is opened', async () => {
        const calls = stubNetwork();
        await expect(getProviderDocumentDownloadUrl(7)).resolves.toEqual({mediaId: 42, url: 'https://r2.example.com/fresh'});
        expect(calls[0].url).toMatch(/\/7\/download-url$/);
    });
});

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json'},
});

test('KYC upload runs upload-url -> presigned PUT (with If-None-Match) -> upload-confirm in exact order', async () => {
    const calls: Array<{url: string; method: string; headers: Headers; body: string}> = [];
    vi.stubGlobal('fetch', async (url: RequestInfo | URL, options: RequestInit = {}) => {
        const method = options.method || 'GET';
        calls.push({url: String(url), method, headers: new Headers(options.headers), body: String(options.body ?? '')});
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
    });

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
    const calls: Array<{url: string; method: string}> = [];
    vi.stubGlobal('fetch', async (url: RequestInfo | URL, options: RequestInit = {}) => {
        const method = options.method || 'GET';
        calls.push({url: String(url), method});
        if (String(url).endsWith('/api/v1/marketplace/provider/documents/upload-url')) {
            return jsonResponse({mediaId: 99, url: 'https://storage.example.test/presigned/doc-99'});
        }
        if (String(url).startsWith('https://storage.example.test/presigned/doc-99')) {
            return new Response('Storage error', {status: 503});
        }
        throw new Error(`upload-confirm must not be called after PUT failure, got: ${method} ${url}`);
    });

    const imageFile = new File(['img-bytes'], 'id-card.png', {type: 'image/png'});
    await assert.rejects(
        () => uploadProviderDocumentFile(imageFile),
        err => err instanceof Error && err.message.startsWith('Tải tệp lên kho lưu trữ thất bại'),
    );

    assert.equal(calls.length, 2);
    assert.equal(calls.some(c => c.url.includes('upload-confirm')), false);
});

test('KYC download URL fetches fresh signed link for document id', async () => {
    let requestedUrl = '';
    vi.stubGlobal('fetch', async (url: RequestInfo | URL) => {
        requestedUrl = String(url);
        return jsonResponse({mediaId: 42, url: 'https://storage.example.test/download/42?sig=xyz'});
    });

    const res = await getProviderDocumentDownloadUrl(42);
    assert.match(requestedUrl, /\/api\/v1\/marketplace\/provider\/documents\/42\/download-url$/);
    assert.deepEqual(res, {mediaId: 42, url: 'https://storage.example.test/download/42?sig=xyz'});
});

test('KYC discard upload calls DELETE /documents/uploads/{mediaId} to prevent orphan files in storage', async () => {
    let requestedUrl = '';
    let requestedMethod = '';
    vi.stubGlobal('fetch', async (url: RequestInfo | URL, init: RequestInit = {}) => {
        requestedUrl = String(url);
        requestedMethod = init.method || 'GET';
        return new Response(null, {status: 204});
    });

    await discardProviderDocumentUpload(88);
    assert.equal(requestedMethod, 'DELETE');
    assert.match(requestedUrl, /\/api\/v1\/marketplace\/provider\/documents\/uploads\/88$/);
});
