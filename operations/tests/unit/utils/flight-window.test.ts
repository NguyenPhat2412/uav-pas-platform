import {describe, expect, it} from 'vitest';
import {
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
} from '@/utils/flight-window';

describe('utils/flight-window', () => {
    const base = new Date(2026, 4, 15, 10, 30, 0); // 2026-05-15 10:30 local

    it('formats local ISO dates and clamps day offsets between -7 and +14', () => {
        expect(localDateIso(base)).toBe('2026-05-15');
        expect(localIso(base)).toBe('2026-05-15T10:30');
        expect(clampDayOffset(-99)).toBe(WEATHER_MIN_DAY_OFFSET);
        expect(clampDayOffset(99)).toBe(WEATHER_MAX_DAY_OFFSET);
        expect(clampDayOffset(Number.NaN)).toBe(0);
        expect(clampDayOffset(2.8)).toBe(2);
    });

    it('computes calendar day offsets, builds hour slots, parses hours, and shifts days', () => {
        expect(localDateIso(dateAtDayOffset(3, base))).toBe('2026-05-18');
        expect(buildWeatherSlotIso(1, 25, base)).toBe('2026-05-16T23:00');
        expect(buildWeatherSlotIso(-1, -4, base)).toBe('2026-05-14T00:00');

        expect(dayOffsetFromIso(undefined, base)).toBe(0);
        expect(dayOffsetFromIso('bad', base)).toBe(0);
        expect(dayOffsetFromIso('2026-05-18T14:00', base)).toBe(3);
        expect(dayOffsetFromIso('2026-05-01T14:00', base)).toBe(-7); // clamped

        expect(hourFromIso(undefined)).toBeNull();
        expect(hourFromIso('2026-05-15')).toBeNull();
        expect(hourFromIso('2026-05-15T25:00')).toBeNull();
        expect(hourFromIso('2026-05-15T14:30')).toBe(14);

        // Moving off live ("now") defaults to 09:00; staying at 0 without hour returns undefined (live)
        expect(shiftWeatherDay(undefined, 0, base)).toBeUndefined();
        expect(shiftWeatherDay(undefined, 2, base)).toBe('2026-05-17T09:00');
        expect(shiftWeatherDay('2026-05-17T14:00', -2, base)).toBe('2026-05-15T14:00');
    });

    it('identifies historical hours and builds 5-point timelines for today vs explicit day', () => {
        expect(isHistoricalWeatherTime(undefined, base)).toBe(false);
        expect(isHistoricalWeatherTime('2026-05-15T09:00', base)).toBe(true);
        expect(isHistoricalWeatherTime('2026-05-15T10:00', base)).toBe(false);

        const liveTimeline = weatherTimelineForDay(0, base);
        expect(liveTimeline).toEqual([
            undefined,
            '2026-05-15T13:00',
            '2026-05-15T16:00',
            '2026-05-15T19:00',
            '2026-05-15T22:00',
        ]);

        const futureTimeline = weatherTimelineForDay(2, base);
        expect(futureTimeline).toEqual([
            '2026-05-17T09:00',
            '2026-05-17T08:00',
            '2026-05-17T11:00',
            '2026-05-17T14:00',
            '2026-05-17T17:00',
        ]);
    });

    it('moves planned flight window preserving existing duration or defaulting to 60 minutes', () => {
        const form = {
            requestedDate: '2026-05-15',
            startTime: '2026-05-15T08:00',
            expectedEndTime: '2026-05-15T10:30',
        };
        expect(applyFlightWindow(form, '2026-05-16T14:00')).toEqual({
            requestedDate: '2026-05-16',
            startTime: '2026-05-16T14:00',
            expectedEndTime: '2026-05-16T16:30',
        });

        // Missing/invalid end time falls back to 1 hour
        expect(applyFlightWindow({requestedDate: '', startTime: '', expectedEndTime: ''}, '2026-05-16T07:00')).toEqual({
            requestedDate: '2026-05-16',
            startTime: '2026-05-16T07:00',
            expectedEndTime: '2026-05-16T08:00',
        });

        // Invalid windowStart leaves form untouched
        expect(applyFlightWindow(form, 'not-a-date')).toBe(form);
    });
});
