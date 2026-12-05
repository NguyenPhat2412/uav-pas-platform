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
    it('enforces role-to-portal access boundaries', () => {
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

    it('maps legacy operations tabs and portal home routes', () => {
        expect(resolveLegacyOperationsTab('uavs')).toBe('/operations/uavs');
        expect(resolveLegacyOperationsTab('equipment')).toBe('/operations/inventory');
        expect(resolveLegacyOperationsTab('media')).toBe('/operations/media');
        expect(resolveLegacyOperationsTab('audit')).toBe('/operations/audit');
        expect(resolveLegacyOperationsTab('other')).toBe('/operations/stations');

        expect(portalHome('admin')).toBe(PORTAL_ROUTES.adminHome);
        expect(portalHome('operations')).toBe('/operations');
        expect(portalHome('customer')).toBe(PORTAL_ROUTES.customerHome);
        expect(portalName('operations')).toBe('Vận hành');
    });
});
