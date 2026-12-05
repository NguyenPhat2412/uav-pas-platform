import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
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

test('infrastructure email subcomponents stay <= 300 lines and maintain trilingual catalog parity', () => {
    for (const rel of [
        'src/components/infrastructure/data/EmailPanel.tsx',
        'src/components/infrastructure/data/MailOtpConfigSection.tsx',
        'src/components/infrastructure/data/OtpSupportMonitorSection.tsx',
        'src/components/billing/invoices/AdminInvoicesPanel.tsx',
        'src/components/billing/invoices/CustomerBillingProfileCard.tsx',
    ]) {
        assert.equal(existsSync(new URL(`../../${rel}`, import.meta.url)), true, rel);
        const lines = read(rel).split('\n').length;
        assert.ok(lines <= 301, `${rel} must stay <= 300 lines (got ${lines - 1})`);
    }

    const vi = JSON.parse(read('src/messages/sections/adminInfra/vi.json')).adminInfra.email;
    const en = JSON.parse(read('src/messages/sections/adminInfra/en.json')).adminInfra.email;
    const ja = JSON.parse(read('src/messages/sections/adminInfra/ja.json')).adminInfra.email;
    assert.deepEqual(collectLeafKeys(en), collectLeafKeys(vi));
    assert.deepEqual(collectLeafKeys(ja), collectLeafKeys(vi));
});
