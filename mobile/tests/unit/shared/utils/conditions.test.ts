import {describe, expect, test} from 'vitest';
import {conditionOf, isDaytime, rainLevel, visibilityLevel, windLevel} from '@/shared/utils/conditions';

describe('shared/utils/conditions', () => {
    test('maps WMO weather codes to sky condition categories', () => {
        expect(conditionOf(null)).toBe('unknown');
        expect(conditionOf(undefined)).toBe('unknown');
        expect(conditionOf(0)).toBe('clear');
        expect(conditionOf(1)).toBe('partly');
        expect(conditionOf(2)).toBe('partly');
        expect(conditionOf(3)).toBe('cloudy');
        expect(conditionOf(45)).toBe('fog');
        expect(conditionOf(48)).toBe('fog');
        expect(conditionOf(53)).toBe('drizzle');
        expect(conditionOf(65)).toBe('rain');
        expect(conditionOf(75)).toBe('snow');
        expect(conditionOf(85)).toBe('snow');
        expect(conditionOf(81)).toBe('showers');
        expect(conditionOf(95)).toBe('thunder');
        expect(conditionOf(40)).toBe('unknown');
    });

    test('evaluates daytime hours and wind/rain/visibility safety thresholds', () => {
        expect(isDaytime('2026-12-05T06:00')).toBe(true);
        expect(isDaytime('2026-12-05T17:59')).toBe(true);
        expect(isDaytime('2026-12-05T05:59')).toBe(false);
        expect(isDaytime('2026-12-05T18:00')).toBe(false);
        expect(isDaytime(null)).toBe(true);

        expect(windLevel(null, 10)).toBeNull();
        expect(windLevel(5, 0)).toBeNull();
        expect(windLevel(4.9, 10)).toBe('good');
        expect(windLevel(5.0, 10)).toBe('fair');
        expect(windLevel(8.0, 10)).toBe('poor');

        expect(rainLevel(null, null)).toBeNull();
        expect(rainLevel(10, 0)).toBe('good');
        expect(rainLevel(25, 0)).toBe('fair');
        expect(rainLevel(0, 0.5)).toBe('fair');
        expect(rainLevel(60, 0)).toBe('poor');
        expect(rainLevel(0, 1.0)).toBe('poor');

        expect(visibilityLevel(null)).toBeNull();
        expect(visibilityLevel(5000)).toBe('good');
        expect(visibilityLevel(1500)).toBe('fair');
        expect(visibilityLevel(1499)).toBe('poor');
    });
});
