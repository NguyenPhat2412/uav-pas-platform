import assert from 'node:assert/strict';
import {test} from 'vitest';
import {MISSION_KEY, axisTicks, clampPercent, earningCodes, percentChange, stackMonths} from '@/utils/plan-stats';

test('Plan stats: percent change against last month', () => {
    assert.equal(percentChange(150, 100), 50);
    assert.equal(percentChange(50, 100), -50);
    assert.equal(percentChange(100, 100), 0);
    assert.equal(percentChange(1, 3), -66.7);
    // No baseline: the UI says so instead of showing +Infinity%.
    assert.equal(percentChange(100, 0), null);
    assert.equal(percentChange(0, 0), null);
    assert.equal(percentChange(Number.NaN, 10), null);
});

test('Plan stats: months stack plans bottom-up with mission revenue on top', () => {
    const months = [
        {month: '2026-01', byPlan: {BASIC: 0, PRO: 300000, ENTERPRISE: 0}, missionRevenue: 0},
        {month: '2026-02', byPlan: {BASIC: 0, PRO: 0, ENTERPRISE: 0}, missionRevenue: 0},
        {month: '2026-03', byPlan: {BASIC: 0, PRO: 600000, ENTERPRISE: 100000}, missionRevenue: 150000},
    ];
    const codes = ['BASIC', 'PRO', 'ENTERPRISE'];
    const columns = stackMonths(months, codes);
    assert.deepEqual(columns.map(c => c.total), [300000, 0, 850000]);
    // An empty month keeps its slot with no segments.
    assert.deepEqual(columns[1], {month: '2026-02', total: 0, segments: []});
    assert.deepEqual(columns[2].segments, [
        {key: 'PRO', value: 600000, offset: 0},
        {key: 'ENTERPRISE', value: 100000, offset: 600000},
        {key: MISSION_KEY, value: 150000, offset: 700000},
    ]);
    // A code missing from byPlan counts as zero.
    assert.equal(stackMonths([{month: '2026-04', byPlan: {}, missionRevenue: 5}], ['PRO'])[0].total, 5);
});

test('Plan stats: legend keeps only plans that earned in the window, in catalog order', () => {
    const months = [
        {month: '2026-01', byPlan: {BASIC: 0, PRO: 1, LEGACY: 0, ENTERPRISE: 2}, missionRevenue: 0},
        {month: '2026-02', byPlan: {BASIC: 0, PRO: 0, LEGACY: 0, ENTERPRISE: 0}, missionRevenue: 9},
    ];
    assert.deepEqual(earningCodes(months, ['BASIC', 'PRO', 'LEGACY', 'ENTERPRISE']), ['PRO', 'ENTERPRISE']);
});

test('Plan stats: axis ticks round up past the peak', () => {
    assert.deepEqual(axisTicks(0), [0, 1]);
    assert.deepEqual(axisTicks(850000), [0, 250000, 500000, 750000, 1000000]);
    assert.deepEqual(axisTicks(100), [0, 25, 50, 75, 100]);
    const ticks = axisTicks(1234567);
    assert.ok(ticks[ticks.length - 1] >= 1234567);
});

test('Plan stats: bar widths are clamped, labels keep the real value', () => {
    assert.equal(clampPercent(135), 100);
    assert.equal(clampPercent(-4), 0);
    assert.equal(clampPercent(42.5), 42.5);
    assert.equal(clampPercent(Number.NaN), 0);
});
