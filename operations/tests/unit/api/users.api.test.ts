import {describe, expect, it, vi} from 'vitest';
import {usersService} from '@/api/users.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/users.api', () => {
    it('routes users list, detail, lock, unlock, updateRole, createUser, resetPassword, bulkLock, and CSV export', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({
                url,
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            if (url.includes('/export')) return new Response('id,username\n1,op', {status: 200, headers: {'content-type': 'text/csv'}});
            return json({ok: true});
        }));

        await usersService.users(1, 'an', 'ROLE_OPERATOR', undefined, 'ACTIVE', 50);
        await usersService.user(7);
        await usersService.lock(7);
        await usersService.unlock(7);
        await usersService.updateRole(7, 'ROLE_COMMANDER');
        await usersService.createUser({username: 'op2'} as never);
        await usersService.resetPassword(7, 'NewPass123!');
        await usersService.bulkLock([7, 8], true);
        const csv = await usersService.exportUsers({role: 'ROLE_OPERATOR', status: 'ACTIVE'});

        expect(csv).toBe('id,username\n1,op');
        expect(calls[0].url).toBe('http://localhost:8080/api/v1/users?page=1&size=50&keyword=an&role=ROLE_OPERATOR&status=ACTIVE&sortBy=createdAt&direction=desc');
        expect(calls[1].url).toBe('http://localhost:8080/api/v1/users/7');
        expect(calls[2]).toEqual({url: 'http://localhost:8080/api/v1/users/7/lock', method: 'POST', body: undefined});
        expect(calls[3]).toEqual({url: 'http://localhost:8080/api/v1/users/7/unlock', method: 'POST', body: undefined});
        expect(calls[4]).toEqual({url: 'http://localhost:8080/api/v1/users/7/role', method: 'PUT', body: {role: 'ROLE_COMMANDER'}});
        expect(calls[5]).toEqual({url: 'http://localhost:8080/api/v1/users', method: 'POST', body: {username: 'op2'}});
        expect(calls[6]).toEqual({url: 'http://localhost:8080/api/v1/users/7/reset-password', method: 'POST', body: {newPassword: 'NewPass123!'}});
        expect(calls[7]).toEqual({url: 'http://localhost:8080/api/v1/users/bulk-lock', method: 'POST', body: {ids: [7, 8], locked: true}});
        expect(calls[8].url).toBe('http://localhost:8080/api/v1/users/export?role=ROLE_OPERATOR&status=ACTIVE');
    });

    it('propagates 403 errors on privileged user mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Forbidden'}, 403)));
        await expect(usersService.lock(7)).rejects.toMatchObject({status: 403});
    });
});
