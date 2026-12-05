import {describe, expect, test} from 'vitest';
import {computeFitRegion, toLatLngList} from '@/utils/tracking-geometry';

describe('tracking-geometry', () => {
    test('toLatLngList normalizes [lat, lng] tuples and {lat/lng} or {latitude/longitude} objects while filtering invalid coords', () => {
        expect(toLatLngList(null)).toEqual([]);
        expect(toLatLngList(undefined)).toEqual([]);

        const normalized = toLatLngList([
            [21.0136, 105.5259],
            {latitude: 21.02, longitude: 105.53},
            {lat: 21.03, lng: 105.54},
            [95, 105.5], // out-of-range latitude
            [21.0, 185], // out-of-range longitude
            [Number.NaN, 105.5],
            {lat: '21.0', lng: '105.5'}, // strings rejected
            [21.0], // single-element tuple
            null,
            'bad',
        ]);

        expect(normalized).toEqual([
            {latitude: 21.0136, longitude: 105.5259},
            {latitude: 21.02, longitude: 105.53},
            {latitude: 21.03, longitude: 105.54},
        ]);
    });

    test('computeFitRegion falls back when empty, uses tight delta for coincident points, and pads distinct spans', () => {
        expect(computeFitRegion([], 21.01, 105.52)).toEqual({
            latitude: 21.01,
            longitude: 105.52,
            latitudeDelta: 0.006,
            longitudeDelta: 0.006,
        });

        expect(computeFitRegion([{latitude: 21.01, longitude: 105.52}], 0, 0)).toEqual({
            latitude: 21.01,
            longitude: 105.52,
            latitudeDelta: 0.005,
            longitudeDelta: 0.005,
        });

        const fit = computeFitRegion(
            [
                {latitude: 21.0, longitude: 105.5},
                {latitude: 21.1, longitude: 105.7},
                {latitude: 21.05, longitude: 105.6},
            ],
            0,
            0,
        );
        expect(fit.latitude).toBeCloseTo(21.05, 6);
        expect(fit.longitude).toBeCloseTo(105.6, 6);
        expect(fit.latitudeDelta).toBeCloseTo(0.1 * 1.55, 6);
        expect(fit.longitudeDelta).toBeCloseTo(0.2 * 1.55, 6);

        // Very small distinct span clamps to minimum 0.0022
        const tiny = computeFitRegion(
            [
                {latitude: 21.0, longitude: 105.5},
                {latitude: 21.0001, longitude: 105.5001},
            ],
            0,
            0,
        );
        expect(tiny.latitudeDelta).toBe(0.0022);
        expect(tiny.longitudeDelta).toBe(0.0022);
    });
});
