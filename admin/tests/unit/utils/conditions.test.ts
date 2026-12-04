import {describe, expect, it} from 'vitest';
import {conditionOf, isDaytime, rainLevel, visibilityLevel, windLevel} from '@/utils/conditions';

describe('utils/conditions', () => {
    it('maps WMO weather codes to all sky conditions and unknown', () => {
        expect(conditionOf(null)).toBe('unknown');
        expect(conditionOf(0)).toBe('clear');
        expect(conditionOf(2)).toBe('partly');
        expect(conditionOf(3)).toBe('cloudy');
        expect(conditionOf(45)).toBe('fog');
        expect(conditionOf(48)).toBe('fog');
        expect(conditionOf(55)).toBe('drizzle');
        expect(conditionOf(63)).toBe('rain');
        expect(conditionOf(73)).toBe('snow');
        expect(conditionOf(85)).toBe('snow');
        expect(conditionOf(81)).toBe('showers');
        expect(conditionOf(95)).toBe('thunder');
        expect(conditionOf(40)).toBe('unknown');
    });

    it('detects daytime hours (06:00..17:59) and classifies wind, rain, and visibility levels', () => {
        expect(isDaytime('2026-12-05T06:00')).toBe(true);
        expect(isDaytime('2026-12-05T17:59')).toBe(true);
        expect(isDaytime('2026-12-05T18:00')).toBe(false);
        expect(isDaytime('2026-12-05T05:59')).toBe(false);
        expect(isDaytime('2026-12-05T00:00')).toBe(false);
        expect(isDaytime(null)).toBe(true);
        expect(isDaytime('')).toBe(true);
        expect(isDaytime('2026-12-05')).toBe(true);

        expect(windLevel(null, 10)).toBeNull();
        expect(windLevel(5, 0)).toBeNull();
        expect(windLevel(4.9, 10)).toBe('good');
        expect(windLevel(5, 10)).toBe('fair');
        expect(windLevel(8, 10)).toBe('poor');

        expect(rainLevel(null, null)).toBeNull();
        expect(rainLevel(10, 0)).toBe('good');
        expect(rainLevel(25, 0)).toBe('fair');
        expect(rainLevel(10, 0.3)).toBe('fair');
        expect(rainLevel(60, 0)).toBe('poor');
        expect(rainLevel(5, 1.0)).toBe('poor');

        expect(visibilityLevel(null)).toBeNull();
        expect(visibilityLevel(5000)).toBe('good');
        expect(visibilityLevel(1500)).toBe('fair');
        expect(visibilityLevel(1499)).toBe('poor');
    });
});
