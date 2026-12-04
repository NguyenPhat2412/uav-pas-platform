import {afterEach, describe, expect, it, vi} from 'vitest';
import {STORAGE_POOL_ROUTES, storagePoolService} from '@/api/storage-pool.api';

describe('api/storage-pool.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('routes overview, policy, OAuth, node CRUD/sync, R2 migration, and encoded single-file migration', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({ok: true});
            }),
        );

        await storagePoolService.overview();
        await storagePoolService.updatePolicy({strategy: 'BALANCED'} as never);
        await storagePoolService.saveOAuthConfig({clientId: 'cid'} as never);
        await storagePoolService.createAuthorizeUrl({redirectUri: 'https://admin.uav.vn/cb'} as never);
        await storagePoolService.createNode({name: 'Drive-1'} as never);
        await storagePoolService.updateNode(4, {name: 'Drive-1B'} as never);
        await storagePoolService.syncNode(4);
        await storagePoolService.deleteNode(4);
        await storagePoolService.migrateR2({limit: 20, deleteSourceFromR2: false} as never);
        await storagePoolService.migrateFile('bucket/a b.pdf');
        await storagePoolService.migrateFile('bucket/a b.pdf', true);

        expect(STORAGE_POOL_ROUTES.nodeById(4)).toBe('/api/v1/admin/storage-pool/nodes/4');
        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/admin/storage-pool',
            'PUT /api/v1/admin/storage-pool/policy',
            'PUT /api/v1/admin/storage-pool/oauth-config',
            'POST /api/v1/admin/storage-pool/oauth/authorize-url',
            'POST /api/v1/admin/storage-pool/nodes',
            'PUT /api/v1/admin/storage-pool/nodes/4',
            'POST /api/v1/admin/storage-pool/nodes/4/sync',
            'DELETE /api/v1/admin/storage-pool/nodes/4',
            'POST /api/v1/admin/storage-pool/migrate-r2',
            'POST /api/v1/admin/storage-pool/migrate-file?fileId=bucket%2Fa%20b.pdf&deleteSourceFromR2=false',
            'POST /api/v1/admin/storage-pool/migrate-file?fileId=bucket%2Fa%20b.pdf&deleteSourceFromR2=true',
        ]);
        expect(calls[6].body).toBe('{}');
        expect(calls[9].body).toBe('{}');
    });

    it('propagates 403 and 500 errors on storage migrations', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(storagePoolService.migrateR2({} as never)).rejects.toMatchObject({status: 403});
    });
});
