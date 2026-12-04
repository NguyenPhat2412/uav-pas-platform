import {existsSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const resolvePortalUrl = p => {
    for (const prefix of ['../../', '../../../customer/', '../../../operations/']) {
        const u = new URL(`${prefix}${p}`, import.meta.url);
        if (existsSync(u)) return u;
    }
    return new URL(`../../${p}`, import.meta.url);
};
const readSource = path => readFile(resolvePortalUrl(path), 'utf8');

function collectLeafKeys(obj, prefix = '') {
    const keys = [];
    for (const [k, v] of Object.entries(obj)) {
        const next = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
            keys.push(...collectLeafKeys(v, next));
        } else {
            keys.push(next);
        }
    }
    return keys.sort();
}

const hasSiblingPortals =
    existsSync(new URL('../../../customer/package.json', import.meta.url)) &&
    existsSync(new URL('../../../operations/package.json', import.meta.url));

test('UI components, map overlays, admin route, trilingual catalogs, and palette guardrails are wired', {skip: !hasSiblingPortals}, async () => {
    const [
        vi,
        en,
        ja,
        opsVi,
        opsEn,
        opsJa,
        adminVi,
        adminEn,
        adminJa,
        createPage,
        editPage,
        customerDetail,
        opsDetail,
        locationPicker,
        mapOverlays,
        adminRoutePage,
        sidebarRoutes,
    ] = await Promise.all([
        readSource('src/messages/vi.json').then(JSON.parse),
        readSource('src/messages/en.json').then(JSON.parse),
        readSource('src/messages/ja.json').then(JSON.parse),
        readSource('src/messages/sections/opsMissions/vi.json').then(JSON.parse),
        readSource('src/messages/sections/opsMissions/en.json').then(JSON.parse),
        readSource('src/messages/sections/opsMissions/ja.json').then(JSON.parse),
        readSource('src/messages/sections/admin/vi.json').then(JSON.parse),
        readSource('src/messages/sections/admin/en.json').then(JSON.parse),
        readSource('src/messages/sections/admin/ja.json').then(JSON.parse),
        readSource('src/components/mission/customer/CustomerMissionCreate.tsx'),
        readSource('src/components/mission/customer/CustomerMissionEdit.tsx'),
        readSource('src/components/mission/customer/CustomerMissionDetail.tsx'),
        readSource('src/components/mission/operations/OperationsMissionDetail.tsx'),
        readSource('src/components/mission/customer/LocationPicker.tsx'),
        readSource('src/utils/map-overlays.ts'),
        readSource('src/app/(admin)/admin/(portal)/airspace/page.tsx'),
        readSource('src/config/sidebar-routes.ts'),
    ]);

    assert.deepEqual(collectLeafKeys(vi.airspace), collectLeafKeys(en.airspace));
    assert.deepEqual(collectLeafKeys(vi.airspace), collectLeafKeys(ja.airspace));
    assert.deepEqual(collectLeafKeys(vi.permit), collectLeafKeys(en.permit));
    assert.deepEqual(collectLeafKeys(vi.permit), collectLeafKeys(ja.permit));

    assert.ok(vi.adminNav.airspace && en.adminNav.airspace && ja.adminNav.airspace);
    assert.ok(adminVi.admin.pages.airspace.title && adminEn.admin.pages.airspace.title && adminJa.admin.pages.airspace.title);
    assert.ok(opsVi.opsMissions.apiErrors.MISSION_PERMIT_REQUIRED);
    assert.ok(opsEn.opsMissions.apiErrors.MISSION_PERMIT_REQUIRED);
    assert.ok(opsJa.opsMissions.apiErrors.MISSION_PERMIT_REQUIRED);

    assert.match(createPage, /MissionAirspaceAdvisor/);
    assert.match(editPage, /MissionAirspaceAdvisor/);
    assert.match(customerDetail, /MissionPermitCard/);
    assert.doesNotMatch(customerDetail, /onVerifyPermit/);
    assert.match(opsDetail, /MissionPermitCard/);
    assert.match(opsDetail, /onVerifyPermit/);
    assert.match(opsDetail, /await load\(\)\.catch\(\(\) => setStale\(true\)\)/);
    assert.match(locationPicker, /useAirspaceZones/);
    assert.match(mapOverlays, /#ab2523/);
    assert.match(mapOverlays, /#d97706/);
    assert.match(mapOverlays, /#2563eb/);
    assert.match(adminRoutePage, /AdminAirspacePanel/);
    assert.match(sidebarRoutes, /\/admin\/airspace/);

    const checkedFiles = [
        'src/components/airspace/MissionAirspaceAdvisor.tsx',
        'src/components/airspace/AdminAirspacePanel.tsx',
        'src/components/mission/MissionPermitCard.tsx',
        'src/utils/map-overlays.ts',
    ];
    for (const file of checkedFiles) {
        const content = await readSource(file);
        assert.doesNotMatch(
            content,
            /\b(?:green|emerald|teal|indigo|purple|violet)-\d+\b/,
            `Forbidden palette class in ${file}`,
        );
    }

    const sharedTsFiles = [
        'src/lib/api/messages.ts',
        'src/lib/api/routes.ts',
        'src/lib/presentation.ts',
        'src/forms/permit-form.ts',
        'src/forms/airspace-zone-form.ts',
        'src/hooks/airspace-query-keys.ts',
        'src/types/airspace.types.ts',
        'src/types/mission.types.ts',
    ];
    for (const file of sharedTsFiles) {
        const content = await readSource(file);
        assert.doesNotMatch(
            content,
            /\b(?:window|document|localStorage|sessionStorage|navigator)\s*\./,
            `Browser global dot-match in shared module ${file}`,
        );
    }
});
