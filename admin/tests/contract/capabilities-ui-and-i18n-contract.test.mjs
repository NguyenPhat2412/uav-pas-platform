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

test('capabilities trilingual catalogs maintain 100% key parity and zero banned terms', async () => {
    const [vi, en, ja] = await Promise.all([
        readSource('src/messages/vi.json').then(JSON.parse),
        readSource('src/messages/en.json').then(JSON.parse),
        readSource('src/messages/ja.json').then(JSON.parse),
    ]);

    assert.ok(vi.capabilities && en.capabilities && ja.capabilities);
    assert.deepEqual(collectLeafKeys(vi.capabilities), collectLeafKeys(en.capabilities));
    assert.deepEqual(collectLeafKeys(vi.capabilities), collectLeafKeys(ja.capabilities));

    const banned = /\b(VJU|VNU|tactical|combat)\b|tác chiến|chiến đấu|sĩ quan|chiến thuật|Bản Demo/i;
    for (const [locale, catalog] of [
        ['vi', vi.capabilities],
        ['en', en.capabilities],
        ['ja', ja.capabilities],
    ]) {
        assert.doesNotMatch(JSON.stringify(catalog), banned, `No banned terminology in ${locale}.capabilities`);
    }
});

const hasSiblingPortals =
    existsSync(new URL('../../../customer/package.json', import.meta.url)) &&
    existsSync(new URL('../../../operations/package.json', import.meta.url));

test('new capability UI components uphold palette, dialog, and hook-boundary guardrails', {skip: !hasSiblingPortals}, async () => {
    const uiFiles = [
        'src/components/mission/customer/SavedFlightSitesBar.tsx',
        'src/components/mission/customer/MissionHandoverReviewCard.tsx',
        'src/components/mission/operations/SmartDispatchCard.tsx',
        'src/components/mission/operations/MissionPreflightCard.tsx',
        'src/components/mission/operations/OperatorLogbookSummary.tsx',
        'src/components/reporting/AdminSlaIntelligenceSection.tsx',
        'src/components/airspace/AdminAirspacePanel.tsx',
    ];

    for (const file of uiFiles) {
        const content = await readSource(file);
        assert.doesNotMatch(
            content,
            /\b(?:green|emerald|teal|indigo|purple|violet)-\d+\b/,
            `${file} must not use forbidden Tailwind palette classes`,
        );
        assert.doesNotMatch(
            content,
            /\bwindow\.(?:confirm|prompt|alert)\b/,
            `${file} must not use blocking browser dialogs`,
        );
        assert.doesNotMatch(
            content,
            /from\s+['"]@tanstack\/react-query['"]|from\s+['"]@\/api\//,
            `${file} must access data exclusively via @/hooks/*`,
        );
    }

    const [customerCreate, customerDetail, opsDetail, assignedPanel, adminReports] = await Promise.all([
        readSource('src/components/mission/customer/CustomerMissionCreate.tsx'),
        readSource('src/components/mission/customer/CustomerMissionDetail.tsx'),
        readSource('src/components/mission/operations/OperationsMissionDetail.tsx'),
        readSource('src/components/mission/operations/AssignedMissionsPanel.tsx'),
        readSource('src/components/reporting/AdminReportsPanel.tsx'),
    ]);

    assert.match(customerCreate, /SavedFlightSitesBar/);
    assert.match(customerDetail, /MissionHandoverReviewCard/);
    assert.match(opsDetail, /SmartDispatchCard/);
    assert.match(opsDetail, /MissionPreflightCard/);
    assert.match(assignedPanel, /OperatorLogbookSummary/);
    assert.match(adminReports, /AdminSlaIntelligenceSection/);
});
