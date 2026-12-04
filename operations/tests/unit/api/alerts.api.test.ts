import {describe, expect, it, vi} from 'vitest';
import {alertsService} from '@/api/alerts.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/alerts.api', () => {
    it('fetches current alerts from /api/v1/admin/alerts and propagates HTTP errors', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(json({total: 2, items: []}))
            .mockResolvedValueOnce(json({message: 'Forbidden'}, 403));
        vi.stubGlobal('fetch', fetchMock);

        await expect(alertsService.current()).resolves.toEqual({total: 2, items: []});
        expect(String(fetchMock.mock.calls[0][0])).toBe('http://localhost:8080/api/v1/admin/alerts');

        await expect(alertsService.current()).rejects.toMatchObject({status: 403});
    });
});
