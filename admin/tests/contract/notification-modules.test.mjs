import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ADMIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = rel => readFile(path.join(ADMIN_ROOT, rel), 'utf8');

test('LiveNotificationPopupHost, OS Notification API, and Admin Notification Modules page are wired end-to-end', async () => {
    const [providers, popupHost, adminPanel, routePage, routes] = await Promise.all([
        read('src/providers/PortalProviders.tsx'),
        read('src/components/notification/popup/LiveNotificationPopupHost.tsx'),
        read('src/components/notification/policy/NotificationModulesAdminPanel.tsx'),
        read('src/app/(admin)/admin/(portal)/notifications/modules/page.tsx'),
        read('src/lib/api/routes.ts'),
    ]);

    assert.match(providers, /<LiveNotificationPopupHost area=\{area\}\/>/);
    assert.match(popupHost, /window\.Notification/);
    assert.match(popupHost, /useRealtimeNotificationFeed/);
    assert.match(adminPanel, /NotificationModuleRowCard/);
    assert.match(routePage, /NotificationModulesAdminPanel/);
    assert.match(routes, /modules:\s*'\/api\/v1\/notifications\/modules'/);
    assert.match(routes, /preferences:\s*'\/api\/v1\/notifications\/preferences'/);
});
