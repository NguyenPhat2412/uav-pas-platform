import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';

const srcDir = new URL('../../src/', import.meta.url).pathname;
const read = rel => readFileSync(`${srcDir}${rel}`, 'utf8');

test('S1 overnight routes & Shopee marketplace screens are wired end-to-end', () => {
    const requiredRoutes = [
        'app/customer/projects/create.tsx',
        'app/customer/projects/[id]/index.tsx',
        'app/customer/projects/[id]/edit.tsx',
        'app/customer/marketplace/subscribe.tsx',
        'app/customer/orders/index.tsx',
        'app/customer/orders/[id]/tracking.tsx',
        'app/customer/provider/pilots.tsx',
    ];
    for (const rel of requiredRoutes) {
        assert.ok(existsSync(`${srcDir}${rel}`), `missing S1 route: ${rel}`);
    }

    const tabsLayout = read('app/customer/(tabs)/_layout.tsx');
    assert.match(tabsLayout, /mobile\.overnight\.navProjects/);

    const wizard = read('components/marketplace/catalog/ProjectSubscriptionWizardScreen.tsx');
    assert.match(wizard, /SubscriptionWizardStepper/);
    assert.match(wizard, /ProjectZoneMapField/);
    assert.match(wizard, /SubscriptionScheduleConfirmCard/);

    const tracking = read('components/order/OrderTrackingScreen.tsx');
    assert.match(tracking, /useOrderTracking/);
    assert.match(tracking, /formatTrackingLink/);

    const login = read('components/auth/LoginScreen.tsx');
    assert.match(login, /SocialSignInRow/);
    assert.match(login, /googlePrimaryHint/);

    const appJson = JSON.parse(readFileSync(new URL('../../app.json', import.meta.url), 'utf8'));
    assert.equal(appJson.expo.ios.usesAppleSignIn, true);
    assert.ok(appJson.expo.plugins.includes('expo-apple-authentication'));

    const authApi = readFileSync(new URL('../../src/api/auth.api.ts', import.meta.url), 'utf8');
    assert.match(authApi, /loginWithApple:/);
    assert.match(authApi, /API_ROUTES\.auth\.apple/);

    const socialRow = readFileSync(new URL('../../src/components/auth/SocialSignInRow.tsx', import.meta.url), 'utf8');
    assert.match(socialRow, /<GoogleSignInButton/);
    assert.match(socialRow, /<AppleSignInButton/);
    assert.match(socialRow, /flexDirection:\s*'row'/);

    const loginScreen = readFileSync(new URL('../../src/components/auth/LoginScreen.tsx', import.meta.url), 'utf8');
    const registerScreen = readFileSync(new URL('../../src/components/auth/RegisterScreen.tsx', import.meta.url), 'utf8');
    assert.match(loginScreen, /<SocialSignInRow/);
    assert.match(registerScreen, /<SocialSignInRow\s+mode="signup"/);
});

test('S1 offline cache, 320pt/xlarge responsive layout, and customer fleet anonymization guards', () => {
    const queryCache = read('lib/storage/query-cache.ts');
    assert.match(queryCache, /owner === 'public-listings'/);
    assert.match(queryCache, /owner === 'public-listing'/);

    const customerOrders = read('components/order/CustomerOrdersScreen.tsx');
    assert.match(customerOrders, /<OfflineBanner\s*\/>/);
    assert.match(customerOrders, /list\.isError && orders\.length === 0/);

    const homeHero = read('components/home/MarketplaceSearchHero.tsx');
    assert.match(homeHero, /onLayout=/);

    const providerHub = read('components/marketplace/provider/ProviderHubScreen.tsx');
    assert.doesNotMatch(providerHub, /\/customer\/providers\/\[slug\]/);

    const inspectionReport = read('components/mission/MobileMissionInspectionReportCard.tsx');
    assert.match(inspectionReport, /const isCustomer = portal === 'customer'/);

    // #2: Cover resolver never falls back to shared photos when null and blocks USGS logo assets
    const coverSrc = read('components/marketplace/catalog/listing-cover.ts');
    assert.match(coverSrc, /if \(!raw \|\| BLOCKED_LOGO_COVER_RE\.test\(raw\)\)/);
    assert.match(coverSrc, /usgs\|plum-island\|yosemite\|data-collection-corridor/);
    assert.equal(existsSync(new URL('../../assets/services/data-collection-corridor.webp', import.meta.url).pathname), false);

    // #3: NativeTabs / ScrollView automatic bottom clearance (no magic 120/128 numbers)
    const uiSrc = read('components/ui/index.tsx');
    assert.match(uiSrc, /contentInsetAdjustmentBehavior=\{isTabRoot \? 'automatic' : 'never'\}/);
    assert.doesNotMatch(uiSrc, /isTabRoot \? 128/);
    const tabStackSrc = read('components/layout/TabStack.tsx');
    assert.match(tabStackSrc, /bottom:\s*'automatic'/);

    // #4: OrderTrackingScreen draws waypoints (dashed) + track (solid), rotates UAV marker, fits bounds, and handles flight complete
    const trackingScreen = read('components/order/OrderTrackingScreen.tsx');
    assert.match(trackingScreen, /lineDashPattern=\{\[6,\s*5\]\}/);
    assert.match(trackingScreen, /headingDeg/);
    assert.match(trackingScreen, /fitToCoordinates/);
    assert.match(trackingScreen, /flightDoneAwaitingHandover/);

    // #5: RFQ UI entry points hidden while API client functions stay intact
    const providerOrders = read('components/marketplace/provider/ProviderOrdersScreen.tsx');
    assert.doesNotMatch(providerOrders, /tabOpenRfq/);
    assert.doesNotMatch(providerOrders, /ProviderRfqBidForm/);
    const detailScreen = read('components/marketplace/catalog/MarketplaceListingDetailScreen.tsx');
    assert.doesNotMatch(detailScreen, /needCustomQuote/);
    const apiSrc = read('api/marketplace.api.ts');
    assert.match(apiSrc, /listOpenRfqs:/);

    // #8: Shared service categories wired
    const showcaseSrc = read('components/home/ServiceCategoryShowcase.tsx');
    assert.match(showcaseSrc, /@\/shared\/lib\/marketplace\/service-categories/);
    const servicesSrc = read('components/catalog/ServicesScreen.tsx');
    assert.match(servicesSrc, /WEB_SERVICE_CATEGORIES/);
});

