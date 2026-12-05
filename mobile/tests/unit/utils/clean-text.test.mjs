import assert from 'node:assert/strict';
import {test} from 'vitest';
import {SERVICE_CATEGORIES, WEB_SERVICE_CATEGORIES} from '@/shared/lib/marketplace/service-categories';
import {cleanDescriptionText, cleanEntityName, formatProviderConflictError, isHttpConflict} from '@/utils/clean-text';
import {computeFitRegion, toLatLngList} from '@/utils/tracking-geometry';

test('clean entity names, flight path tracking geometry, shared categories & 409 conflicts', () => {
    // #1: Never attach "— minh hoạ" / "(minh hoạ)" to service, UAV, pilot, fleet, or project names
    assert.equal(cleanEntityName('Khảo sát bản đồ 2D/3D định kỳ — minh hoạ'), 'Khảo sát bản đồ 2D/3D định kỳ');
    assert.equal(cleanEntityName('Đội bay Miền Bắc (minh hoạ)'), 'Đội bay Miền Bắc');
    assert.equal(cleanEntityName('DJI Mavic 3 RTK — giá minh hoạ'), 'DJI Mavic 3 GNSS');
    assert.equal(cleanDescriptionText('Gói chụp ảnh nhiệt pin mặt trời — giá minh hoạ.'), 'Gói chụp ảnh nhiệt pin mặt trời.');

    // #4: OrderTrackingScreen geometry helpers
    const trackingPts = toLatLngList([[21.0285, 105.8542], [21.0301, 105.8562]]);
    assert.equal(trackingPts.length, 2);
    const region = computeFitRegion(trackingPts, 21.0285, 105.8542);
    assert.ok(region.latitudeDelta >= 0.0022 && region.latitudeDelta < 0.01);

    // #8: Shared service categories synced from customer/src/lib/marketplace/service-categories.ts
    assert.equal(SERVICE_CATEGORIES.length, 6);
    assert.equal(WEB_SERVICE_CATEGORIES.length, 7);

    // S0 409 conflict codes mapped cleanly
    const mockT = key => key;
    assert.equal(formatProviderConflictError({status: 409, code: 'UAV_TIME_CONFLICT'}, mockT), 'mobile.overnight.conflictUavTime');
    assert.equal(formatProviderConflictError({status: 409, code: 'OPERATOR_TIME_CONFLICT'}, mockT), 'mobile.overnight.conflictOperatorTime');
    assert.equal(formatProviderConflictError({status: 409, code: 'UAV_IN_USE'}, mockT), 'mobile.overnight.conflictUavInUse');
    assert.equal(formatProviderConflictError({status: 409, code: 'NO_UAV_AVAILABLE'}, mockT), 'mobile.overnight.conflictNoUavAvailable');
});

test('clean-text edge cases: null/empty inputs, fallback error messages, and isHttpConflict guard', () => {
    const mockT = key => key;
    assert.equal(cleanEntityName(null), '');
    assert.equal(cleanEntityName(undefined), '');
    assert.equal(cleanDescriptionText(null), '');
    assert.equal(formatProviderConflictError({message: '  Custom server detail  '}, mockT), 'Custom server detail');
    assert.equal(formatProviderConflictError(null, mockT), 'mobile.provider.saveError');
    assert.equal(isHttpConflict({status: 409}), true);
    assert.equal(isHttpConflict({status: 400}), false);
    assert.equal(isHttpConflict(null), false);
});
