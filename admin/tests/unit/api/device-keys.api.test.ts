import {afterEach, describe, expect, it, vi} from 'vitest';
import {deviceKeysService} from '@/api/device-keys.api';

describe('api/device-keys.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('lists, creates (returning one-time secret), and revokes device keys on exact endpoints', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({id: 5, apiKey: 'dk_live_secret'});
            }),
        );

        await deviceKeysService.list();
        const created = await deviceKeysService.create({name: 'Gateway-01', uavId: 12} as never);
        await deviceKeysService.revoke(5);

        expect(created).toEqual({id: 5, apiKey: 'dk_live_secret'});
        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
            'GET /api/v1/admin/device-keys',
            'POST /api/v1/admin/device-keys',
            'POST /api/v1/admin/device-keys/5/revoke',
        ]);
        expect(JSON.parse(calls[1].body!)).toEqual({name: 'Gateway-01', uavId: 12});
    });

    it('propagates 403 and 409 errors on key creation/revocation', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Already revoked'}, {status: 409})));
        await expect(deviceKeysService.revoke(5)).rejects.toMatchObject({status: 409});

        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(deviceKeysService.list()).rejects.toMatchObject({status: 403});
    });
});
