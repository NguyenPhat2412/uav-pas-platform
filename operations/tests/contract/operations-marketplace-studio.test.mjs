import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = rel => readFileSync(`${root}${rel}`, 'utf8');

test('S3 operations marketplace routes exist for onboarding, fleet, pilots, listings, orders, simulation, and wallet', () => {
    for (const rel of [
        'src/app/(operations)/operations/(portal)/provider/onboarding/page.tsx',
        'src/app/(operations)/operations/(portal)/provider/fleet/page.tsx',
        'src/app/(operations)/operations/(portal)/provider/pilots/page.tsx',
        'src/app/(operations)/operations/(portal)/provider/listings/page.tsx',
        'src/app/(operations)/operations/(portal)/provider/orders/page.tsx',
        'src/app/(operations)/operations/(portal)/provider/orders/[missionId]/simulation/page.tsx',
        'src/app/(operations)/operations/(portal)/provider/wallet/page.tsx',
    ]) {
        assert.equal(existsSync(`${root}${rel}`), true, `${rel} should exist`);
    }
});

test('S3 marketplace API boundary uses CONTRACT.md provider endpoints through shared apiClient', () => {
    const routes = read('src/lib/api/routes.ts');
    for (const expected of [
        '/api/v1/marketplace/provider/me',
        '/api/v1/marketplace/provider/documents',
        '/api/v1/marketplace/provider/listings',
        '/api/v1/marketplace/provider/listings/from-template',
        '/api/v1/marketplace/provider/fleet/uavs',
        '/api/v1/marketplace/provider/pilots',
        '/api/v1/marketplace/provider/orders',
        '/api/v1/marketplace/provider/wallet',
        '/api/v1/marketplace/provider/payouts',
    ]) {
        assert.match(routes, new RegExp(expected.replaceAll('/', '\\/')), expected);
    }

    const api = read('src/api/marketplace.api.ts');
    assert.match(api, /API_ROUTES\.marketplace\.providerMe/);
    assert.match(api, /API_ROUTES\.marketplace\.providerListingsFromTemplate/);
    assert.match(api, /API_ROUTES\.marketplace\.providerFleetUavs/);
    assert.match(api, /API_ROUTES\.marketplace\.providerPilots/);
    assert.match(api, /API_ROUTES\.marketplace\.providerOrderAssign/);
    assert.match(api, /API_ROUTES\.marketplace\.providerOrderStart/);
    assert.match(api, /API_ROUTES\.marketplace\.providerOrderComplete/);
    assert.match(api, /API_ROUTES\.marketplace\.providerPayouts/);
    assert.doesNotMatch(api, /\bfetch\s*\(/);
});

test('S3 wallet view shows no illustrative/demo labels and wires useRequestProviderPayout with ModalDialog', () => {
    const walletView = read('src/components/marketplace/provider/ProviderWalletView.tsx');
    assert.doesNotMatch(walletView, /Illustrative(Badge|FooterNote)/);
    assert.match(walletView, /useRequestProviderPayout/);
    assert.match(walletView, /ModalDialog/);
});

test('S3 opsMarketplace i18n catalog has identical keys across vi, en, and ja', () => {
    const keys = (o, prefix = '') =>
        Object.entries(o)
            .flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]))
            .sort();
    const [vi, en, ja] = ['vi', 'en', 'ja'].map(l =>
        JSON.parse(read(`src/messages/sections/opsMarketplace/${l}.json`)),
    );
    assert.deepEqual(keys(en), keys(vi));
    assert.deepEqual(keys(ja), keys(vi));
});

test('S3 opsMarketplace catalogs and provider components obey content-guard rules', () => {
    const banned = [
        /\bVJU\b|Việt Nhật|Viet Nhat|Vietnam[ -]Japan|日越|ĐHQG|ĐHQGHN|\bVNU\b/i,
        /tác chiến|chiến đấu|sĩ quan|chiến thuật|\btactical\b|\bcombat\b|作戦|戦闘/i,
        /\(\s*(minh hoạ|minh họa|mô phỏng|giả lập)\s*\)/i,
        /hóa đơn VAT|hoá đơn VAT|bao gồm VAT/i,
    ];
    for (const rel of [
        'src/messages/sections/opsMarketplace/vi.json',
        'src/messages/sections/opsMarketplace/en.json',
        'src/messages/sections/opsMarketplace/ja.json',
        'src/components/marketplace/provider/ProviderStudioShell.tsx',
        'src/components/marketplace/provider/ProviderOnboardingView.tsx',
        'src/components/marketplace/provider/ProviderFleetView.tsx',
        'src/components/marketplace/provider/ProviderPilotsView.tsx',
        'src/components/marketplace/provider/ProviderPilotCard.tsx',
        'src/components/marketplace/provider/ProviderListingsView.tsx',
        'src/components/marketplace/provider/ProviderOrdersView.tsx',
        'src/components/marketplace/provider/ProviderOrderCard.tsx',
        'src/components/marketplace/provider/ProviderWalletView.tsx',
        'src/components/dashboard/OperationsOverviewPanel.tsx',
    ]) {
        const text = read(rel);
        for (const pattern of banned) {
            assert.doesNotMatch(text, pattern, `${rel} must not match ${pattern}`);
        }
    }
});

