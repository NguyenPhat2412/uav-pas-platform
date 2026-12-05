// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {operatorsService} from '@/api/operators.api';

describe('operatorsService', () => {
    it('queries ROLE_OPERATOR users with page and size parameters', async () => {
        const paths: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const u = new URL(String(input));
            paths.push(u.pathname + u.search);
            return new Response(JSON.stringify({content: []}), {status: 200, headers: {'content-type': 'application/json'}});
        }));

        await operatorsService.listOperators();
        await operatorsService.listOperators(2, 50);

        expect(paths).toEqual([
            '/api/v1/users?role=ROLE_OPERATOR&page=0&size=100',
            '/api/v1/users?role=ROLE_OPERATOR&page=2&size=50',
        ]);
    });
});
