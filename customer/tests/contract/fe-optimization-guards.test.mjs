import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function read(relPath) {
    return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function collectFiles(dir, out = []) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) collectFiles(full, out);
        else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
}

test('customer next.config.ts hardens production build (no browser source maps, strips console, modern image formats)', () => {
    const cfg = read('next.config.ts');
    assert.match(cfg, /productionBrowserSourceMaps:\s*false/);
    assert.match(cfg, /removeConsole:/);
    assert.match(cfg, /image\/avif/);
    assert.match(cfg, /image\/webp/);
});

test('customer globals.css prevents horizontal overflow, wraps paragraphs cleanly, and drops unused Material Symbols font', () => {
    const css = read('src/styles/globals.css');
    assert.match(css, /overflow-x-clip/);
    assert.match(css, /text-pretty/);
    assert.doesNotMatch(css, /Material\+Symbols\+Outlined/);
    assert.doesNotMatch(css, /data-portal="operations"/);
});

test('customer src contains zero console.log statements and zero dead Heatmap/AppLogo exports', () => {
    const files = collectFiles(path.join(ROOT, 'src'));
    const consoleHits = files.filter(f => /\bconsole\.log\s*\(/.test(fs.readFileSync(f, 'utf8')));
    assert.deepEqual(consoleHits, [], 'No console.log allowed in customer/src');
    assert.doesNotMatch(read('src/components/dashboard/AdminCharts.tsx'), /export function Heatmap\b/);
    assert.doesNotMatch(read('src/components/shared/index.tsx'), /export function AppLogo\b/);
});

test('ProviderStudioShell does not link to non-existent /providers/[slug] route', () => {
    const shell = read('src/components/marketplace/provider/ProviderStudioShell.tsx');
    assert.doesNotMatch(shell, /href=\{`\/providers\//);
});

test('customer Profile omits stray developer handle and duplicate inline success banner', () => {
    const profile = read('src/components/profile/Profile.tsx');
    assert.doesNotMatch(profile, /NguyenPhat2412/);
    assert.doesNotMatch(profile, /setSuccess\(/);
});

test('customer API-backed search screens debounce keyword queries', () => {
    assert.ok(fs.existsSync(path.join(ROOT, 'src/hooks/useDebouncedValue.ts')));
    assert.match(read('src/components/marketplace/catalog/PublicMarketplaceCatalog.tsx'), /useDebouncedValue/);
    assert.match(read('src/components/project/CustomerProjectsView.tsx'), /useDebouncedValue/);
});

test('customer Vietnamese UI catalogs and marketing copy do not leak internal jargon', () => {
    const combined = [
        read('src/messages/vi.json'),
        read('src/messages/customer/vi.json'),
        read('src/messages/sections/customerPro/vi.json'),
        read('src/messages/sections/publicSite/vi.json'),
        read('src/content/marketing/solution-details.ts'),
        read('src/content/marketing/service-details.ts'),
    ].join('\n');
    for (const term of ['AES-256-GCM', 'UavTelemetryHud', 'qua WebSocket', 'Signed URL', 'mảng JSON', 'RBAC', 'Webhook HMAC']) {
        assert.equal(combined.includes(term), false, `Found leaked technical jargon in VI customer copy: ${term}`);
    }
});

test('customer booking/project/provider forms use ProvinceSelect and LocationPicker uses drag-and-drop without lat/lng or basemap clutter', () => {
    const stepPanels = read('src/components/marketplace/booking/ProjectSubscriptionStepPanels.tsx');
    const upsertDialog = read('src/components/project/ProjectUpsertDialog.tsx');
    const providerListingForm = read('src/components/marketplace/provider/ProviderListingForm.tsx');
    const providerOnboarding = read('src/components/marketplace/provider/ProviderOnboardingView.tsx');
    const filterBar = read('src/components/marketplace/catalog/MarketplaceFilterBar.tsx');
    const locationPicker = read('src/components/mission/customer/LocationPicker.tsx');
    const locationControls = read('src/components/mission/customer/LocationPickerControls.tsx');
    const pickerHelpers = read('src/components/mission/customer/location-picker-helpers.ts');

    for (const src of [stepPanels, upsertDialog, providerListingForm, providerOnboarding, filterBar]) {
        assert.match(src, /ProvinceSelect/);
    }
    assert.doesNotMatch(stepPanels, /QUICK_REGION_PRESETS/);
    assert.doesNotMatch(stepPanels, /marketplaceShop\.areaHint/);
    assert.doesNotMatch(locationPicker, /mission-latitude|mission-longitude/);
    assert.doesNotMatch(locationControls, /planner-basemap|planner\.basemap/);
    assert.match(pickerHelpers, /draggable/);
    assert.match(pickerHelpers, /L\.circle\(/);
});
