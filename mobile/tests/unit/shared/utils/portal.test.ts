import {describe, expect, test} from 'vitest';
import {
    PORTAL_ROUTES,
    availablePortalsForRole,
    canUsePortal,
    portalForRole,
    portalHome,
    portalName,
    resolveLegacyOperationsTab,
} from '@/shared/utils/portal';

describe('shared/utils/portal', () => {
    test('enforces role-based portal access and default portal resolution', () => {
        expect(PORTAL_ROUTES.adminHome).toBe('/admin/dashboard');

        expect(canUsePortal('ROLE_ADMIN', 'admin')).toBe(true);
        expect(canUsePortal('ROLE_OPERATOR', 'admin')).toBe(false);
        expect(canUsePortal('ROLE_OPERATOR', 'operations')).toBe(true);
        expect(canUsePortal('ROLE_PILOT', 'operations')).toBe(false);
        expect(canUsePortal('ROLE_PILOT', 'customer')).toBe(true);
        expect(canUsePortal(null, 'customer')).toBe(false);

        expect(availablePortalsForRole('ROLE_ADMIN')).toEqual(['admin', 'operations', 'customer']);
        expect(availablePortalsForRole('ROLE_COMMANDER')).toEqual(['operations', 'customer']);
        expect(availablePortalsForRole('ROLE_PILOT')).toEqual(['customer']);
        expect(availablePortalsForRole(undefined)).toEqual([]);

        expect(portalForRole('ROLE_ADMIN')).toBe('admin');
        expect(portalForRole('ROLE_OPERATOR')).toBe('operations');
        expect(portalForRole('ROLE_PILOT')).toBe('customer');
        expect(portalForRole(null)).toBe('customer');

        expect(portalHome('admin')).toBe('/admin/dashboard');
        expect(portalHome('operations')).toBe('/operations');
        expect(portalHome('customer')).toBe('/customer/dashboard');
        expect(portalName('operations').length).toBeGreaterThan(1);
    });

    test('resolves legacy operations tab routes cleanly', () => {
        expect(resolveLegacyOperationsTab('uavs')).toBe('/operations/uavs');
        expect(resolveLegacyOperationsTab('equipment')).toBe('/operations/inventory');
        expect(resolveLegacyOperationsTab('media')).toBe('/operations/media');
        expect(resolveLegacyOperationsTab('audit')).toBe('/operations/audit');
        expect(resolveLegacyOperationsTab('other')).toBe('/operations/stations');
    });
});
