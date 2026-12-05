import assert from 'node:assert/strict';
import {test} from 'vitest';
import {activeDestination} from '@/lib/navigation';

const items = [{href: '/overview'}, {href: '/dispatch/missions'}, {href: '/users'}, {href: '/users/permissions'}];

test('nested dispatch routes keep their navigation and breadcrumb despite a legacy resource hint', () => {
    for (const path of ['/dispatch/missions', '/dispatch/missions/42', '/dispatch/missions/42/']) assert.equal(activeDestination(items, path, 'dispatch').href, '/dispatch/missions');
});

test('matches complete segments and prefers the most specific visible destination', () => {
    assert.equal(activeDestination(items, '/users/permissions/3').href, '/users/permissions');
    assert.equal(activeDestination(items, '/users-other'), undefined);
    assert.equal(activeDestination(items.filter(i => i.href !== '/dispatch/missions'), '/dispatch/missions', 'dispatch'), undefined);
    assert.equal(activeDestination(items, '/users/2', 'overview').href, '/users');
});

test('resource fallback supports aliased pages and root does not swallow every destination', () => {
    assert.equal(activeDestination(items, '/missions/2', 'dispatch').href, '/dispatch/missions');
    assert.equal(activeDestination([{href: '/'}, ...items], '/users/3').href, '/users');
    assert.equal(activeDestination([{href: '/'}, ...items], '/').href, '/');
    assert.equal(activeDestination([{href: '/'}, ...items], '/missing'), undefined);

    const adminAccessItems = [
        {href: '/admin/access-control', key: 'accessControl'},
        {href: '/admin/access-control/role-templates', key: 'roleTemplates', aliases: ['/admin/role-templates']},
        {href: '/admin/access-control/role-matrix', key: 'roleMatrix', aliases: ['/admin/role-matrix']},
        {href: '/admin/access-control/permissions', key: 'permissions', aliases: ['/admin/permissions']},
    ];
    const resolveActive = (pathname) => {
        const ownerPath = adminAccessItems.find(item =>
            item.aliases?.some(alias => pathname === alias || pathname.startsWith(`${alias}/`)),
        )?.href;
        return activeDestination(adminAccessItems, ownerPath ?? pathname);
    };

    assert.equal(resolveActive('/admin/access-control')?.key, 'accessControl');
    assert.equal(resolveActive('/admin/access-control/role-templates')?.key, 'roleTemplates');
    assert.equal(resolveActive('/admin/role-templates')?.key, 'roleTemplates');
    assert.equal(resolveActive('/admin/access-control/role-matrix')?.key, 'roleMatrix');
    assert.equal(resolveActive('/admin/role-matrix')?.key, 'roleMatrix');
    assert.equal(resolveActive('/admin/access-control/permissions')?.key, 'permissions');
    assert.equal(resolveActive('/admin/permissions')?.key, 'permissions');
});
