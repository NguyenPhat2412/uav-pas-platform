import {afterEach, describe, expect, it, vi} from 'vitest';
import {auditService} from '@/api/audit.api';

describe('api/audit.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('builds audit log query string with defaults and optional filters', async () => {
        const urls: string[] = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string) => {
                urls.push(url);
                return Response.json({content: [], totalPages: 0, totalElements: 0});
            }),
        );

        await auditService.audit();
        await auditService.audit(2, 50, undefined, {action: 'LOGIN', entityType: 'USER'});

        expect(urls.map(u => `${new URL(u).pathname}${new URL(u).search}`)).toEqual([
            '/api/v1/audit-logs?page=0&size=8',
            '/api/v1/audit-logs?page=2&size=50&action=LOGIN&entityType=USER',
        ]);
    });

    it('propagates 403 errors from /api/v1/audit-logs', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(auditService.audit()).rejects.toMatchObject({status: 403});
    });
});
