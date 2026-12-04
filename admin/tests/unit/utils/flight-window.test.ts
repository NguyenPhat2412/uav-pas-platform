import {describe, expect, it} from 'vitest';
import {
    WEATHER_DAY_OFFSETS,
    applyFlightWindow,
    buildWeatherSlotIso,
    clampDayOffset,
    dayOffsetFromIso,
    hourFromIso,
    isHistoricalWeatherTime,
    localDateIso,
    localIso,
    shiftWeatherDay,
    weatherTimelineForDay,
} from '@/utils/flight-window';

describe('utils/flight-window', () => {
    const base = new Date(2026, 11, 5, 10, 30, 0); // 2026-12-05 10:30 local

    it('clamps weather day offsets (-7..14), builds slot ISOs, and parses day offset & hour', () => {
        expect(WEATHER_DAY_OFFSETS).toHaveLength(22);
        expect(clampDayOffset(-20)).toBe(-7);
        expect(clampDayOffset(30)).toBe(14);
        expect(clampDayOffset(Number.NaN)).toBe(0);

        expect(localDateIso(base)).toBe('2026-12-05');
        expect(localIso(base)).toBe('2026-12-05T10:30');
        expect(buildWeatherSlotIso(1, 14, base)).toBe('2026-12-06T14:00');
        expect(buildWeatherSlotIso(0, 99, base)).toBe('2026-12-05T23:00');

        expect(dayOffsetFromIso('2026-12-07T08:00', base)).toBe(2);
        expect(dayOffsetFromIso('2026-11-01T08:00', base)).toBe(-7);
        expect(dayOffsetFromIso('invalid', base)).toBe(0);
        expect(dayOffsetFromIso(undefined, base)).toBe(0);

        expect(hourFromIso('2026-12-05T17:00')).toBe(17);
        expect(hourFromIso('2026-12-05T25:00')).toBeNull();
        expect(hourFromIso(undefined)).toBeNull();
    });

    it('shifts weather days preserving explicit hour, detects historical times, and generates 5-point timelines', () => {
        expect(shiftWeatherDay(undefined, 0, base)).toBeUndefined();
        expect(shiftWeatherDay(undefined, 1, base)).toBe('2026-12-06T09:00');
        expect(shiftWeatherDay('2026-12-05T14:00', -2, base)).toBe('2026-12-03T14:00');

        expect(isHistoricalWeatherTime('2026-12-05T09:00', base)).toBe(true);
        expect(isHistoricalWeatherTime('2026-12-05T10:00', base)).toBe(false);
        expect(isHistoricalWeatherTime('2026-12-05T11:00', base)).toBe(false);
        expect(isHistoricalWeatherTime(undefined, base)).toBe(false);

        const todayLive = weatherTimelineForDay(0, base);
        expect(todayLive).toEqual([
            undefined,
            '2026-12-05T13:00',
            '2026-12-05T16:00',
            '2026-12-05T19:00',
            '2026-12-05T22:00',
        ]);

        const tomorrow = weatherTimelineForDay(1, base);
        expect(tomorrow).toEqual([
            '2026-12-06T09:00',
            '2026-12-06T08:00',
            '2026-12-06T11:00',
            '2026-12-06T14:00',
            '2026-12-06T17:00',
        ]);
    });

    it('applyFlightWindow preserves existing flight duration or defaults to 1 hour and ignores invalid timestamps', () => {
        const form = {
            requestedDate: '2026-12-05',
            startTime: '2026-12-05T08:00',
            expectedEndTime: '2026-12-05T10:30',
        };
        expect(applyFlightWindow(form, '2026-12-06T14:00')).toEqual({
            requestedDate: '2026-12-06',
            startTime: '2026-12-06T14:00',
            expectedEndTime: '2026-12-06T16:30',
        });

        // Falls back to 1-hour duration when previous end <= start
        const invalidDuration = {requestedDate: '2026-12-05', startTime: '2026-12-05T10:00', expectedEndTime: '2026-12-05T09:00'};
        expect(applyFlightWindow(invalidDuration, '2026-12-06T07:00').expectedEndTime).toBe('2026-12-06T08:00');
        expect(applyFlightWindow(form, 'not-a-date')).toBe(form);
    });
});
