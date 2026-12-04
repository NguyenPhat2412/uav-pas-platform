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
