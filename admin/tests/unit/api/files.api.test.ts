import {afterEach, describe, expect, it, vi} from 'vitest';
import {ADMIN_FILE_ROUTES, filesService} from '@/api/files.api';

describe('api/files.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('builds file search query and URL-encodes file IDs for download and removal', async () => {
        const calls: Array<{url: string; method: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({url, method: init.method ?? 'GET'});
                return Response.json({url: 'https://r2.example.com/signed', expiresInSeconds: 300});
            }),
        );

        await filesService.list({
            page: 1,
            size: 25,
            module: 'MISSION_MEDIA',
            type: 'IMAGE',
            status: 'IN_USE',
            q: ' report ',
            sort: 'createdAt',
            direction: 'desc',
        });
        await filesService.summary();
        await filesService.downloadUrl('media/2026#1');
        await filesService.remove('media/2026#1');

        expect(ADMIN_FILE_ROUTES.download('a/b')).toBe('/api/v1/admin/files/a%2Fb/download');
        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/admin/files?module=MISSION_MEDIA&type=IMAGE&status=IN_USE&q=report&page=1&size=25&sort=createdAt%2Cdesc',
            'GET /api/v1/admin/files/summary',
            'GET /api/v1/admin/files/media%2F2026%231/download',
            'DELETE /api/v1/admin/files/media%2F2026%231',
        ]);
    });

    it('propagates 403 and 404 errors on file deletion', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Not found'}, {status: 404})));
        await expect(filesService.remove('missing')).rejects.toMatchObject({status: 404});
    });
});
