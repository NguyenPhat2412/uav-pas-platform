import {afterEach, describe, expect, it, vi} from 'vitest';
import {accessService} from '@/api/access.api';
import {ApiError} from '@/lib/api';

function mockFetch(handler?: (url: string, init: RequestInit) => Response) {
    const calls: Array<{url: string; method: string; body?: string}> = [];
    vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init: RequestInit = {}) => {
            calls.push({
                url,
                method: init.method ?? 'GET',
                body: typeof init.body === 'string' ? init.body : undefined,
            });
            return handler ? handler(url, init) : Response.json([]);
        }),
    );
    return calls;
}

describe('api/access.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('calls exact RBAC routes and encodes permission codes and role names', async () => {
        const calls = mockFetch();

        await accessService.permissions();
        await accessService.userPermissions(42);
        await accessService.setUserPermission(42, 'USER_LOCK', true);
        await accessService.clearUserPermission(42, 'MISSION/VIEW');
        await accessService.roleTemplates();
        await accessService.setRolePermission('ROLE_OPERATOR', 'UAV_UPDATE', false);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/permissions',
            'GET /api/v1/permissions/users/42',
            'PUT /api/v1/permissions/users/42/USER_LOCK?granted=true',
            'DELETE /api/v1/permissions/users/42/MISSION%2FVIEW',
            'GET /api/v1/role-templates',
            'PUT /api/v1/role-templates/ROLE_OPERATOR/permissions/UAV_UPDATE?granted=false',
        ]);
        expect(calls[2].body).toBe('{}');
        expect(calls[5].body).toBe('{}');
    });

    it('propagates 401/403/500 ApiError when backend rejects permission mutations', async () => {
        mockFetch(() => Response.json({message: 'Forbidden'}, {status: 403}));
        await expect(accessService.setRolePermission('ROLE_ADMIN', 'USER_MANAGE', false)).rejects.toMatchObject({
            status: 403,
        });

        mockFetch(() => Response.json({message: 'Unauthorized'}, {status: 401}));
        await expect(accessService.permissions()).rejects.toBeInstanceOf(ApiError);

        mockFetch(() => Response.json({message: 'Internal error'}, {status: 500}));
        await expect(accessService.clearUserPermission(1, 'USER_LOCK')).rejects.toMatchObject({status: 500});
    });
});
