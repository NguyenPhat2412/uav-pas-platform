import {describe, expect, it} from 'vitest';
import {
    PORTAL_ROUTES,
    availablePortalsForRole,
    canUsePortal,
    portalForRole,
    portalHome,
    portalName,
    resolveLegacyOperationsTab,
} from '@/utils/portal';

describe('utils/portal', () => {
    it('enforces portal role access boundaries for ADMIN, COMMANDER, OPERATOR, PILOT, and null', () => {
        expect(canUsePortal('ROLE_ADMIN', 'admin')).toBe(true);
        expect(canUsePortal('ROLE_COMMANDER', 'admin')).toBe(false);
        expect(canUsePortal('ROLE_OPERATOR', 'operations')).toBe(true);
        expect(canUsePortal('ROLE_PILOT', 'operations')).toBe(false);
        expect(canUsePortal('ROLE_PILOT', 'customer')).toBe(true);
        expect(canUsePortal(null, 'customer')).toBe(false);

        expect(availablePortalsForRole('ROLE_ADMIN')).toEqual(['admin', 'operations', 'customer']);
        expect(availablePortalsForRole('ROLE_OPERATOR')).toEqual(['operations', 'customer']);
        expect(availablePortalsForRole('ROLE_PILOT')).toEqual(['customer']);
        expect(availablePortalsForRole(undefined)).toEqual([]);

        expect(portalForRole('ROLE_ADMIN')).toBe('admin');
        expect(portalForRole('ROLE_COMMANDER')).toBe('operations');
        expect(portalForRole('ROLE_PILOT')).toBe('customer');
        expect(portalForRole(null)).toBe('customer');
    });

    it('resolves legacy operations tabs, portal home URLs, and localized portal names', () => {
        expect(PORTAL_ROUTES.adminHome).toBe('/admin/dashboard');
        expect(portalHome('admin')).toBe('/admin/dashboard');
        expect(portalHome('operations')).toBe('/operations');
        expect(portalHome('customer')).toBe('/customer/dashboard');
        expect(portalName('admin')).toBe('Quản trị');

        expect(resolveLegacyOperationsTab('uavs')).toBe('/operations/uavs');
        expect(resolveLegacyOperationsTab('equipment')).toBe('/operations/inventory');
        expect(resolveLegacyOperationsTab('media')).toBe('/operations/media');
        expect(resolveLegacyOperationsTab('audit')).toBe('/operations/audit');
        expect(resolveLegacyOperationsTab('other')).toBe('/operations/stations');
    });
});
