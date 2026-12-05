import {describe, expect, test} from 'vitest';
import {
    WEATHER_DAY_OFFSETS,
    WEATHER_MAX_DAY_OFFSET,
    WEATHER_MIN_DAY_OFFSET,
    applyFlightWindow,
    buildWeatherSlotIso,
    clampDayOffset,
    dateAtDayOffset,
    dayOffsetFromIso,
    hourFromIso,
    isHistoricalWeatherTime,
    localDateIso,
    localIso,
    shiftWeatherDay,
    weatherTimelineForDay,
} from '@/shared/utils/flight-window';

const BASE = new Date(2026, 11, 5, 10, 30, 0, 0); // 2026-12-05 10:30 local

describe('shared/utils/flight-window', () => {
    test('clamps day offsets, builds local ISO strings/slots, and parses day offset & hour', () => {
        expect(WEATHER_DAY_OFFSETS[0]).toBe(WEATHER_MIN_DAY_OFFSET);
        expect(WEATHER_DAY_OFFSETS.at(-1)).toBe(WEATHER_MAX_DAY_OFFSET);

        expect(clampDayOffset(Number.NaN)).toBe(0);
        expect(clampDayOffset(-99)).toBe(-7);
        expect(clampDayOffset(99)).toBe(14);
        expect(clampDayOffset(3.9)).toBe(3);

        expect(localDateIso(BASE)).toBe('2026-12-05');
        expect(localIso(BASE)).toBe('2026-12-05T10:30');
        expect(localDateIso(dateAtDayOffset(2, BASE))).toBe('2026-12-07');
        expect(buildWeatherSlotIso(1, 14, BASE)).toBe('2026-12-06T14:00');
        expect(buildWeatherSlotIso(0, 99, BASE)).toBe('2026-12-05T23:00');

        expect(dayOffsetFromIso(undefined, BASE)).toBe(0);
        expect(dayOffsetFromIso('bad', BASE)).toBe(0);
        expect(dayOffsetFromIso('2026-12-08T14:00', BASE)).toBe(3);
        expect(dayOffsetFromIso('2026-11-20T09:00', BASE)).toBe(-7);

        expect(hourFromIso(undefined)).toBeNull();
        expect(hourFromIso('2026-12-05')).toBeNull();
        expect(hourFromIso('2026-12-05T14:30')).toBe(14);
        expect(hourFromIso('2026-12-05T25:00')).toBeNull();
    });

    test('shifts weather days, checks historical time, builds 5-point timeline, and applies flight windows', () => {
        expect(shiftWeatherDay(undefined, 0, BASE)).toBeUndefined();
        expect(shiftWeatherDay(undefined, 1, BASE)).toBe('2026-12-06T09:00');
        expect(shiftWeatherDay('2026-12-06T14:00', -1, BASE)).toBe('2026-12-05T14:00');

        expect(isHistoricalWeatherTime(undefined, BASE)).toBe(false);
        expect(isHistoricalWeatherTime('2026-12-05T09:00', BASE)).toBe(true);
        expect(isHistoricalWeatherTime('2026-12-05T10:00', BASE)).toBe(false);

        const todayLive = weatherTimelineForDay(0, BASE);
        expect(todayLive).toEqual([
            undefined,
            '2026-12-05T13:00',
            '2026-12-05T16:00',
            '2026-12-05T19:00',
            '2026-12-05T22:00',
        ]);

        const tomorrow = weatherTimelineForDay(1, BASE);
        expect(tomorrow).toEqual([
            '2026-12-06T09:00',
            '2026-12-06T08:00',
            '2026-12-06T11:00',
            '2026-12-06T14:00',
            '2026-12-06T17:00',
        ]);

        const form = {
            requestedDate: '2026-12-05',
            startTime: '2026-12-05T08:00',
            expectedEndTime: '2026-12-05T10:30',
        };
        expect(applyFlightWindow(form, 'invalid')).toBe(form);
        // Preserves 2.5h duration
        expect(applyFlightWindow(form, '2026-12-06T14:00')).toEqual({
            requestedDate: '2026-12-06',
            startTime: '2026-12-06T14:00',
            expectedEndTime: '2026-12-06T16:30',
        });
        // Defaults to 1h when previous end <= start
        expect(applyFlightWindow({requestedDate: '', startTime: '', expectedEndTime: ''}, '2026-12-06T14:00')).toEqual({
            requestedDate: '2026-12-06',
            startTime: '2026-12-06T14:00',
            expectedEndTime: '2026-12-06T15:00',
        });
    });
});
