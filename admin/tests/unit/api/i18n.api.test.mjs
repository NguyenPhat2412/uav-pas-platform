import assert from 'node:assert/strict';
import {test, vi} from 'vitest';

vi.mock('@/lib/api', async () => {
    const {API_ROUTES} = await import('@/lib/api/routes');
    return {
        API_ROUTES,
        apiClient: {
            get: async url => {
                assert.equal(url, '/api/v1/admin/i18n/namespaces');
                return {namespaces: ['admin', 'adminCommerce', 'common']};
            },
            put: async () => ({}),
            post: async () => ({}),
            delete: async () => undefined,
        },
    };
});

import {adminI18nService} from '@/api/i18n.api';

test('adminI18nService.namespaces unwraps DTO { namespaces: string[] } from backend', async () => {
    const result = await adminI18nService.namespaces();
    assert.deepEqual(result, ['admin', 'adminCommerce', 'common']);
});
