// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {
    authEntryUrl,
    loginEntryForPage,
    navigatePortalPath,
    resolvePortalHref,
    safeNextPath,
} from '@/utils/auth-entry';

describe('utils/auth-entry', () => {
    const savedEnv = {
        admin: process.env.NEXT_PUBLIC_ADMIN_URL,
        ops: process.env.NEXT_PUBLIC_OPERATIONS_URL,
        cust: process.env.NEXT_PUBLIC_CUSTOMER_URL,
    };

    afterEach(() => {
        if (savedEnv.admin === undefined) delete process.env.NEXT_PUBLIC_ADMIN_URL;
        else process.env.NEXT_PUBLIC_ADMIN_URL = savedEnv.admin;
        if (savedEnv.ops === undefined) delete process.env.NEXT_PUBLIC_OPERATIONS_URL;
        else process.env.NEXT_PUBLIC_OPERATIONS_URL = savedEnv.ops;
        if (savedEnv.cust === undefined) delete process.env.NEXT_PUBLIC_CUSTOMER_URL;
        else process.env.NEXT_PUBLIC_CUSTOMER_URL = savedEnv.cust;
    });

    it('builds auth entry URLs keeping readable slashes while escaping query/hash characters', () => {
        expect(authEntryUrl('login')).toBe('/?auth=login');
        expect(authEntryUrl('register', '/operations/missions?page=2&tab=active#top')).toBe(
            '/?auth=register&next=/operations/missions%3Fpage%3D2%26tab%3Dactive%23top',
        );
    });

    it('blocks open-redirect payloads in safeNextPath and preserves valid internal paths', () => {
        expect(safeNextPath('/operations/uavs?status=READY#list')).toBe('/operations/uavs?status=READY#list');
        expect(safeNextPath('//evil.com/phish')).toBeNull();
        expect(safeNextPath('/\\evil.com/phish')).toBeNull();
        expect(safeNextPath('https://evil.com')).toBeNull();
        expect(safeNextPath('javascript:alert(1)')).toBeNull();
        expect(safeNextPath('')).toBeNull();
        expect(safeNextPath(null)).toBeNull();
    });

    it('builds loginEntryForPage with current location or falls back when pathname is unsafe/empty', () => {
        window.history.replaceState({}, '', '/operations/missions?status=READY#s1');
        expect(loginEntryForPage('/operations/missions', '/operations')).toBe(
            '/?auth=login&next=/operations/missions%3Fstatus%3DREADY%23s1',
        );
        expect(loginEntryForPage('//evil.com', '/operations')).toBe('/?auth=login&next=/operations');
        expect(loginEntryForPage(null, '/operations')).toBe('/?auth=login&next=/operations');
    });

    it('resolves cross-portal URLs using env origins and dispatches same-origin paths via push', () => {
        process.env.NEXT_PUBLIC_ADMIN_URL = 'https://admin.uav.test/';
        process.env.NEXT_PUBLIC_CUSTOMER_URL = 'https://customer.uav.test';
        delete process.env.NEXT_PUBLIC_OPERATIONS_URL;

        expect(resolvePortalHref('/admin/users')).toBe('https://admin.uav.test/admin/users');
        expect(resolvePortalHref('/customer/missions')).toBe('https://customer.uav.test/customer/missions');
        expect(resolvePortalHref('/operations/uavs')).toBe('/operations/uavs');
        expect(resolvePortalHref('/public/docs')).toBe('/public/docs');

        const push = vi.fn();
        navigatePortalPath('/operations/uavs', push);
        expect(push).toHaveBeenCalledWith('/operations/uavs');
    });
});
