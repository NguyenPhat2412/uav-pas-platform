import {describe, expect, it, vi} from 'vitest';
import {operatorsService} from '@/api/operators.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/operators.api (real apiClient)', () => {
    it('lists operators filtered by ROLE_OPERATOR with custom page/size and propagates 403', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(json({content: [{id: 1}]}))
            .mockResolvedValueOnce(json({content: []}))
            .mockResolvedValueOnce(json({message: 'Forbidden'}, 403));
        vi.stubGlobal('fetch', fetchMock);

        await operatorsService.listOperators();
        await operatorsService.listOperators(2, 50);

        expect(String(fetchMock.mock.calls[0][0])).toBe('http://localhost:8080/api/v1/users?role=ROLE_OPERATOR&page=0&size=100');
        expect(String(fetchMock.mock.calls[1][0])).toBe('http://localhost:8080/api/v1/users?role=ROLE_OPERATOR&page=2&size=50');
        await expect(operatorsService.listOperators()).rejects.toMatchObject({status: 403});
    });
});