test('S3 control engineer today workspace wires preflight checklist, simulation launch, and deliverable upload', () => {
    const pilotWorkspace = read('src/components/mission/operations/PilotTodayWorkspace.tsx');
    const assignedPanel = read('src/components/mission/operations/AssignedMissionsPanel.tsx');
    const marketplaceHooks = read('src/hooks/useMarketplace.ts');
    assert.match(assignedPanel, /PilotTodayWorkspace/);
    assert.match(pilotWorkspace, /MissionPreflightCard/);
    assert.match(pilotWorkspace, /\/operations\/simulation\?missionId=/);
    assert.match(pilotWorkspace, /usePilotTodayActions/);
    assert.match(marketplaceHooks, /requestMediaUpload/);
    assert.match(marketplaceHooks, /confirmMedia/);
});

test('S3 every static opsMarketplace.* translation key used in components exists in vi, en, and ja', () => {
    const [vi, en, ja] = ['vi', 'en', 'ja'].map(l =>
        JSON.parse(read(`src/messages/sections/opsMarketplace/${l}.json`)),
    );
    const lookup = (obj, path) =>
        path.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), obj);

    const componentFiles = [
        'src/components/marketplace/provider/ProviderUavSelectField.tsx',
        'src/components/marketplace/provider/ProviderStudioShell.tsx',
        'src/components/marketplace/provider/ProviderOnboardingView.tsx',
        'src/components/marketplace/provider/ProviderFleetView.tsx',
        'src/components/marketplace/provider/ProviderPilotsView.tsx',
        'src/components/marketplace/provider/ProviderPilotCard.tsx',
        'src/components/marketplace/provider/ProviderListingsView.tsx',
        'src/components/marketplace/provider/ProviderOrdersView.tsx',
        'src/components/marketplace/provider/ProviderOrderCard.tsx',
        'src/components/marketplace/provider/ProviderWalletView.tsx',
        'src/components/mission/operations/PilotTodayWorkspace.tsx',
        'src/components/dashboard/OperationsOverviewPanel.tsx',
        'src/components/simulation/SimulationConsole.tsx',
        'src/components/shared/UnifiedFloatingLauncher.tsx',
    ];

    for (const file of componentFiles) {
        const src = read(file);
        for (const match of src.matchAll(/t\('(opsMarketplace\.[a-zA-Z0-9_.]+)'/g)) {
            const key = match[1];
            assert.equal(typeof lookup(vi, key), 'string', `Missing vi key ${key} in ${file}`);
            assert.equal(typeof lookup(en, key), 'string', `Missing en key ${key} in ${file}`);
            assert.equal(typeof lookup(ja, key), 'string', `Missing ja key ${key} in ${file}`);
        }
    }
});

test('S3 responsive toast, notification popup, table headers, and localized template badges prevent 390px overflow and raw enum leak', () => {
    const toastSrc = read('src/components/ui/Toast.tsx');
    assert.match(toastSrc, /left-4\s+right-4/);
    assert.match(toastSrc, /max-w-\[calc\(100vw-2rem\)\]/);
    assert.doesNotMatch(toastSrc, /<h4[^>]*truncate/);

    const popupSrc = read('src/components/notification/popup/LiveNotificationPopupHost.tsx');
    assert.match(popupSrc, /left-4\s+right-4/);
    assert.match(popupSrc, /max-w-\[calc\(100vw-2rem\)\]/);

    const listingsSrc = read('src/components/marketplace/provider/ProviderListingsView.tsx');
    assert.match(listingsSrc, /displayLabel\(tpl\.code\)/);
    assert.match(listingsSrc, /serviceName\(tpl\)/);

    const dataTableSrc = read('src/components/data/DataTable.tsx');
    assert.match(dataTableSrc, /px-4 py-3 whitespace-nowrap/);
});

test('S3 unified floating launcher, 2-line UAV combobox, outline disabled-when-unchanged save assignment, and single footer note are wired', () => {
    const shellSrc = read('src/components/layout/AppShell.tsx');
    assert.match(shellSrc, /UnifiedFloatingLauncher/);
    assert.match(shellSrc, /OperationsSupportQuickDock\s+hideLauncher/);
    assert.match(shellSrc, /AssistantWidget\s+portal="OPERATIONS"\s+hideLauncher/);
    assert.match(shellSrc, /pb-20/);

    // The order card markup lives in ProviderOrderCard; the view owns state and handlers.
    const ordersSrc = read('src/components/marketplace/provider/ProviderOrdersView.tsx') +
        read('src/components/marketplace/provider/ProviderOrderCard.tsx');
    assert.match(ordersSrc, /ProviderUavSelectField/);
    assert.match(ordersSrc, /variant="outline"/);
    assert.match(ordersSrc, /disabled=\{!hasAssignmentChanged\s*\|\|\s*!selectedUavId/);
    assert.match(ordersSrc, /formatProviderConflictError/);
    assert.doesNotMatch(ordersSrc, /Illustrative(Badge|FooterNote)/);

    for (const rel of [
        'src/components/marketplace/provider/ProviderFleetView.tsx',
        'src/components/marketplace/provider/ProviderPilotsView.tsx',
        'src/components/marketplace/provider/ProviderListingsView.tsx',
        'src/components/marketplace/provider/ProviderWalletView.tsx',
    ]) {
        // Production money figures are real: no demo/illustrative disclaimers.
        assert.doesNotMatch(read(rel), /Illustrative(Badge|FooterNote)/, `${rel} must not render illustrative/demo labels`);
    }
});




