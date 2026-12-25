// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {
    discardProviderDocumentUpload,
    getProviderDocumentDownloadUrl,
    uploadProviderDocumentFile,
} from '@/api/provider-documents.api';

const SIGNED_PUT = 'https://r2.example.com/kyc/doc-42.pdf?X-Amz-Signature=xyz';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/provider-documents.api', () => {
    beforeEach(() => {
        document.cookie = 'XSRF-TOKEN=csrf-secret-ops; path=/';
    });

    it('runs 3-step KYC upload (upload-url -> presigned PUT omitting cookies/CSRF -> confirm) for PDF and image files', async () => {
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({url, init});
            if (url.endsWith('/provider/documents/upload-url')) return json({mediaId: 42, url: SIGNED_PUT});
            if (url === SIGNED_PUT) return new Response(null, {status: 200});
            if (url.endsWith('/upload-confirm/42')) return new Response(null, {status: 204});
            return new Response('unexpected', {status: 500});
        }));

        const pdf = new File([new Uint8Array(512)], 'permit.pdf', {type: 'application/pdf'});
        await expect(uploadProviderDocumentFile(pdf)).resolves.toEqual({mediaId: 42});

        expect(calls.map(c => c.url)).toEqual([
            'http://localhost:8080/api/v1/marketplace/provider/documents/upload-url',
            SIGNED_PUT,
            'http://localhost:8080/api/v1/marketplace/provider/documents/upload-confirm/42',
        ]);
        expect(JSON.parse(String(calls[0].init.body))).toEqual({
            originalName: 'permit.pdf',
            contentType: 'application/pdf',
            size: 512,
            type: 'DOCUMENT',
        });

        // Storage PUT must never send API cookies or CSRF header
        const putInit = calls[1].init;
        expect(putInit.method).toBe('PUT');
        expect(putInit.credentials).toBe('omit');
        const putHeaders = new Headers(putInit.headers);
        expect(putHeaders.get('If-None-Match')).toBe('*');
        expect(putHeaders.get('Content-Type')).toBe('application/pdf');
        expect(putHeaders.get('x-xsrf-token')).toBeNull();
    });

    it('does not confirm when presigned PUT fails and supports download URL + orphan discard', async () => {
        const calls: Array<{url: string; method: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({url, method: init.method ?? 'GET'});
            if (url.endsWith('/upload-url')) return json({mediaId: 99, url: SIGNED_PUT});
            if (url === SIGNED_PUT) return new Response('denied', {status: 403});
            if (url.endsWith('/download-url')) return json({mediaId: 7, url: 'https://r2.example.com/fresh'});
            if (init.method === 'DELETE') return new Response(null, {status: 204});
            return new Response('err', {status: 500});
        }));

        const img = new File([new Uint8Array(128)], 'id.jpg', {type: 'image/jpeg'});
        await expect(uploadProviderDocumentFile(img)).rejects.toThrow('Tải tệp lên kho lưu trữ thất bại');
        expect(calls.some(c => c.url.includes('upload-confirm'))).toBe(false);

        await expect(getProviderDocumentDownloadUrl(7)).resolves.toEqual({mediaId: 7, url: 'https://r2.example.com/fresh'});
        await discardProviderDocumentUpload(99);
        expect(calls[calls.length - 1]).toEqual({
            url: 'http://localhost:8080/api/v1/marketplace/provider/documents/uploads/99',
            method: 'DELETE',
        });
    });
});
