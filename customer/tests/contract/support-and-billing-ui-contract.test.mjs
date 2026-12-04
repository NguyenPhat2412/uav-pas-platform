import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('support and billing components keep <= 300 lines, zero emerald classes, and non-overlapping portal dock', () => {
    const dirs = ['src/components/support', 'src/components/billing'];
    for (const dir of dirs) {
        for (const name of fs.readdirSync(path.join(root, dir))) {
            if (!name.endsWith('.tsx')) continue;
            const rel = `${dir}/${name}`;
            const content = read(rel);
            const lineCount = content.split('\n').length;
            assert.ok(lineCount <= 300, `${rel} must stay <= 300 lines (got ${lineCount})`);
            assert.doesNotMatch(content, /\bemerald-/, `${rel} must not contain forbidden emerald-* classes`);
        }
    }
    const customerLayout = read('src/components/customer/CustomerLayout.tsx');
    assert.ok(customerLayout.split('\n').length <= 300, 'CustomerLayout.tsx must stay <= 300 lines');
    assert.match(customerLayout, /<PublicSupportWidget\s+mode="portal"\s+hideLauncher\s*\/>/);
    assert.match(customerLayout, /<AssistantWidget\s+portal="CUSTOMER"\s+hideLauncher\s*\/>/);
    assert.match(customerLayout, /<UnifiedFloatingLauncher\s*\/>/);

    const unified = read('src/components/shared/UnifiedFloatingLauncher.tsx');
    assert.ok(unified.split('\n').length <= 300, 'UnifiedFloatingLauncher.tsx must stay <= 300 lines');
    assert.match(unified, /OPEN_SUPPORT_WIDGET_EVENT/, 'UnifiedFloatingLauncher dispatches support widget open event');
    assert.match(unified, /OPEN_ASSISTANT_WIDGET_EVENT/, 'UnifiedFloatingLauncher dispatches assistant widget open event');

    const launcher = read('src/components/support/PublicSupportLauncher.tsx');
    assert.ok(launcher.split('\n').length <= 120, 'PublicSupportLauncher remains a single compact button');

    const buttonUi = read('src/components/ui/Button.tsx');
    assert.match(buttonUi, /\bwhitespace-nowrap\b/, 'Button primitive prevents multi-line text spill inside table cells');
    assert.match(buttonUi, /\bmin-h-9\b/, 'Button primitive uses min-height rather than rigid height');

    const invoicesCard = read('src/components/billing/CustomerBillingInvoicesCard.tsx');
    assert.doesNotMatch(invoicesCard, /(?:^|[\s"])h-8(?=[\s"])/, 'Invoice action buttons use min-h-8 instead of rigid h-8');
    assert.match(invoicesCard, /min-h-8/, 'Invoice action buttons use min-h-8');

    const globalsCss = read('src/styles/globals.css');
    assert.match(globalsCss, /padding-bottom:\s*5\.5rem/, 'Portal workspace reserves bottom scroll clearance for unified launcher');
});
