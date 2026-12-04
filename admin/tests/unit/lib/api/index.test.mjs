import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as api from '@/lib/api';
import {API_ROUTES} from '@/lib/api/routes';

test('apiClient.getBlob authenticates, refreshes expired sessions on 401, and returns PDF Blob', async () => {
    const original = {fetch: globalThis.fetch, window: globalThis.window, localStorage: globalThis.localStorage};
    const storage = new Map();
    globalThis.localStorage = {
        getItem: k => storage.get(k) ?? null,
        setItem: (k, v) => storage.set(k, v),
        removeItem: k => storage.delete(k),
    };
    globalThis.window = Object.assign(new EventTarget(), {localStorage: globalThis.localStorage});
    api.setAuthSession({accessToken: 'expired-token', refreshToken: 'refresh-1', user: {id: 7}});

    try {
        let refreshes = 0;
        const pdfPayload = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF';
        globalThis.fetch = async (url, options) => {
            if (url.endsWith('/api/v1/auth/refresh')) {
                refreshes += 1;
                return Response.json({accessToken: 'fresh-token', refreshToken: 'refresh-2', user: {id: 7}});
            }
            const auth = new Headers(options.headers).get('authorization');
            if (auth !== 'Bearer fresh-token') {
                return Response.json({message: 'Unauthorized'}, {status: 401});
            }
            return new Response(pdfPayload, {
                status: 200,
                headers: {'Content-Type': 'application/pdf'},
            });
        };

        const blob = await api.apiClient.getBlob(API_ROUTES.billing.invoiceReceipt(77));
        assert.equal(refreshes, 1);
        assert.equal(await blob.text(), pdfPayload);
    } finally {
        Object.assign(globalThis, original);
    }
});
