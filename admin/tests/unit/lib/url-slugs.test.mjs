import assert from 'node:assert/strict';
import {test} from 'vitest';
import {
    parseEntityId,
    resolveServiceIdFromParam,
    resolveStationIdFromParam,
    resolveUavIdFromParam,
    slugifyText,
    toMissionSlug,
    toServiceSlug,
    toStationSlug,
    toUavSlug,
    toUserSlug,
} from '@/lib/url-slugs';

test('URL-friendly slugs format human-readable identifiers and parse back to exact numeric IDs', () => {
    assert.equal(slugifyText('Nguyễn Xuân Phát #2412'), 'nguyen-xuan-phat-2412');
    assert.equal(toMissionSlug({id: 15, code: 'MSN-2026-0015'}), 'msn-2026-0015-15');
    assert.equal(toUserSlug({id: 4, username: 'nguyen_van_an'}), 'nguyen-van-an-4');
    assert.equal(toUavSlug({id: 9, serialNumber: 'UAV-M350-VN-009'}), 'uav-m350-vn-009-9');
    assert.equal(toStationSlug({id: 2, code: 'HN-HL-01'}), 'hn-hl-01-2');
    assert.equal(toServiceSlug({id: 3, code: 'AREA_INSPECTION'}), 'area-inspection-3');

    assert.equal(parseEntityId('15'), 15);
    assert.equal(parseEntityId('msn-2026-0015-15'), 15);
    assert.equal(parseEntityId('nguyen-van-an-4'), 4);
    assert.ok(Number.isNaN(parseEntityId('invalid-slug')));
    assert.ok(Number.isNaN(parseEntityId('0')));

    const services = [{id: 3, code: 'AREA_INSPECTION', name: 'Khảo sát khu vực'}];
    assert.equal(resolveServiceIdFromParam('area-inspection-3', null, services), 3);
    assert.equal(resolveServiceIdFromParam('area-inspection', null, services), 3);
    assert.equal(resolveServiceIdFromParam(null, '3', services), 3);

    const uavs = [{id: 9, serialNumber: 'UAV-M350-VN-009', model: 'Matrice 350 RTK'}];
    assert.equal(resolveUavIdFromParam('uav-m350-vn-009-9', null, uavs), '9');
    assert.equal(resolveUavIdFromParam('UAV-M350-VN-009', null, uavs), '9');
    assert.equal(resolveUavIdFromParam(null, '9', uavs), '9');

    const stations = [{id: 2, code: 'HN-HL-01', name: 'Trạm Hòa Lạc'}];
    assert.equal(resolveStationIdFromParam('hn-hl-01-2', stations), 2);
    assert.equal(resolveStationIdFromParam('HN-HL-01', stations), 2);
});
