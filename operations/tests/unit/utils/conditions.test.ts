import {describe, expect, it} from 'vitest';
import {
    conditionOf,
    isDaytime,
    rainLevel,
    visibilityLevel,
    windLevel,
} from '@/utils/conditions';

describe('utils/conditions', () => {
    it('maps WMO weather codes to sky condition buckets', () => {
        expect(conditionOf(null)).toBe('unknown');
        expect(conditionOf(undefined)).toBe('unknown');
        expect(conditionOf(0)).toBe('clear');
        expect(conditionOf(2)).toBe('partly');
        expect(conditionOf(3)).toBe('cloudy');
        expect(conditionOf(45)).toBe('fog');
        expect(conditionOf(48)).toBe('fog');
        expect(conditionOf(55)).toBe('drizzle');
        expect(conditionOf(63)).toBe('rain');
        expect(conditionOf(75)).toBe('snow');
        expect(conditionOf(86)).toBe('snow');
        expect(conditionOf(81)).toBe('showers');
        expect(conditionOf(95)).toBe('thunder');
        expect(conditionOf(40)).toBe('unknown');
    });

    it('classifies daytime from 06:00 through 17:59 and defaults null/NaN hour to daytime', () => {
        expect(isDaytime('2026-06-01T05:59')).toBe(false);
        expect(isDaytime('2026-06-01T06:00')).toBe(true);
        expect(isDaytime('2026-06-01T17:59')).toBe(true);
        expect(isDaytime('2026-06-01T18:00')).toBe(false);
        expect(isDaytime(null)).toBe(true);
        expect(isDaytime('2026-06-01Txx:00')).toBe(true);
    });

    // BUG: src/utils/conditions.ts:24 — Number("".slice(11, 13)) evaluates to 0 instead of NaN,
    // causing empty/date-only strings (e.g. "" or "2026-06-01") to be treated as midnight (false) instead of daytime fallback (true).
    it.fails('defaults empty or date-only strings without time component to daytime', () => {
        expect(isDaytime('')).toBe(true);
        expect(isDaytime('2026-06-01')).toBe(true);
    });

    it('scores wind, rain, and visibility levels at exact threshold boundaries', () => {
        expect(windLevel(null, 10)).toBeNull();
        expect(windLevel(5, 0)).toBeNull();
        expect(windLevel(4.9, 10)).toBe('good');
        expect(windLevel(5.0, 10)).toBe('fair');
        expect(windLevel(8.0, 10)).toBe('poor');

        expect(rainLevel(null, null)).toBeNull();
        expect(rainLevel(0, 0)).toBe('good');
        expect(rainLevel(25, 0)).toBe('fair');
        expect(rainLevel(10, 0.3)).toBe('fair');
        expect(rainLevel(60, 0)).toBe('poor');
        expect(rainLevel(10, 1.0)).toBe('poor');

        expect(visibilityLevel(null)).toBeNull();
        expect(visibilityLevel(5000)).toBe('good');
        expect(visibilityLevel(1500)).toBe('fair');
        expect(visibilityLevel(1499)).toBe('poor');
    });
});
