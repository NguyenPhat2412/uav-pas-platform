import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as zoneForm from '@/shared/forms/airspace-zone-form';

test('mobile shared airspace form forwards planned flight windows and preserves NOTAM schedules on toggle', () => {
    const check = zoneForm.toAirspaceCheckInput(
        null,
        21.0285,
        105.8542,
        '2026-11-18T08:00',
        '2026-11-18T09:30',
    );
    assert.equal(check?.plannedStartTime, '2026-11-18T08:00:00');
    assert.equal(check?.plannedEndTime, '2026-11-18T09:30:00');

    const toggled = zoneForm.toAirspaceZoneTogglePayload(
        {
            id: 5,
            code: 'VN-HN-NOTAM-T1',
            name: 'NOTAM T1',
            zoneType: 'RESTRICTED',
            geometryType: 'CIRCLE',
            centerLat: 21.0285,
            centerLng: 105.8542,
            radiusMeters: 800,
            vertices: null,
            maxAltitudeAglM: 100,
            authority: 'CAAV',
            active: true,
            description: null,
            effectiveFrom: '2026-11-18T08:00:00',
            effectiveUntil: '2026-11-18T12:00:00',
        },
        false,
    );
    assert.equal(toggled.effectiveFrom, '2026-11-18T08:00:00');
    assert.equal(toggled.effectiveUntil, '2026-11-18T12:00:00');
});

test('airspace-zone-form: parses JSON and line polygons, validates drafts, computes polygon centroids, and builds check inputs', () => {
    const empty = zoneForm.emptyAirspaceZoneDraft();
    assert.equal(empty.geometryType, 'CIRCLE');
    assert.equal(zoneForm.canSubmitAirspaceZoneDraft(empty), false);

    assert.deepEqual(
        zoneForm.parsePolygonVerticesText('[[21.0, 105.5], [21.1, 105.5], [21.1, 105.6]]'),
        [[21, 105.5], [21.1, 105.5], [21.1, 105.6]],
    );
    assert.deepEqual(
        zoneForm.parsePolygonVerticesText('21.0, 105.5\n21.1, 105.5\n21.1, 105.6'),
        [[21, 105.5], [21.1, 105.5], [21.1, 105.6]],
    );
    assert.equal(zoneForm.parsePolygonVerticesText('21.0, 105.5\n21.1, 105.5'), null);
    assert.equal(zoneForm.parsePolygonVerticesText('[[99, 105.5], [21.1, 105.5], [21.1, 105.6]]'), null);
    assert.equal(zoneForm.parsePolygonVerticesText('[bad-json'), null);
    assert.equal(zoneForm.parsePolygonVerticesText('21.0, 105.5, 99\n21.1, 105.5\n21.1, 105.6'), null);
    assert.equal(zoneForm.formatPolygonVerticesText([[21, 105.5], [21.1, 105.6]]), '21, 105.5\n21.1, 105.6');
    assert.equal(zoneForm.formatPolygonVerticesText(null), '');

    const circleDraft = {
        ...empty,
        code: '  vn-hn-01 ',
        name: '  Restricted A ',
        authority: '  CAAV ',
        effectiveFrom: '2026-12-10T08:00',
        effectiveUntil: '2026-12-10T10:00',
    };
    assert.equal(zoneForm.canSubmitAirspaceZoneDraft(circleDraft), true);
    assert.equal(zoneForm.canSubmitAirspaceZoneDraft({...circleDraft, effectiveUntil: '2026-12-10T07:00'}), false);
    assert.equal(zoneForm.canSubmitAirspaceZoneDraft({...circleDraft, maxAltitudeAglM: '20000'}), false);
    assert.equal(zoneForm.canSubmitAirspaceZoneDraft({...circleDraft, radiusMeters: '5'}), false);

    const circlePayload = zoneForm.toAirspaceZoneUpsertPayload(circleDraft);
    assert.equal(circlePayload.code, 'VN-HN-01');
    assert.equal(circlePayload.radiusMeters, 1000);
    assert.equal(circlePayload.vertices, null);

    const polyDraft = {
        ...circleDraft,
        geometryType: 'POLYGON',
        verticesText: '21.0, 105.5\n21.3, 105.5\n21.0, 105.8',
    };
    assert.equal(zoneForm.canSubmitAirspaceZoneDraft(polyDraft), true);
    const polyPayload = zoneForm.toAirspaceZoneUpsertPayload(polyDraft);
    assert.equal(polyPayload.radiusMeters, null);
    assert.equal(polyPayload.vertices?.length, 3);
    assert.equal(polyPayload.centerLat, 21.1);
    assert.equal(polyPayload.centerLng, 105.6);

    const hydrated = zoneForm.airspaceZoneDraftFromZone({
        id: 2,
        code: 'VN-P',
        name: 'Poly',
        zoneType: 'PROHIBITED',
        geometryType: 'POLYGON',
        centerLat: 21.1,
        centerLng: 105.6,
        radiusMeters: null,
        vertices: [[21, 105.5], [21.3, 105.5], [21, 105.8]],
        maxAltitudeAglM: null,
        authority: 'MOD',
        active: true,
        description: null,
        effectiveFrom: '2026-12-10T08:00:00',
        effectiveUntil: null,
    });
    assert.equal(hydrated.effectiveFrom, '2026-12-10T08:00');
    assert.equal(hydrated.maxAltitudeAglM, '');
    assert.deepEqual(zoneForm.airspaceZoneFieldErrors({fields: {code: 'Duplicate'}}), {code: 'Duplicate'});
    assert.equal(zoneForm.airspaceZoneFieldErrors(null), null);

    // toAirspaceCheckInput across POLYGON, CIRCLE, vertices-only fallback, and null
    const polyCheck = zoneForm.toAirspaceCheckInput({
        areaType: 'POLYGON',
        vertices: [[21, 105.5], [21.1, 105.5], [21.1, 105.6]],
        altitudeAglMeters: 120.4,
        takeoffLatitude: 21,
        takeoffLongitude: 105.5,
    });
    assert.equal(polyCheck?.areaType, 'POLYGON');
    assert.equal(polyCheck?.altitudeAglMeters, 120);

    const circleCheck = zoneForm.toAirspaceCheckInput(
        {areaType: 'CIRCLE', vertices: [[21, 105.5]], radiusMeters: 999999, altitudeAglMeters: -5},
        null,
        null,
        '2026-12-10T08:00',
        null,
    );
    assert.equal(circleCheck?.areaType, 'CIRCLE');
    assert.equal(circleCheck?.radiusMeters, 50000);
    assert.equal(circleCheck?.altitudeAglMeters, 0);
    assert.equal(circleCheck?.plannedStartTime, '2026-12-10T08:00:00');

    const vertexFallback = zoneForm.toAirspaceCheckInput(
        {areaType: 'POLYGON', vertices: [[21, 105.5]], altitudeAglMeters: 80},
        null,
        null,
        null,
        '2026-12-10T10:00',
    );
    assert.equal(vertexFallback?.areaType, 'POINT');
    assert.equal(vertexFallback?.plannedEndTime, '2026-12-10T10:00:00');

    assert.equal(zoneForm.toAirspaceCheckInput(null, null, null), null);
});
