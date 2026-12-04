import {describe, expect, it, vi} from 'vitest';
import {adminI18nService, fetchPublicLocaleBundle, switchPublicLocale} from '@/api/i18n.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/i18n.api', () => {
    it('fetches and switches public locale bundles, resolving to null on network/HTTP failure', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(json({locale: 'en', messages: {}}))
            .mockResolvedValueOnce(json({locale: 'ja', messages: {}}))
            .mockResolvedValueOnce(json({message: 'error'}, 500))
            .mockRejectedValueOnce(new Error('offline'));
        vi.stubGlobal('fetch', fetchMock);

        await expect(fetchPublicLocaleBundle('en')).resolves.toEqual({locale: 'en', messages: {}});
        await expect(switchPublicLocale('ja')).resolves.toEqual({locale: 'ja', messages: {}});
        await expect(fetchPublicLocaleBundle('vi')).resolves.toBeNull();
        await expect(switchPublicLocale('vi')).resolves.toBeNull();

        expect(String(fetchMock.mock.calls[0][0])).toBe('http://localhost:8080/api/v1/public/i18n/en');
        expect(String(fetchMock.mock.calls[1][0])).toBe('http://localhost:8080/api/v1/public/i18n/switch');
        expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({locale: 'ja'});
    });

    it('routes adminI18nService list, namespaces, upsert, and deleteById', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return init.method === 'DELETE' ? new Response(null, {status: 204}) : json({ok: true});
        }));

        await adminI18nService.list({namespace: 'ops', keyword: 'pin', page: 2, size: 50});
        await adminI18nService.list({});
        await adminI18nService.namespaces();
        await adminI18nService.upsert({key: 'ops.title', locale: 'vi', value: 'Vận hành'} as never);
        await adminI18nService.deleteById(12);

        expect(calls[0].url).toBe('http://localhost:8080/api/v1/admin/i18n?namespace=ops&keyword=pin&page=2&size=50');
        expect(calls[1].url).toBe('http://localhost:8080/api/v1/admin/i18n?page=0&size=25');
        expect(calls[2]).toEqual({url: 'http://localhost:8080/api/v1/admin/i18n/namespaces', method: 'GET', body: undefined});
        expect(calls[3]).toEqual({url: 'http://localhost:8080/api/v1/admin/i18n', method: 'PUT', body: {key: 'ops.title', locale: 'vi', value: 'Vận hành'}});
        expect(calls[4]).toEqual({url: 'http://localhost:8080/api/v1/admin/i18n/12', method: 'DELETE', body: undefined});
    });
});
