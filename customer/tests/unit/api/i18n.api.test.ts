// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {adminI18nService, fetchPublicLocaleBundle, switchPublicLocale} from '@/api/i18n.api';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('i18n.api', () => {
    it('fetchPublicLocaleBundle and switchPublicLocale return data on 200 and null on failure', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({locale: 'en', messages: {}})));
        expect(await fetchPublicLocaleBundle('en')).toEqual({locale: 'en', messages: {}});
        expect(await switchPublicLocale('ja')).toEqual({locale: 'en', messages: {}});

        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'down'}, 503)));
        expect(await fetchPublicLocaleBundle('en')).toBeNull();
        expect(await switchPublicLocale('ja')).toBeNull();
    });

    it('adminI18nService builds filtered list query and wires namespaces, upsert, and deleteById', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({method: init.method ?? 'GET', path: u.pathname + u.search});
            return json({});
        }));

        await adminI18nService.list({});
        await adminI18nService.list({namespace: 'customer', keyword: 'pay', page: 2, size: 10});
        await adminI18nService.namespaces();
        await adminI18nService.upsert({namespace: 'customer', key: 'k', locale: 'vi', value: 'v'} as never);
        await adminI18nService.deleteById(7);

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/admin/i18n?page=0&size=25'},
            {method: 'GET', path: '/api/v1/admin/i18n?namespace=customer&keyword=pay&page=2&size=10'},
            {method: 'GET', path: '/api/v1/admin/i18n/namespaces'},
            {method: 'PUT', path: '/api/v1/admin/i18n'},
            {method: 'DELETE', path: '/api/v1/admin/i18n/7'},
        ]);
    });
});
