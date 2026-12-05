import {describe, expect, test} from 'vitest';
import {airspaceKeys} from '@/shared/hooks/airspace-query-keys';

describe('shared/hooks/airspace-query-keys', () => {
    test('builds user-scoped airspace keys and handles null check input', () => {
        expect(airspaceKeys.all(5)).toEqual(['session', 5, 'airspace']);
        expect(airspaceKeys.zones(5, true)).toEqual(['session', 5, 'airspace', 'zones', true]);
        expect(airspaceKeys.check(5, null)).toEqual(['session', 5, 'airspace', 'check', 'NONE', null, null, null, null, null]);
        expect(
            airspaceKeys.check(5, {
                areaType: 'CIRCLE',
                takeoffLatitude: 21.01,
                takeoffLongitude: 105.52,
                radiusMeters: 300,
                altitudeAglMeters: 80,
                vertices: [[21.01, 105.52]],
            }),
        ).toEqual(['session', 5, 'airspace', 'check', 'CIRCLE', 21.01, 105.52, 300, 80, [[21.01, 105.52]]]);
    });
});