test('S1 VoiceOver a11y & ORDER_UPDATED realtime sync across Home, Projects, and Tracking', () => {
    // 1. Every <Pressable ...> in S1 screens & shared controls must carry an explicit accessibilityLabel
    const s1A11yFiles = [
        'components/home/HomeScreen.tsx',
        'components/home/MarketplaceSearchHero.tsx',
        'components/home/ServiceCategoryShowcase.tsx',
        'components/home/OrderStatusBarCard.tsx',
        'components/home/ProjectPackagePromoCard.tsx',
        'components/project/ProjectListScreen.tsx',
        'components/project/ProjectFormScreen.tsx',
        'components/project/ProjectDetailScreen.tsx',
        'components/project/ProjectZoneMapField.tsx',
        'components/marketplace/catalog/ListingStickyActionBar.tsx',
        'components/marketplace/catalog/MarketplaceListingDetailScreen.tsx',
        'components/marketplace/catalog/ProjectSubscriptionWizardScreen.tsx',
        'components/marketplace/catalog/SubscriptionScheduleConfirmCard.tsx',
        'components/order/CustomerOrdersScreen.tsx',
        'components/order/OrderTrackingScreen.tsx',
        'components/marketplace/provider/ProviderHubScreen.tsx',
        'components/marketplace/provider/ProviderPilotsScreen.tsx',
        'components/marketplace/provider/ProviderTemplateQuickCard.tsx',
        'components/marketplace/provider/ProviderOrderAssignBox.tsx',
        'components/marketplace/provider/ProviderWalletScreen.tsx',
        'components/mission/CustomerHandoverReviewCard.tsx',
        'components/mission/MobileMissionInspectionReportCard.tsx',
        'components/auth/LoginScreen.tsx',
        'components/layout/AppHeader.tsx',
        'components/ui/GlassSelect.tsx',
        'components/ui/index.tsx',
    ];

    function findOpeningPressableTags(source) {
        const tags = [];
        const needle = '<Pressable';
        let idx = source.indexOf(needle);
        while (idx !== -1) {
            const after = source[idx + needle.length];
            if (after && /[A-Za-z0-9_]/.test(after)) {
                idx = source.indexOf(needle, idx + needle.length);
                continue;
            }
            let pos = idx + needle.length;
            let braceDepth = 0;
            let inStr = null;
            while (pos < source.length) {
                const ch = source[pos];
                if (inStr) {
                    if (ch === '\\') pos += 1;
                    else if (ch === inStr) inStr = null;
                } else if (ch === '\'' || ch === '"' || ch === '`') {
                    inStr = ch;
                } else if (ch === '{') {
                    braceDepth += 1;
                } else if (ch === '}') {
                    braceDepth = Math.max(0, braceDepth - 1);
                } else if (ch === '>' && braceDepth === 0) {
                    tags.push(source.slice(idx, pos + 1));
                    break;
                }
                pos += 1;
            }
            idx = source.indexOf(needle, pos + 1);
        }
        return tags;
    }

    for (const rel of s1A11yFiles) {
        const content = read(rel);
        for (const tag of findOpeningPressableTags(content)) {
            assert.match(tag, /\baccessibilityLabel=/, `${rel} has <Pressable> without accessibilityLabel: ${tag}`);
            assert.match(tag, /\baccessibilityRole=/, `${rel} has <Pressable> without accessibilityRole: ${tag}`);
        }
    }

    // 2. ORDER_UPDATED realtime sync is wired across CustomerLayout, Home, Projects, Missions, and Flight Tracking
    const customerLayout = read('app/customer/_layout.tsx');
    assert.match(customerLayout, /useOrderRealtimeSync\(\{notifyToast:\s*true\}\)/);

    const ordersHook = read('hooks/useOrders.ts');
    assert.match(ordersHook, /realtimeWs\.syncAccessToken/);
    assert.match(ordersHook, /frame\.type !== 'ORDER_UPDATED'/);
    assert.match(ordersHook, /projectKeys\.all\(userId\)/);
    assert.match(ordersHook, /projectKeys\.orderTracking\(userId,\s*resolvedId\)/);
    assert.match(ordersHook, /describeOrderRealtimeToast/);

    const projectsHook = read('hooks/useProjects.ts');
    assert.match(projectsHook, /useOrderRealtimeSync\(\)/);

    const missionsHook = read('hooks/useCustomerMissions.ts');
    assert.match(missionsHook, /useOrderRealtimeSync/);
});
