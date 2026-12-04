import {afterEach, describe, expect, it, vi} from 'vitest';
import {
    authEntryUrl,
    loginEntryForPage,
    navigatePortalPath,
    resolvePortalHref,
    safeNextPath,
} from '@/utils/auth-entry';

describe('utils/auth-entry', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        delete process.env.NEXT_PUBLIC_ADMIN_URL;
        delete process.env.NEXT_PUBLIC_OPERATIONS_URL;
        delete process.env.NEXT_PUBLIC_CUSTOMER_URL;
    });

    it('authEntryUrl preserves slashes while escaping query and hash characters', () => {
        expect(authEntryUrl('login')).toBe('/?auth=login');
        expect(authEntryUrl('register', '/admin/users?page=2#top')).toBe(
            '/?auth=register&next=/admin/users%3Fpage%3D2%23top',
        );
    });

    it('safeNextPath blocks open-redirect payloads including protocol-relative and backslash tricks', () => {
        expect(safeNextPath('/admin/users?page=1#row')).toBe('/admin/users?page=1#row');
        expect(safeNextPath(null)).toBeNull();
        expect(safeNextPath('')).toBeNull();
        expect(safeNextPath('https://evil.com/phish')).toBeNull();
        expect(safeNextPath('//evil.com/phish')).toBeNull();
        expect(safeNextPath('/\\evil.com/phish')).toBeNull();
        expect(safeNextPath('javascript:alert(1)')).toBeNull();
    });

    it('loginEntryForPage builds return URL from pathname + window search/hash or falls back', () => {
        vi.stubGlobal('window', {location: {search: '?tab=kyc', hash: '#pending'}});
        expect(loginEntryForPage('/admin/marketplace', '/admin/dashboard')).toBe(
            '/?auth=login&next=/admin/marketplace%3Ftab%3Dkyc%23pending',
        );
        expect(loginEntryForPage('//evil.com', '/admin/dashboard')).toBe(
            '/?auth=login&next=/admin/dashboard',
        );
    });

    it('resolvePortalHref and navigatePortalPath switch localhost ports or env origins and use router push for same-origin', () => {
        const assign = vi.fn();
        vi.stubGlobal('window', {
            location: {
                protocol: 'http:',
                hostname: 'localhost',
                port: '3300',
                origin: 'http://localhost:3300',
                assign,
            },
        });

        expect(resolvePortalHref('/admin/users')).toBe('/admin/users');
        expect(resolvePortalHref('/operations/missions')).toBe('http://localhost:3200/operations/missions');
        expect(resolvePortalHref('/customer/billing')).toBe('http://localhost:3100/customer/billing');
        expect(resolvePortalHref('/public/about')).toBe('/public/about');

        const push = vi.fn();
        navigatePortalPath('/admin/users', push);
        expect(push).toHaveBeenCalledWith('/admin/users');
        expect(assign).not.toHaveBeenCalled();

        navigatePortalPath('/operations/missions', push);
        expect(assign).toHaveBeenCalledWith('http://localhost:3200/operations/missions');

        // Env origin overrides localhost port mapping
        process.env.NEXT_PUBLIC_CUSTOMER_URL = 'https://app.uav.vn/';
        expect(resolvePortalHref('/customer/orders')).toBe('https://app.uav.vn/customer/orders');
    });
});
