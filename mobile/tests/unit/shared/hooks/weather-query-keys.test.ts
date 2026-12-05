import {describe, expect, test} from 'vitest';
import {weatherKeys} from '@/shared/hooks/weather-query-keys';

describe('shared/hooks/weather-query-keys', () => {
    test('rounds forecast coordinates to 3 decimals (~100m) and slices timestamp to hour cell', () => {
        expect(weatherKeys.all(4)).toEqual(['session', 4, 'weather']);
        expect(
            weatherKeys.forecast(4, {lat: 21.01364, lng: 105.52591, at: '2026-12-10T08:45:00Z', serviceId: 2}),
        ).toEqual(['session', 4, 'weather', 'forecast', 21.014, 105.526, '2026-12-10T08', 2]);
        expect(weatherKeys.forecast(4, {lat: 21.0, lng: 105.5})).toEqual([
            'session', 4, 'weather', 'forecast', 21, 105.5, 'now', null,
        ]);
        expect(weatherKeys.mission(4, 18)).toEqual(['session', 4, 'weather', 'mission', 18]);
        expect(weatherKeys.stations(4)).toEqual(['session', 4, 'weather', 'stations']);
        expect(weatherKeys.provider(4)).toEqual(['session', 4, 'weather', 'provider']);
    });
});
