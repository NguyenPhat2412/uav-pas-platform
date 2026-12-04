import {describe, expect, it} from 'vitest';
import {
    calculateHaversineDistance,
    calculateRthFeasibility,
    generateExpandingSquarePattern,
    isPointInsideGeofence,
    movePointByDistanceAndBearing,
} from '@/utils/sar-algorithms';

describe('sar-algorithms', () => {
    const hanoi = {lat: 21.0285, lng: 105.8542};

    it('computes Haversine distance and bearing projection accurately', () => {
        expect(calculateHaversineDistance(hanoi, hanoi)).toBe(0);
        const north1km = movePointByDistanceAndBearing(hanoi, 1000, 0);
        expect(north1km.lat).toBeGreaterThan(hanoi.lat);
        expect(north1km.lng).toBeCloseTo(hanoi.lng, 5);
        expect(calculateHaversineDistance(hanoi, north1km)).toBeCloseTo(1000, 0);
    });

    it('generates IAMSAR expanding square legs growing as 1S, 1S, 2S, 2S, 3S, 3S', () => {
        const waypoints = generateExpandingSquarePattern(hanoi, 50, 6, 70, 10);
        expect(waypoints).toHaveLength(7);
        expect(waypoints[0]).toMatchObject({id: 'WP-00-LKP', order: 0, legDistanceMeters: 0, altMeters: 70});
        expect(waypoints.slice(1).map(w => w.legDistanceMeters)).toEqual([50, 50, 100, 100, 150, 150]);
    });

    it('detects geofence inclusion/exclusion via ray casting and rejects polygons with < 3 vertices', () => {
        const square = [
            {lat: 21.0, lng: 105.0},
            {lat: 21.0, lng: 106.0},
            {lat: 22.0, lng: 106.0},
            {lat: 22.0, lng: 105.0},
        ];
        expect(isPointInsideGeofence({lat: 21.5, lng: 105.5}, square)).toBe(true);
        expect(isPointInsideGeofence({lat: 22.5, lng: 105.5}, square)).toBe(false);
        expect(isPointInsideGeofence({lat: 21.5, lng: 105.5}, square.slice(0, 2))).toBe(false);
    });

    it('classifies RTH feasibility into CONTINUE_MISSION, WARNING_PREPARE_RTH, and CRITICAL_IMMEDIATE_RTH', () => {
        const farPoint = movePointByDistanceAndBearing(hanoi, 4200, 90);
        const safe = calculateRthFeasibility(farPoint, hanoi, 80);
        expect(safe.isSafeToContinue).toBe(true);
        expect(safe.recommendedAction).toBe('CONTINUE_MISSION');

        const warn = calculateRthFeasibility(farPoint, hanoi, safe.batteryRequiredPercent + 5);
        expect(warn.isSafeToContinue).toBe(true);
        expect(warn.recommendedAction).toBe('WARNING_PREPARE_RTH');

        const critical = calculateRthFeasibility(farPoint, hanoi, safe.batteryRequiredPercent);
        expect(critical.isSafeToContinue).toBe(false);
        expect(critical.recommendedAction).toBe('CRITICAL_IMMEDIATE_RTH');
    });
});
