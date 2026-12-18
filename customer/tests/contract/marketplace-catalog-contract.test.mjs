import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel) => readFileSync(`${root}${rel}`, 'utf8');

function flattenKeys(obj, prefix = '', out = new Map()) {
    for (const [k, v] of Object.entries(obj ?? {})) {
        const next = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
            flattenKeys(v, next, out);
        } else {
            out.set(next, v);
        }
    }
    return out;
}

test('customerPro marketplaceShop and customer nav catalogs maintain 100% vi/en/ja parity', () => {
    for (const dir of ['src/messages/sections/customerPro', 'src/messages/customer']) {
        const vi = flattenKeys(JSON.parse(read(`${dir}/vi.json`)));
        const en = flattenKeys(JSON.parse(read(`${dir}/en.json`)));
        const ja = flattenKeys(JSON.parse(read(`${dir}/ja.json`)));

        assert.deepEqual([...en.keys()].sort(), [...vi.keys()].sort(), `${dir}: en keys must match vi`);
        assert.deepEqual([...ja.keys()].sort(), [...vi.keys()].sort(), `${dir}: ja keys must match vi`);
        for (const [key, val] of [...vi.entries(), ...en.entries(), ...ja.entries()]) {
            assert.equal(typeof val, 'string', `${dir}:${key} must be string`);
            assert.ok(val.trim().length > 0, `${dir}:${key} must be non-empty`);
        }
    }
});

test('customer-facing marketplace and portal screens hide fleet names, stay <= 300 lines, and wire PageSkeleton', () => {
    const customerFacingFiles = [
        'src/components/marketplace/catalog/MarketplaceListingCard.tsx',
        'src/components/marketplace/catalog/PublicListingDetail.tsx',
        'src/components/marketplace/catalog/ListingBookingCalculator.tsx',
        'src/components/marketplace/booking/CustomerServiceDetailView.tsx',
        'src/components/marketplace/booking/ProjectSubscriptionWizardDialog.tsx',
        'src/components/marketplace/booking/ProjectSubscriptionStepPanels.tsx',
        'src/components/marketplace/shop/CustomerShopCatalogView.tsx',
        'src/components/marketplace/escrow/CustomerMissionMarketplaceCard.tsx',
        'src/components/marketplace/escrow/CustomerMissionRfqBids.tsx',
        'src/components/mission/customer/MissionMarketplaceBanner.tsx',
    ];
    for (const file of customerFacingFiles) {
        const content = read(file);
        assert.doesNotMatch(content, /providerDisplayName/, `${file} must not render providerDisplayName`);
        assert.doesNotMatch(content, /providerSlug/, `${file} must not expose providerSlug`);
        assert.doesNotMatch(content, /href=.*\/providers\//, `${file} must not link to /providers/ storefront`);
    }

    const s2NewOrUpdatedComponents = [
        'src/components/marketplace/shop/CustomerShopHeroBanner.tsx',
        'src/components/marketplace/shop/CustomerShopCategoryStrip.tsx',
        'src/components/marketplace/shop/CustomerShopCatalogView.tsx',
        'src/components/marketplace/booking/CustomerServiceDetailView.tsx',
        'src/components/marketplace/booking/ProjectSubscriptionWizardDialog.tsx',
        'src/components/marketplace/booking/ProjectSubscriptionStepPanels.tsx',
        'src/components/project/CustomerProjectsView.tsx',
        'src/components/project/ProjectSubscriptionsSection.tsx',
        'src/components/project/ProjectUpsertDialog.tsx',
        'src/components/mission/customer/OrderStatusBar.tsx',
        'src/components/mission/customer/OrderDeliveryTrackingCard.tsx',
        'src/components/mission/customer/CustomerMissionsList.tsx',
        'src/components/mission/customer/CustomerMissionDetail.tsx',
        'src/components/dashboard/CustomerShopeeHome.tsx',
        'src/components/profile/ProfileQuickGrid.tsx',
        'src/components/shared/IllustratedEmptyState.tsx',
    ];
    for (const file of s2NewOrUpdatedComponents) {
        const lineCount = read(file).split('\n').length;
        assert.ok(lineCount <= 300, `${file} has ${lineCount} lines (must be <= 300)`);
    }

    assert.match(read('src/components/project/CustomerProjectsView.tsx'), /IllustratedEmptyState/);
    assert.match(read('src/components/mission/customer/CustomerMissionsList.tsx'), /IllustratedEmptyState/);
    assert.match(read('src/components/customer/CustomerLayout.tsx'), /notifyToast:\s*true/);
    assert.match(read('src/app/(public)/services/[slug]/page.tsx'), /buildPublicServiceMetadata/);

    const toastSrc = read('src/components/ui/Toast.tsx');
    assert.match(toastSrc, /right-4 left-4/);
    assert.match(toastSrc, /max-w-\[calc\(100vw-2rem\)\]/);
    assert.doesNotMatch(toastSrc, /<h4[^>]*\btruncate\b/);
    assert.doesNotMatch(read('tailwind.config.mjs'), /translateX\(115%\)/);

    for (const noTruncatePrimaryLabelFile of [
        'src/components/dashboard/CustomerShopeeHome.tsx',
        'src/components/mission/customer/OrderStatusBar.tsx',
        'src/components/marketplace/shop/CustomerShopCategoryStrip.tsx',
        'src/components/marketplace/shop/CustomerShopHeroBanner.tsx',
        'src/components/profile/ProfileQuickGrid.tsx',
        'src/components/weather/HomeWeatherWidget.tsx',
    ]) {
        assert.doesNotMatch(
            read(noTruncatePrimaryLabelFile),
            /\btruncate\b/,
            `${noTruncatePrimaryLabelFile} must not truncate primary icon/widget labels with ellipsis`,
        );
    }

    const sidebar = read('src/config/sidebar-routes.ts');
    assert.match(sidebar, /href:\s*'\/customer\/missions'/);
    assert.match(sidebar, /aliases:\s*\['\/customer\/orders',\s*'\/customer\/projects'\]/);
    assert.doesNotMatch(sidebar, /\/customer\/provider\/onboarding/);

    const publicHeader = read('src/components/marketing/PublicHeader.tsx');
    assert.match(publicHeader, /whitespace-nowrap/);
    assert.match(publicHeader, /moreMenu/);
    assert.match(publicHeader, /hidden whitespace-nowrap.*2xl:block/);

    for (const skeletonScreen of [
        'src/components/customer/CustomerLayout.tsx',
        'src/components/mission/customer/CustomerMissionDetail.tsx',
        'src/components/billing/CustomerBillingPanel.tsx',
        'src/components/notification/inbox/CustomerNotificationsPanel.tsx',
        'src/components/profile/Profile.tsx',
    ]) {
        assert.match(read(skeletonScreen), /PageSkeleton/, `${skeletonScreen} must use PageSkeleton`);
    }

    const categoriesSrc = read('src/lib/marketplace/service-categories.ts');
    assert.doesNotMatch(categoriesSrc, /from\s+['"](?:lucide-react|react)['"]/, 'service-categories.ts must stay pure TS for mobile sync-shared');
    assert.match(categoriesSrc, /export const SERVICE_CATEGORIES/);
    assert.match(categoriesSrc, /export const WEB_SERVICE_CATEGORIES/);
});
