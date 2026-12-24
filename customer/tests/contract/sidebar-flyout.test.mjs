import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = rel => readFile(new URL(`../../${rel}`, import.meta.url), 'utf8');

test('customer sidebar never peeks open on hover and serves as a mobile-only drawer', async () => {
    const [sidebarController, customerSidebar] = await Promise.all([
        read('src/hooks/useSidebarController.ts'),
        read('src/components/customer/CustomerNavSidebar.tsx'),
    ]);
    assert.match(sidebarController, /const peeking = false/);
    assert.match(sidebarController, /const railCollapsed = collapsed && !open/);
    assert.doesNotMatch(sidebarController, /setPeek\(true\)/);
    assert.match(customerSidebar, /lg:hidden/, 'CustomerNavSidebar must render as a mobile-only drawer on desktop');
});
