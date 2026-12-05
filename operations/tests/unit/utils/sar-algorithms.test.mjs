import assert from 'node:assert/strict';
import {test} from 'vitest';
import {
    calculateHaversineDistance,
    calculateRthFeasibility,
    generateExpandingSquarePattern,
    isPointInsideGeofence,
} from '@/utils/sar-algorithms';

test('Algorithm 1: Haversine distance calculates accurate geodesic length', () => {
    // Khoảng cách giữa 2 điểm mẫu tại Vịnh Hạ Long / Cát Bà
    const p1 = {lat: 20.7284, lng: 107.0512};
    const p2 = {lat: 20.7384, lng: 107.0612};
    const distance = calculateHaversineDistance(p1, p2);

    // Khoảng cách khoảng ~1500m - 1600m
    assert.ok(distance > 1400 && distance < 1700, `Distance should be ~1.5km, got ${distance}`);
});

test('Algorithm 2: Expanding square search pattern generates escalating spiral legs', () => {
    const lkp = {lat: 20.7284, lng: 107.0512};
    const step = 50; // meters
    const waypoints = generateExpandingSquarePattern(lkp, step, 8);

    assert.equal(waypoints.length, 9); // WP-00 + 8 legs
    assert.equal(waypoints[0].id, 'WP-00-LKP');
    assert.equal(waypoints[1].legDistanceMeters, 50); // Leg 1: 1*S
    assert.equal(waypoints[2].legDistanceMeters, 50); // Leg 2: 1*S
    assert.equal(waypoints[3].legDistanceMeters, 100); // Leg 3: 2*S
    assert.equal(waypoints[4].legDistanceMeters, 100); // Leg 4: 2*S
    assert.equal(waypoints[5].legDistanceMeters, 150); // Leg 5: 3*S
});

test('Algorithm 3: Ray-Casting PIP algorithm correctly identifies Geofence boundaries', () => {
    // Một vùng đa giác hình tứ giác xung quanh trạm Cát Bà
    const polygon = [
        {lat: 20.70, lng: 107.00},
        {lat: 20.80, lng: 107.00},
        {lat: 20.80, lng: 107.10},
        {lat: 20.70, lng: 107.10}
    ];

    const insidePoint = {lat: 20.75, lng: 107.05};
    const outsidePoint = {lat: 20.85, lng: 107.05};

    assert.equal(isPointInsideGeofence(insidePoint, polygon), true, 'Center point must be inside');
    assert.equal(isPointInsideGeofence(outsidePoint, polygon), false, 'Northern point must be outside');
});

test('Algorithm 4: Battery RTH feasibility triggers emergency actions on low battery', () => {
    const home = {lat: 20.70, lng: 107.00};
    const currentPos = {lat: 20.75, lng: 107.05}; // Cách home ~7.5km

    // UAV có 80% pin -> An toàn tiếp tục bay
    const safeResult = calculateRthFeasibility(currentPos, home, 80);
    assert.equal(safeResult.isSafeToContinue, true);
    assert.equal(safeResult.recommendedAction, 'CONTINUE_MISSION');

    // UAV chỉ còn 15% pin -> Báo động quay về khẩn cấp
    const criticalResult = calculateRthFeasibility(currentPos, home, 15);
    assert.equal(criticalResult.isSafeToContinue, false);
    assert.equal(criticalResult.recommendedAction, 'CRITICAL_IMMEDIATE_RTH');
});
