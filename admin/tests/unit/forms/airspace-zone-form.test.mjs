import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as zoneForm from '@/forms/airspace-zone-form';

test('airspace-zone-form builds circle/polygon payloads and live check inputs safely', () => {
    const circleDraft = {
        ...zoneForm.emptyAirspaceZoneDraft(),
        code: ' vn-hn-nfz-02 ',
        name: ' Khu vực cấm bay trung tâm ',
        zoneType: 'PROHIBITED',
        geometryType: 'CIRCLE',
        centerLat: '21.0285',
        centerLng: '105.8542',
        radiusMeters: '1500',
        maxAltitudeAglM: '',
        authority: ' Cơ quan quản lý không phận ',
        description: '  ',
    };
    assert.equal(zoneForm.canSubmitAirspaceZoneDraft(circleDraft), true);
    assert.deepEqual(zoneForm.toAirspaceZoneUpsertPayload(circleDraft), {
        code: 'VN-HN-NFZ-02',
        name: 'Khu vực cấm bay trung tâm',
        zoneType: 'PROHIBITED',
        geometryType: 'CIRCLE',
        centerLat: 21.0285,
        centerLng: 105.8542,
        radiusMeters: 1500,
        vertices: null,
        maxAltitudeAglM: null,
        authority: 'Cơ quan quản lý không phận',
        active: true,
        description: null,
        effectiveFrom: null,
        effectiveUntil: null,
    });

    const polygonDraft = {
        ...circleDraft,
        code: 'vn-hn-rst-05',
        zoneType: 'RESTRICTED',
        geometryType: 'POLYGON',
        maxAltitudeAglM: '120',
        verticesText: '21.0100, 105.8100\n21.0200, 105.8200\n21.0100, 105.8300',
    };
    assert.equal(zoneForm.canSubmitAirspaceZoneDraft(polygonDraft), true);
    const polyPayload = zoneForm.toAirspaceZoneUpsertPayload(polygonDraft);
    assert.equal(polyPayload.geometryType, 'POLYGON');
    assert.equal(polyPayload.radiusMeters, null);
    assert.equal(polyPayload.maxAltitudeAglM, 120);
    assert.equal(polyPayload.vertices.length, 3);

    // Partial polygon (< 3 vertices) falls back to POINT check on takeoff coordinate rather than sending invalid polygon
    assert.equal(zoneForm.toAirspaceCheckInput(null, undefined, undefined), null);
    assert.deepEqual(
        zoneForm.toAirspaceCheckInput(
            {
                areaType: 'POLYGON',
                vertices: [[21.02, 105.82]],
                takeoffLatitude: 21.015,
                takeoffLongitude: 105.815,
                altitudeAglMeters: 90,
            },
            undefined,
            undefined,
        ),
        {
            areaType: 'POINT',
            takeoffLatitude: 21.015,
            takeoffLongitude: 105.815,
            altitudeAglMeters: 90,
        },
    );
    assert.equal(
        zoneForm.toAirspaceCheckInput(
            {
                areaType: 'POLYGON',
                vertices: [
                    [21.01, 105.81],
                    [21.02, 105.82],
                    [21.01, 105.83],
                ],
                altitudeAglMeters: 85,
            },
            undefined,
            undefined,
        )?.areaType,
        'POLYGON',
    );
});

test('airspace-zone-form handles temporary NOTAM windows and planned flight windows', () => {
    assert.equal(zoneForm.normalizeOptionalLocalDateTime('2026-11-12T08:30'), '2026-11-12T08:30:00');
    assert.equal(zoneForm.normalizeOptionalLocalDateTime('  '), null);
    assert.equal(zoneForm.toDatetimeLocalValue('2026-11-12T08:30:00'), '2026-11-12T08:30');

    const notamDraft = {
        ...zoneForm.emptyAirspaceZoneDraft(),
        code: 'vn-hn-notam-99',
        name: 'Hành lang diễn tập cứu hộ tạm thời',
        authority: 'Cục Tác nghiệp Hàng không Dân dụng',
        effectiveFrom: '2026-11-15T08:00',
        effectiveUntil: '2026-11-15T12:00',
    };
    assert.equal(zoneForm.canSubmitAirspaceZoneDraft(notamDraft), true);

    const invertedDraft = {
        ...notamDraft,
        effectiveFrom: '2026-11-15T14:00',
        effectiveUntil: '2026-11-15T12:00',
    };
    assert.equal(zoneForm.canSubmitAirspaceZoneDraft(invertedDraft), false);

    const payload = zoneForm.toAirspaceZoneUpsertPayload(notamDraft);
    assert.equal(payload.effectiveFrom, '2026-11-15T08:00:00');
    assert.equal(payload.effectiveUntil, '2026-11-15T12:00:00');

    const toggled = zoneForm.toAirspaceZoneTogglePayload(
        {
            id: 7,
            code: 'VN-HN-NOTAM-99',
            name: 'NOTAM 99',
            zoneType: 'RESTRICTED',
            geometryType: 'CIRCLE',
            centerLat: 21.0285,
            centerLng: 105.8542,
            radiusMeters: 900,
            vertices: null,
            maxAltitudeAglM: 100,
            authority: 'CAAV',
            active: true,
            description: 'Test',
            effectiveFrom: '2026-11-15T08:00:00',
            effectiveUntil: '2026-11-15T12:00:00',
        },
        false,
    );
    assert.equal(toggled.active, false);
    assert.equal(toggled.effectiveFrom, '2026-11-15T08:00:00');
    assert.equal(toggled.effectiveUntil, '2026-11-15T12:00:00');

    const checkWithWindow = zoneForm.toAirspaceCheckInput(
        null,
        21.0285,
        105.8542,
        '2026-11-15T09:00',
        '2026-11-15T10:30',
    );
    assert.deepEqual(checkWithWindow, {
        areaType: 'POINT',
        takeoffLatitude: 21.0285,
        takeoffLongitude: 105.8542,
        altitudeAglMeters: 80,
        plannedStartTime: '2026-11-15T09:00:00',
        plannedEndTime: '2026-11-15T10:30:00',
    });

    const checkWithInvertedWindow = zoneForm.toAirspaceCheckInput(
        null,
        21.0285,
        105.8542,
        '2026-11-15T11:00',
        '2026-11-15T10:30',
    );
    assert.equal('plannedStartTime' in checkWithInvertedWindow, false);
    assert.equal('plannedEndTime' in checkWithInvertedWindow, false);
});
