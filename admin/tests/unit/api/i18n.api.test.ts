import {afterEach, describe, expect, it, vi} from 'vitest';
import {adminI18nService, fetchPublicLocaleBundle, switchPublicLocale} from '@/api/i18n.api';

describe('api/i18n.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('returns null on failure for public locale endpoints while forwarding payloads on success', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn()
                .mockResolvedValueOnce(Response.json({locale: 'en', messages: {hello: 'Hello'}}))
                .mockResolvedValueOnce(Response.json({message: 'Unavailable'}, {status: 503}))
                .mockResolvedValueOnce(Response.json({locale: 'ja', messages: {}}))
                .mockRejectedValueOnce(new TypeError('offline')),
        );

        expect(await fetchPublicLocaleBundle('en')).toEqual({locale: 'en', messages: {hello: 'Hello'}});
        expect(await fetchPublicLocaleBundle('vi')).toBeNull();
        expect(await switchPublicLocale('ja')).toEqual({locale: 'ja', messages: {}});
        expect(await switchPublicLocale('en')).toBeNull();
    });

    it('handles admin i18n list defaults, both array and object namespaces shapes, upsert, and delete', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        let nsCall = 0;
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                if (url.endsWith('/namespaces')) {
                    nsCall += 1;
                    return Response.json(nsCall === 1 ? ['common', 'auth'] : {namespaces: ['billing']});
                }
                return Response.json({id: 1});
            }),
        );

        await adminI18nService.list({namespace: 'common', keyword: 'save', page: 2, size: 50});
        await adminI18nService.list({});
        expect(await adminI18nService.namespaces()).toEqual(['common', 'auth']);
        expect(await adminI18nService.namespaces()).toEqual(['billing']);
        await adminI18nService.upsert({namespace: 'common', key: 'save', locale: 'vi', value: 'Lưu'} as never);
        await adminI18nService.deleteById(9);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/admin/i18n?namespace=common&keyword=save&page=2&size=50',
            'GET /api/v1/admin/i18n?page=0&size=25',
            'GET /api/v1/admin/i18n/namespaces',
            'GET /api/v1/admin/i18n/namespaces',
            'PUT /api/v1/admin/i18n',
            'DELETE /api/v1/admin/i18n/9',
        ]);
    });
});
