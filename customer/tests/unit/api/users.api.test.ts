// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {usersService} from '@/api/users.api';

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('usersService', () => {
    it('wires user listing filters, lock/unlock, role update, create, password reset, bulk lock, and export', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname + u.search,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({});
        }));

        await usersService.users(1, 'an', 'ROLE_PILOT', undefined, 'ACTIVE', 10);
        await usersService.user(4);
        await usersService.lock(4);
        await usersService.unlock(4);
        await usersService.updateRole(4, 'ROLE_OPERATOR');
        await usersService.createUser({username: 'u', email: 'u@x.vn', password: 'Password#1', role: 'ROLE_PILOT'} as never);
        await usersService.resetPassword(4, 'NewPass#1');
        await usersService.bulkLock([4, 5], true);
        await usersService.exportUsers({role: 'ROLE_PILOT', status: 'ACTIVE'});

        expect(calls[0].path).toBe('/api/v1/users?page=1&size=10&keyword=an&role=ROLE_PILOT&status=ACTIVE&sortBy=createdAt&direction=desc');
        expect(calls[4]).toEqual({method: 'PUT', path: '/api/v1/users/4/role', body: {role: 'ROLE_OPERATOR'}});
        expect(calls[6]).toEqual({method: 'POST', path: '/api/v1/users/4/reset-password', body: {newPassword: 'NewPass#1'}});
        expect(calls[7]).toEqual({method: 'POST', path: '/api/v1/users/bulk-lock', body: {ids: [4, 5], locked: true}});
        expect(calls[8].path).toBe('/api/v1/users/export?role=ROLE_PILOT&status=ACTIVE');
    });
});
