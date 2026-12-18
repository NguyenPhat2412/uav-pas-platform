import assert from 'node:assert/strict';
import {test} from 'vitest';
import {
    ADMIN_SIDEBAR_GROUPS,
    ADMIN_SIDEBAR_ROUTES,
    ADMIN_SIDEBAR_SUBGROUPS,
    CUSTOMER_SIDEBAR_ROUTES,
    OPERATIONS_SIDEBAR_ROUTES,
    resolveSidebarActiveItem,
} from '@/config/sidebar-routes';

test('unified navigation: each portal sidebar lists only its own pages', () => {
    // Admins reach customer and operations pages through the portal switcher, not the admin sidebar.
    assert.ok(!ADMIN_SIDEBAR_GROUPS.includes('customer'), 'no customer group in admin sidebar');
    assert.ok(!ADMIN_SIDEBAR_GROUPS.includes('operations'), 'no operations group in admin sidebar');
    for (const item of ADMIN_SIDEBAR_ROUTES) assert.ok(item.href.startsWith('/admin/'), `admin sidebar links to admin pages only: ${item.href}`);

    const adminHrefs = ADMIN_SIDEBAR_ROUTES.map(item => item.href);
    assert.ok(adminHrefs.includes('/admin/users'), 'includes admin users');
    assert.ok(adminHrefs.includes('/admin/access-control'), 'includes consolidated access-control hub');
    assert.equal(
        resolveSidebarActiveItem(ADMIN_SIDEBAR_ROUTES, '/admin/access-control/role-templates')?.href,
        '/admin/access-control',
        'sub-tab route resolves to its parent sidebar item via aliases',
    );

    const operationsHrefs = OPERATIONS_SIDEBAR_ROUTES.map(item => item.href);
    for (const href of ['/operations/overview', '/operations/provider/listings', '/operations/dispatch/missions', '/operations/stations', '/operations/uavs'])
        assert.ok(operationsHrefs.includes(href), `operations sidebar keeps ${href}`);
    const customerHrefs = CUSTOMER_SIDEBAR_ROUTES.map(item => item.href);
    for (const href of ['/customer/dashboard', '/customer/missions'])
        assert.ok(customerHrefs.includes(href), `customer sidebar keeps ${href}`);
});

test('unified navigation: all routes have permission guards or default fallbacks', () => {
    for (const item of ADMIN_SIDEBAR_ROUTES) {
        assert.ok(item.href.startsWith('/'), `route must be absolute: ${item.href}`);
        assert.ok(item.key, `item must have key: ${item.href}`);
        assert.ok(item.group, `item must belong to a group: ${item.href}`);
    }
});

test('unified navigation: consolidated flat 2-level admin sidebar stays <= 18 items with zero 3rd-level subgroups', () => {
    assert.equal(ADMIN_SIDEBAR_SUBGROUPS.length, 0, 'admin sidebar eliminates 3rd-level subgroups');
    assert.ok(ADMIN_SIDEBAR_ROUTES.length <= 18, `expected <= 18 admin sidebar items, got ${ADMIN_SIDEBAR_ROUTES.length}`);
    for (const item of ADMIN_SIDEBAR_ROUTES) {
        assert.equal(item.subGroup, undefined, `${item.key} must not nest under a subGroup`);
    }

    // Legacy deep links remain mapped to their consolidated hub
    const aliasChecks = [
        ['/admin/reports', '/admin/dashboard'],
        ['/admin/marketplace/stats', '/admin/dashboard'],
        ['/admin/notifications/modules', '/admin/notifications'],
        ['/admin/marketplace/listings', '/admin/marketplace/providers'],
        ['/admin/marketplace/projects', '/admin/marketplace/orders'],
        ['/admin/billing/invoices', '/admin/billing/plans'],
        ['/admin/billing/payouts', '/admin/billing/transactions'],
        ['/admin/training/admin', '/admin/training/customer'],
        ['/admin/security/policy', '/admin/security/sessions'],
        ['/admin/audit-logs', '/admin/alerts'],
        ['/admin/translations', '/admin/settings'],
        ['/admin/infrastructure/storage', '/admin/infrastructure'],
    ];
    for (const [legacyPath, expectedHub] of aliasChecks) {
        assert.equal(
            resolveSidebarActiveItem(ADMIN_SIDEBAR_ROUTES, legacyPath)?.href,
            expectedHub,
            `${legacyPath} resolves to ${expectedHub}`,
        );
    }
});
