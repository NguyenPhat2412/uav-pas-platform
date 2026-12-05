import assert from 'node:assert/strict';
import {test} from 'vitest';
import {fromLocalIso, newMissionDraft, toLocalIso, withEnd, withPoint, withStart} from '@/forms/mission-draft';

test('mission draft: tomorrow 08:00 for the service duration, moving the start keeps the duration', () => {
    const draft = newMissionDraft(new Date(2026, 10, 1, 15, 20), 7, 90);
    assert.equal(draft.startTime, '2026-11-02T08:00');
    assert.equal(draft.expectedEndTime, '2026-11-02T09:30');
    assert.equal(draft.requestedDate, '2026-11-02');
    assert.equal(draft.serviceId, 7);
    const moved = withStart(draft, new Date(2026, 10, 5, 23, 0));
    assert.equal(moved.startTime, '2026-11-05T23:00');
    assert.equal(moved.expectedEndTime, '2026-11-06T00:30', 'crosses midnight with the same 90 minutes');
    assert.equal(moved.requestedDate, '2026-11-05');
    assert.equal(withEnd(moved, new Date(2026, 10, 6, 2, 0)).expectedEndTime, '2026-11-06T02:00');
    assert.deepEqual([withPoint(draft, 21.0136789, 105.5259123).latitude, withPoint(draft, 21.0136789, 105.5259123).longitude], [21.01368, 105.52591]);
    const polygonDraft = {
        ...draft,
        flightPlan: {
            areaType: 'POLYGON',
            vertices: [[21.01, 105.51], [21.02, 105.52], [21.03, 105.51]],
            altitudeAglMeters: 80,
            targetGsdCm: 3,
            forwardOverlap: 80,
            sideOverlap: 70,
            sensors: ['RGB_4K'],
            permitSupport: false,
        },
    };
    const updatedPolygonDraft = withPoint(polygonDraft, 21.015555, 105.519999);
    assert.deepEqual(updatedPolygonDraft.flightPlan.vertices, polygonDraft.flightPlan.vertices, 'POLYGON vertices drawn on web stay intact');
    assert.equal(updatedPolygonDraft.flightPlan.takeoffLatitude, 21.01556);
    assert.equal(updatedPolygonDraft.flightPlan.takeoffLongitude, 105.52);
    assert.equal(toLocalIso(fromLocalIso('2026-01-09T07:05')), '2026-01-09T07:05');
    assert.equal(fromLocalIso('not a date'), null);
});
