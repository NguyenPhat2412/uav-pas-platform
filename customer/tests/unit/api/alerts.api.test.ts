// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {alertsService} from '@/api/alerts.api';

describe('alertsService', () => {
    it('fetches current alerts from admin alerts endpoint', async () => {
        let requested = '';
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            requested = new URL(String(input)).pathname;
            return new Response(JSON.stringify({items: []}), {status: 200, headers: {'content-type': 'application/json'}});
        }));

        expect(await alertsService.current()).toEqual({items: []});
        expect(requested).toBe('/api/v1/admin/alerts');
    });
});
