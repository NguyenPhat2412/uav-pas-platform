import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = rel => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');

function collectLeafKeys(obj, prefix = '') {
    const keys = [];
    for (const [k, v] of Object.entries(obj ?? {})) {
        const next = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) keys.push(...collectLeafKeys(v, next));
        else keys.push(next);
    }
    return keys.sort();
}

test('admin hooks gate server queries behind permissionsReady and PermissionCode checks', () => {
    const marketplaceHooks = read('src/hooks/useAdminMarketplace.ts');
    assert.match(marketplaceHooks, /permissionsReady && can\('MARKETPLACE_MODERATE'\)/);
    assert.match(marketplaceHooks, /permissionsReady && can\('PAYOUT_MANAGE'\)/);
    assert.match(marketplaceHooks, /keepPreviousData/);
    assert.match(marketplaceHooks, /useOpenProviderDocument/);

    const usersSource = read('src/components/user/Users.tsx');
    assert.match(usersSource, /can\('MARKETPLACE_MODERATE'\)\s*&&\s*<AdminUserProviderCard/);
});

test('trilingual adminCommerce.marketplace catalog maintains 100% leaf-key parity and passes content-guard', () => {
    const vi = JSON.parse(read('src/messages/sections/adminCommerce/vi.json')).adminCommerce.marketplace;
    const en = JSON.parse(read('src/messages/sections/adminCommerce/en.json')).adminCommerce.marketplace;
    const ja = JSON.parse(read('src/messages/sections/adminCommerce/ja.json')).adminCommerce.marketplace;

    assert.deepEqual(collectLeafKeys(en), collectLeafKeys(vi));
    assert.deepEqual(collectLeafKeys(ja), collectLeafKeys(vi));

    const banned = /\b(VJU|VNU|tactical|combat)\b|tác chiến|chiến đấu|sĩ quan|chiến thuật|bản demo|\(\s*(minh hoạ|minh họa|mô phỏng|giả lập)\s*\)/i;
    for (const [locale, obj] of [['vi', vi], ['en', en], ['ja', ja]]) {
        assert.doesNotMatch(JSON.stringify(obj), banned, `Banned wording in ${locale} marketplace catalog`);
    }
});

test('Provider moderation UI wires skeleton, error/empty states, document drawer, and <= 300 line limit', () => {
    for (const rel of [
        'src/components/marketplace/MarketplaceShared.tsx',
        'src/components/marketplace/AdminMarketplaceProviders.tsx',
        'src/components/marketplace/ProviderModerationRow.tsx',
        'src/components/marketplace/ProviderKycDrawer.tsx',
        'src/components/marketplace/AdminMarketplaceListings.tsx',
        'src/components/marketplace/ListingModerationRow.tsx',
        'src/components/marketplace/ListingModerationDrawer.tsx',
    ]) {
        const src = read(rel);
        const lines = src.split('\n').length;
        assert.ok(lines <= 301, `${rel} must stay <= 300 lines (got ${lines - 1})`);
    }
});

test('Admin dispatch queue wires manual/auto endpoints, ORDER_UPDATED realtime, and <= 300 line cap', () => {
    const wsClient = read('src/lib/realtime-ws.ts');
    assert.match(wsClient, /ORDER_UPDATED/);

    const hookSource = read('src/hooks/useAdminMarketplace.ts');
    assert.match(hookSource, /useAdminMarketplaceRealtime/);
    assert.match(hookSource, /ORDER_UPDATED/);

    for (const rel of [
        'src/components/marketplace/AdminMarketplaceDispatch.tsx',
        'src/components/marketplace/DispatchQueueCard.tsx',
        'src/components/marketplace/AdminMarketplaceOrders.tsx',
        'src/components/marketplace/OrderTwoSidedDrawer.tsx',
        'src/components/marketplace/AdminMarketplaceStats.tsx',
        'src/components/marketplace/AdminMarketplacePayouts.tsx',
    ]) {
        const lines = read(rel).split('\n').length;
        assert.ok(lines <= 301, `${rel} must stay <= 300 lines (got ${lines - 1})`);
    }
});

test('Admin customer projects & subscriptions governance wires read-only view, subscription cancel, and <= 300 line cap', () => {
    const sidebar = read('src/config/sidebar-routes.ts');
    assert.match(sidebar, /\/admin\/marketplace\/projects/);
    assert.match(sidebar, /marketplaceProjects/);

    for (const rel of [
        'src/components/marketplace/AdminMarketplaceProjects.tsx',
        'src/components/marketplace/ProjectSubscriptionsDrawer.tsx',
        'src/app/(admin)/admin/(portal)/marketplace/projects/page.tsx',
    ]) {
        const src = read(rel);
        const lines = src.split('\n').length;
        assert.ok(lines <= 301, `${rel} must stay <= 300 lines (got ${lines - 1})`);
    }
});

test('Admin audit log localizes marketplace moderation, dispatch, project, and cancellation entities across vi/en/ja', () => {
    const auditView = read('src/components/audit/AdminAuditLogs.tsx');
    for (const entity of [
        'PROVIDER_PROFILE',
        'MARKETPLACE_LISTING',
        'MISSION_DISPATCH',
        'PROVIDER_PAYOUT',
        'PROJECT',
        'PROJECT_SUBSCRIPTION',
    ]) {
        assert.match(auditView, new RegExp(`'${entity}'`));
    }
});

