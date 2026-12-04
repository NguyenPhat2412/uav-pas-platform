import {afterEach, describe, expect, it, vi} from 'vitest';
import {SESSION_PAGE_SIZE, securityService} from '@/api/security.api';

describe('api/security.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('builds session filters with SESSION_PAGE_SIZE=20 and routes revoke/2FA-reset/policy/secrets calls', async () => {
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

        expect(SESSION_PAGE_SIZE).toBe(20);
        await securityService.sessions({page: 0});
        await securityService.sessions({page: 2, keyword: 'admin', role: 'ROLE_ADMIN', activeOnly: true});
        await securityService.revokeUserSessions(14);
        await securityService.revokeAllSessions();
        await securityService.resetTwoFactor(14, true);
        await securityService.policy();
        await securityService.secrets();

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/admin/security/sessions?page=0&size=20',
            'GET /api/v1/admin/security/sessions?page=2&size=20&keyword=admin&role=ROLE_ADMIN&activeOnly=true',
            'POST /api/v1/admin/security/users/14/revoke-sessions',
            'POST /api/v1/admin/security/revoke-all-sessions',
            'POST /api/v1/admin/security/users/14/reset-2fa',
            'GET /api/v1/admin/security/policy',
            'GET /api/v1/admin/security/secrets',
        ]);
        expect(JSON.parse(calls[4].body!)).toEqual({revokeSessions: true});
    });

    it('propagates 403 and 401 errors when calling security admin endpoints', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(securityService.revokeAllSessions()).rejects.toMatchObject({status: 403});

        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Unauthorized'}, {status: 401})));
        await expect(securityService.secrets()).rejects.toMatchObject({status: 401});
    });
});
