import assert from 'node:assert/strict';
import {test} from 'vitest';
import {authEntryUrl, loginEntryForPage, navigatePortalPath, resolvePortalHref, safeNextPath} from '@/utils/auth-entry';


test('post-login next stays on this site', () => {
    for (const evil of ['//evil.com', '/\\evil.com', '/\\/evil.com', '/\t/evil.com', '/\n/evil.com', 'https://evil.com', 'evil.com', '', null])
        assert.equal(safeNextPath(evil), null, JSON.stringify(evil));
    assert.equal(safeNextPath('/admin/dashboard'), '/admin/dashboard');
    assert.equal(safeNextPath('/customer/missions?status=DRAFT#top'), '/customer/missions?status=DRAFT#top');
});

test('auth entry keeps slashes readable and escapes a nested query', () => {
    assert.equal(authEntryUrl('login', '/admin/dashboard'), '/?auth=login&next=/admin/dashboard');
    const url = authEntryUrl('login', '/customer/missions?status=DRAFT&page=2');
    assert.equal(new URLSearchParams(url.slice(2)).get('next'), '/customer/missions?status=DRAFT&page=2');
    assert.equal(authEntryUrl('register'), '/?auth=register');
    assert.equal(loginEntryForPage('/customer/billing', '/customer/dashboard'), '/?auth=login&next=/customer/billing');
    assert.equal(loginEntryForPage(null, '/customer/dashboard'), '/?auth=login&next=/customer/dashboard');
    assert.equal(resolvePortalHref('/services'), '/services');

    const prevAdmin = process.env.NEXT_PUBLIC_ADMIN_URL;
    const prevOps = process.env.NEXT_PUBLIC_OPERATIONS_URL;
    const prevCust = process.env.NEXT_PUBLIC_CUSTOMER_URL;
    process.env.NEXT_PUBLIC_ADMIN_URL = 'https://admin.example.test/';
    process.env.NEXT_PUBLIC_OPERATIONS_URL = 'https://ops.example.test';
    process.env.NEXT_PUBLIC_CUSTOMER_URL = '';
    try {
        assert.equal(resolvePortalHref('/admin/users'), 'https://admin.example.test/admin/users');
        assert.equal(resolvePortalHref('/operations/uavs'), 'https://ops.example.test/operations/uavs');
        assert.equal(resolvePortalHref('/customer/projects'), '/customer/projects');
        const pushed = [];
        navigatePortalPath('/customer/projects', href => pushed.push(href));
        assert.deepEqual(pushed, ['/customer/projects']);
    } finally {
        if (prevAdmin === undefined) delete process.env.NEXT_PUBLIC_ADMIN_URL; else process.env.NEXT_PUBLIC_ADMIN_URL = prevAdmin;
        if (prevOps === undefined) delete process.env.NEXT_PUBLIC_OPERATIONS_URL; else process.env.NEXT_PUBLIC_OPERATIONS_URL = prevOps;
        if (prevCust === undefined) delete process.env.NEXT_PUBLIC_CUSTOMER_URL; else process.env.NEXT_PUBLIC_CUSTOMER_URL = prevCust;
    }
});