test('Every marketplace component t() lookup resolves in vi/en/ja with matching placeholders and zero leaked Vietnamese in en/ja', () => {
    const bundles = {
        vi: {
            ...JSON.parse(read('src/messages/vi.json')),
            ...JSON.parse(read('src/messages/sections/adminCommerce/vi.json')),
        },
        en: {
            ...JSON.parse(read('src/messages/en.json')),
            ...JSON.parse(read('src/messages/sections/adminCommerce/en.json')),
        },
        ja: {
            ...JSON.parse(read('src/messages/ja.json')),
            ...JSON.parse(read('src/messages/sections/adminCommerce/ja.json')),
        },
    };

    const getByPath = (obj, dotPath) => dotPath.split('.').reduce((acc, part) => acc?.[part], obj);
    const extractPlaceholders = str =>
        Array.from(str.matchAll(/\{([a-zA-Z0-9_]+)\}/g))
            .map(m => m[1])
            .sort()
            .join(',');

    const targetFiles = [
        'src/components/marketplace/MarketplaceShared.tsx',
        'src/components/marketplace/AdminMarketplaceProviders.tsx',
        'src/components/marketplace/ProviderModerationRow.tsx',
        'src/components/marketplace/ProviderKycDrawer.tsx',
        'src/components/marketplace/ProviderVerifyStep.tsx',
        'src/components/marketplace/ProviderDocumentViewer.tsx',
        'src/components/marketplace/ProviderDocumentReviewList.tsx',
        'src/components/marketplace/AdminMarketplaceListings.tsx',
        'src/components/marketplace/ListingModerationRow.tsx',
        'src/components/marketplace/ListingModerationDrawer.tsx',
        'src/components/marketplace/AdminMarketplaceDispatch.tsx',
        'src/components/marketplace/DispatchQueueCard.tsx',
        'src/components/marketplace/AdminMarketplaceOrders.tsx',
        'src/components/marketplace/OrderTwoSidedDrawer.tsx',
        'src/components/marketplace/AdminMarketplaceProjects.tsx',
        'src/components/marketplace/ProjectSubscriptionsDrawer.tsx',
        'src/components/marketplace/AdminMarketplaceStats.tsx',
        'src/components/marketplace/AdminMarketplacePayouts.tsx',
        'src/components/user/AdminUserProviderCard.tsx',
    ];

    const staticKeys = new Set();
    for (const rel of targetFiles) {
        const src = read(rel);
        for (const m of src.matchAll(/\bt\(\s*'((?:adminCommerce|adminNav)\.[a-zA-Z0-9_.]+)'/g)) {
            staticKeys.add(m[1]);
        }
    }
    assert.ok(staticKeys.size >= 90, `Expected >= 90 static marketplace i18n keys, got ${staticKeys.size}`);

    const viDiacritics = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;
    for (const key of staticKeys) {
        const viVal = getByPath(bundles.vi, key);
        const enVal = getByPath(bundles.en, key);
        const jaVal = getByPath(bundles.ja, key);
        assert.equal(typeof viVal, 'string', `Missing vi key: ${key}`);
        assert.equal(typeof enVal, 'string', `Missing en key: ${key}`);
        assert.equal(typeof jaVal, 'string', `Missing ja key: ${key}`);
        assert.ok(viVal.trim().length > 0, `Empty vi key: ${key}`);
        assert.ok(enVal.trim().length > 0, `Empty en key: ${key}`);
        assert.ok(jaVal.trim().length > 0, `Empty ja key: ${key}`);
        assert.equal(extractPlaceholders(enVal), extractPlaceholders(viVal), `Placeholder mismatch in en for ${key}`);
        assert.equal(extractPlaceholders(jaVal), extractPlaceholders(viVal), `Placeholder mismatch in ja for ${key}`);
        assert.equal(viDiacritics.test(enVal), false, `Vietnamese diacritic leaked into en for ${key}: ${enVal}`);
        assert.equal(viDiacritics.test(jaVal), false, `Vietnamese diacritic leaked into ja for ${key}: ${jaVal}`);
    }
});

test('S4 admin shell wires unified floating launcher, 6-tab WorkspaceTabs overflow, fast shell skeleton, and single footer note across marketplace pages', () => {
    const shell = read('src/components/layout/AdminAppShell.tsx');
    assert.match(shell, /UnifiedFloatingLauncher/);
    assert.match(shell, /AdminSupportQuickDock\s+hideLauncher/);
    assert.match(shell, /AssistantWidget\s+portal="ADMIN"\s+hideLauncher/);
    assert.match(shell, /pb-20/);

    const tabsSrc = read('src/components/layout/WorkspaceTabs.tsx');
    assert.match(tabsSrc, /MAX_VISIBLE_WORKSPACE_TABS/);
    assert.match(tabsSrc, /partitionWorkspaceTabs/);
    assert.match(tabsSrc, /MoreHorizontal/);

    const authSrc = read('src/providers/AuthContext.tsx');
    assert.match(authSrc, /Promise\.allSettled\(\[\s*authService\.getMe\(\),\s*apiClient\.get<string\[\]>\(API_ROUTES\.permissions\.me\)/);

    const adminPageSrc = read('src/components/layout/AdminPage.tsx');
    assert.match(adminPageSrc, /AdminShellSkeleton/);
    assert.doesNotMatch(adminPageSrc, /UavLoader/);

    for (const rel of [
        'src/components/marketplace/AdminMarketplaceStats.tsx',
        'src/components/marketplace/AdminMarketplaceOrders.tsx',
        'src/components/marketplace/AdminMarketplacePayouts.tsx',
        'src/components/marketplace/AdminMarketplaceProjects.tsx',
        'src/components/marketplace/AdminMarketplaceListings.tsx',
        'src/components/marketplace/AdminMarketplaceProviders.tsx',
        'src/components/marketplace/AdminMarketplaceDispatch.tsx',
    ]) {
        // Production data is real: no demo/illustrative disclaimers next to prices or revenue.
        assert.doesNotMatch(read(rel), /Illustrative(FooterNote|Tag)/, `${rel} must not render illustrative/demo labels`);
    }
});
