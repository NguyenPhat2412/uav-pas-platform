import assert from 'node:assert/strict';
import {test} from 'vitest';
import {isFinitePoint, parseGeoJsonPolygonCoordinates, verticesToMapCoordinates} from '@/utils/map-shapes';

test('map shapes: finite coordinate guards, GeoJSON Polygon/Feature, 2D SAR rings and null/malformed safety', () => {
    assert.equal(isFinitePoint(21.0285, 105.8542), true);
    assert.equal(isFinitePoint(0, 0), true);
    assert.equal(isFinitePoint(null, 105.85), false);
    assert.equal(isFinitePoint(21.02, undefined), false);
    assert.equal(isFinitePoint(Number.NaN, 105.85), false);
    assert.equal(isFinitePoint(21.02, Number.POSITIVE_INFINITY), false);
    assert.equal(isFinitePoint(95, 105.85), false);
    assert.equal(isFinitePoint(21.02, -190), false);
    assert.equal(isFinitePoint('21.02', 105.85), false);

    const geojsonPolygon = JSON.stringify({
        type: 'Polygon',
        coordinates: [[[105.85, 21.02], [105.86, 21.02], [105.86, 21.03], [105.85, 21.02]]],
    });
    assert.deepEqual(parseGeoJsonPolygonCoordinates(geojsonPolygon), [
        {latitude: 21.02, longitude: 105.85},
        {latitude: 21.02, longitude: 105.86},
        {latitude: 21.03, longitude: 105.86},
    ]);

    const sarArrayPolygon = JSON.stringify([[21.01, 105.81], [21.02, 105.82], [21.03, 105.81]]);
    assert.equal(parseGeoJsonPolygonCoordinates(sarArrayPolygon).length, 3);

    assert.deepEqual(parseGeoJsonPolygonCoordinates('{not-valid-json'), []);
    assert.deepEqual(parseGeoJsonPolygonCoordinates(null), []);
    assert.deepEqual(verticesToMapCoordinates(null), []);
    assert.deepEqual(verticesToMapCoordinates(undefined), []);
    assert.deepEqual(verticesToMapCoordinates([[Number.NaN, 105.81], [21.02, Number.POSITIVE_INFINITY], [null, undefined]]), []);
    assert.equal(verticesToMapCoordinates([[21.01, 105.81], [21.02, 105.82]]).length, 0);
    assert.equal(verticesToMapCoordinates([[21.01, 105.81], [21.02, 105.82], [21.03, 105.81]]).length, 3);
});
