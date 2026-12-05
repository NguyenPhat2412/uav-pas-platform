import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';

const readJson = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8')).admin;

test('Plan stats: every admin locale carries the statistics keys', async () => {
    const [vi, en, ja] = await Promise.all(['vi', 'en', 'ja'].map(l => readJson(`../../src/messages/sections/admin/${l}.json`)));
    const keys = catalog => {
        const out = [];
        const walk = (node, prefix) => Object.entries(node).forEach(([k, v]) =>
            typeof v === 'object' ? walk(v, `${prefix}${k}.`) : out.push(`${prefix}${k}`));
        walk(catalog.plans, '');
        return out.sort();
    };
    assert.deepEqual(keys(en), keys(vi));
    assert.deepEqual(keys(ja), keys(vi));
    assert.equal(vi.plans.stats.kpi.customers, 'Khách hàng');
    assert.equal(vi.plans.stats.kpi.revenue, 'Doanh thu tháng này');
    assert.equal(vi.plans.stats.kpi.pending, 'Hóa đơn chờ thanh toán');
    assert.equal(vi.plans.stats.nearLimit.title, 'Khách sắp hết giờ bay');
});

test('Plan stats: endpoint, client and query wiring', async () => {
    const routes = await readFile(new URL('../../src/lib/api/routes.ts', import.meta.url), 'utf8');
    assert.match(routes, /adminPlanStats: \(months: number\) => `\/api\/v1\/billing\/admin\/plans\/stats\?months=\$\{months\}`/);
    const manager = await readFile(new URL('../../src/components/billing/plans/AdminPlansManager.tsx', import.meta.url), 'utf8');
    // The stats key sits under the prefix every plan mutation invalidates.
    assert.match(manager, /usePlanStats\(months\)/);
    const hooks = await readFile(new URL('../../src/hooks/useBillingAdmin.ts', import.meta.url), 'utf8');
    assert.match(hooks, /queryKey: billingKeys\.planStats\(user\?\.id, months\)/);
    assert.match(hooks, /invalidateQueries\(\{queryKey: billingKeys\.plans\(user\?\.id\)\}\)/);
    const stats = await readFile(new URL('../../src/components/billing/plans/AdminPlanStats.tsx', import.meta.url), 'utf8');
    assert.doesNotMatch(stats + manager, /\b(?:bg|text|border|ring)-(?:blue|sky|indigo)-/, 'no blue classes');
    assert.match(stats, /FilterSelect/);
});
