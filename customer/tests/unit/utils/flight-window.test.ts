import {describe, expect, it} from 'vitest';
import {flightGeometry} from '@/utils/flight-geometry';
import {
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

describe('flight-geometry and flight-window', () => {
    it('computes CIRCLE area/perimeter, POLYGON area/centroid, and POINT fallback', () => {
        const circle = flightGeometry({areaType: 'CIRCLE', vertices: [[21.0, 105.8]], radiusMeters: 100, altitudeAglMeters: 60});
        expect(circle.center).toEqual([21.0, 105.8]);
        expect(circle.areaSquareMeters).toBeCloseTo(Math.PI * 10000, 1);
        expect(circle.perimeterMeters).toBeCloseTo(2 * Math.PI * 100, 1);

        const poly = flightGeometry({
            areaType: 'POLYGON',
            vertices: [[21.0, 105.8], [21.0, 105.81], [21.01, 105.81], [21.01, 105.8]],
            altitudeAglMeters: 80,
        });
        expect(poly.center?.[0]).toBeCloseTo(21.005, 4);
        expect(poly.areaSquareMeters).toBeGreaterThan(1_000_000);
        expect(poly.perimeterMeters).toBeGreaterThan(4_000);

        const point = flightGeometry({areaType: 'POINT', vertices: [], takeoffLatitude: 21.02, takeoffLongitude: 105.85, altitudeAglMeters: 50});
        expect(point).toEqual({center: [21.02, 105.85], areaSquareMeters: null, perimeterMeters: null});

        const incompletePoly = flightGeometry({areaType: 'POLYGON', vertices: [[21.0, 105.8]], altitudeAglMeters: 50});
        expect(incompletePoly.center).toEqual([21.0, 105.8]);
        expect(incompletePoly.areaSquareMeters).toBeNull();
    });

    it('clamps weather day offsets, builds timelines, detects historical times, and shifts flight windows preserving duration', () => {
        const base = new Date(2026, 4, 15, 10, 30, 0);
        expect(localDateIso(base)).toBe('2026-05-15');
        expect(localIso(base)).toBe('2026-05-15T10:30');
        expect(clampDayOffset(-99)).toBe(-7);
        expect(clampDayOffset(99)).toBe(14);
        expect(clampDayOffset(Number.NaN)).toBe(0);

        expect(buildWeatherSlotIso(2, 14, base)).toBe('2026-05-17T14:00');
        expect(dayOffsetFromIso('2026-05-18T08:00', base)).toBe(3);
        expect(dayOffsetFromIso('bad', base)).toBe(0);
        expect(hourFromIso('2026-05-18T17:30')).toBe(17);
        expect(hourFromIso('2026-05-18')).toBeNull();

        expect(shiftWeatherDay(undefined, 0, base)).toBeUndefined();
        expect(shiftWeatherDay(undefined, 1, base)).toBe('2026-05-16T09:00');
        expect(shiftWeatherDay('2026-05-16T14:00', -1, base)).toBe('2026-05-15T14:00');

        expect(isHistoricalWeatherTime('2026-05-15T09:00', base)).toBe(true);
        expect(isHistoricalWeatherTime('2026-05-15T10:00', base)).toBe(false);
        expect(isHistoricalWeatherTime('short', base)).toBe(false);

        const todayLive = weatherTimelineForDay(0, base);
        expect(todayLive[0]).toBeUndefined();
        expect(todayLive).toHaveLength(5);

        const future = weatherTimelineForDay(1, base);
        expect(future).toEqual([
            '2026-05-16T09:00',
            '2026-05-16T08:00',
            '2026-05-16T11:00',
            '2026-05-16T14:00',
            '2026-05-16T17:00',
        ]);

        const moved = applyFlightWindow(
            {startTime: '2026-05-15T08:00', expectedEndTime: '2026-05-15T10:30', requestedDate: '2026-05-15'},
            '2026-05-16T13:00',
        );
        expect(moved).toEqual({startTime: '2026-05-16T13:00', expectedEndTime: '2026-05-16T15:30', requestedDate: '2026-05-16'});

        const fallbackDur = applyFlightWindow(
            {startTime: '', expectedEndTime: '', requestedDate: ''},
            '2026-05-16T13:00',
        );
        expect(fallbackDur.expectedEndTime).toBe('2026-05-16T14:00');
        expect(applyFlightWindow(fallbackDur, 'not-a-date')).toBe(fallbackDur);
    });
});
