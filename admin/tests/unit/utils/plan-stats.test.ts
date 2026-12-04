import {describe, expect, it} from 'vitest';
import {
    MISSION_KEY,
    axisTicks,
    clampPercent,
    earningCodes,
    percentChange,
    stackMonths,
} from '@/utils/plan-stats';

describe('utils/plan-stats', () => {
    it('computes rounded percentChange and returns null for zero/negative/non-finite baselines', () => {
        expect(percentChange(125, 100)).toBe(25);
        expect(percentChange(100, 300)).toBe(-66.7);
        expect(percentChange(100, 0)).toBeNull();
        expect(percentChange(100, -10)).toBeNull();
        expect(percentChange(Number.NaN, 100)).toBeNull();
    });

    it('stacks plan + mission revenue segments omitting <=0 amounts and computes earning codes, axis ticks, and clamped percent', () => {
        const months = [
            {month: '2026-10', byPlan: {BASIC: 0, PRO: 500_000}, missionRevenue: 200_000},
            {month: '2026-11', byPlan: {BASIC: -10, PRO: 1_000_000}, missionRevenue: 0},
        ];

        expect(stackMonths(months, ['BASIC', 'PRO'])).toEqual([
            {
                month: '2026-10',
                total: 700_000,
                segments: [
                    {key: 'PRO', value: 500_000, offset: 0},
                    {key: MISSION_KEY, value: 200_000, offset: 500_000},
                ],
            },
            {
                month: '2026-11',
                total: 1_000_000,
                segments: [{key: 'PRO', value: 1_000_000, offset: 0}],
            },
        ]);
        expect(earningCodes(months, ['BASIC', 'PRO'])).toEqual(['PRO']);

        expect(axisTicks(0)).toEqual([0, 1]);
        expect(axisTicks(100, 4)).toEqual([0, 25, 50, 75, 100]);
        expect(axisTicks(73, 4)).toEqual([0, 20, 40, 60, 80]);

        expect(clampPercent(-5)).toBe(0);
        expect(clampPercent(42.5)).toBe(42.5);
        expect(clampPercent(150)).toBe(100);
        expect(clampPercent(Number.NaN)).toBe(0);
    });
});
