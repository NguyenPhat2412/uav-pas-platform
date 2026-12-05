import {afterEach, describe, expect, it, vi} from 'vitest';
import {usersService} from '@/api/users.api';

describe('api/users.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('routes paginated user search, lock/unlock, role change, password reset, bulk lock, and CSV export', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                if (url.includes('/export')) {
                    return new Response('id,email\n1,a@uav.vn', {status: 200, headers: {'content-type': 'text/csv'}});
                }
                return Response.json({id: 1});
            }),
        );

        await usersService.users(1, 'an', 'ROLE_OPERATOR', undefined, 'ACTIVE', 25);
        await usersService.user(12);
        await usersService.lock(12);
        await usersService.unlock(12);
        await usersService.updateRole(12, 'ROLE_COMMANDER');
        await usersService.createUser({
            username: 'op1',
            email: 'op1@uav.vn',
            phoneNumber: '0901234567',
            password: 'Password#1',
            role: 'ROLE_OPERATOR',
        } as never);
        await usersService.resetPassword(12, 'NewPass#123');
        await usersService.bulkLock([12, 13], true);
        const csv = await usersService.exportUsers({keyword: 'an', role: 'ROLE_OPERATOR', status: 'ACTIVE'});

        expect(csv).toContain('a@uav.vn');
        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/users?page=1&size=25&keyword=an&role=ROLE_OPERATOR&status=ACTIVE&sortBy=createdAt&direction=desc',
            'GET /api/v1/users/12',
            'POST /api/v1/users/12/lock',
            'POST /api/v1/users/12/unlock',
            'PUT /api/v1/users/12/role',
            'POST /api/v1/users',
            'POST /api/v1/users/12/reset-password',
            'POST /api/v1/users/bulk-lock',
            'GET /api/v1/users/export?keyword=an&role=ROLE_OPERATOR&status=ACTIVE',
        ]);
        expect(JSON.parse(calls[4].body!)).toEqual({role: 'ROLE_COMMANDER'});
        expect(JSON.parse(calls[6].body!)).toEqual({newPassword: 'NewPass#123'});
        expect(JSON.parse(calls[7].body!)).toEqual({ids: [12, 13], locked: true});
    });

    it('localizes duplicate email 409 error and propagates 403 on role elevation', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Email already exists in the system'}, {status: 409})));
        await expect(usersService.createUser({} as never)).rejects.toMatchObject({
            status: 409,
            code: 'EMAIL_EXISTS',
        });

        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(usersService.updateRole(1, 'ROLE_ADMIN')).rejects.toMatchObject({status: 403});
    });
});
