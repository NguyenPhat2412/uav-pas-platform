import assert from 'node:assert/strict';
import {test} from 'vitest';
import {gradientStops, nextHours} from '@/utils/gradient';

test('weather: sky gradients and the next-hours strip', () => {
    assert.deepEqual(gradientStops('bg-gradient-to-br from-[#fff8e6] via-[#ffecc2] to-[#ffd98f]'), ['#fff8e6', '#ffecc2', '#ffd98f']);
    assert.deepEqual(gradientStops('bg-gradient-to-br from-[#454c5c] to-[#1f2430]'), ['#454c5c', '#1f2430']);
    assert.equal(gradientStops('none').length, 2);
    assert.deepEqual(nextHours(new Date(2026, 10, 1, 22, 40)), [undefined, '2026-11-02T01:00', '2026-11-02T04:00', '2026-11-02T07:00', '2026-11-02T10:00']);
});
