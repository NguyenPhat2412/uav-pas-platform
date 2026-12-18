import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const sidebarRoutesSource = await readFile(new URL('../../src/config/sidebar-routes.ts', import.meta.url), 'utf8');
test('centralized sidebar-routes config separates Admin access-control sub-pages and groups Operations routes', () => {
    for (const route of [
        '/admin/access-control',
        '/admin/access-control/role-templates',
        '/admin/access-control/role-matrix',
        '/admin/access-control/permissions',
        '/operations/provider/listings',
        '/operations/dispatch/missions',
        '/operations/assigned-missions',
        '/customer/dashboard',
        '/customer/missions',
    ]) {
        assert.match(sidebarRoutesSource, new RegExp(route.replaceAll('/', '\\/')));
    }
});
