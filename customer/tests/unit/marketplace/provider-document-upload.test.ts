// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {getProviderDocumentDownloadUrl, uploadProviderDocumentFile} from '@/api/provider-documents.api';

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

    it('does not confirm when the storage PUT fails, and surfaces the HTTP status', async () => {
        const calls = stubNetwork({putStatus: 403});

        await expect(uploadProviderDocumentFile(photo())).rejects.toThrow('403');
        expect(calls.some(c => c.url.includes('upload-confirm'))).toBe(false);
    });

    it('asks the API for a fresh signed download URL each time a document is opened', async () => {
        const calls = stubNetwork();
        await expect(getProviderDocumentDownloadUrl(7)).resolves.toEqual({mediaId: 42, url: 'https://r2.example.com/fresh'});
        expect(calls[0].url).toMatch(/\/7\/download-url$/);
    });
});
