import {describe, expect, it} from 'vitest';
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

describe('lib/url-slugs', () => {
    it('slugifies Vietnamese diacritics, đ/Đ, punctuation, and collapses hyphens', () => {
        expect(slugifyText('  Đội Bay Đà Nẵng -- #01!  ')).toBe('doi-bay-da-nang-01');
        expect(slugifyText(null)).toBe('');
        expect(slugifyText(undefined)).toBe('');
    });

    it('parses positive numeric entity ids from raw numbers or trailing slug ids and rejects zero/invalid', () => {
        expect(parseEntityId('42')).toBe(42);
        expect(parseEntityId('msn-2026-0042-42')).toBe(42);
        expect(parseEntityId(encodeURIComponent('uav-m350-9'))).toBe(9);
        expect(parseEntityId('0')).toBeNaN();
        expect(parseEntityId('bad-0')).toBeNaN();
        expect(parseEntityId('no-id-here')).toBeNaN();
        expect(parseEntityId('')).toBeNaN();
        expect(parseEntityId(null)).toBeNaN();
    });

    it('builds slugs with fallback prefixes when code/title/name are absent', () => {
        expect(toMissionSlug({id: 15, code: 'MSN-2026-0015'})).toBe('msn-2026-0015-15');
        expect(toMissionSlug({id: 15, title: 'Bay khảo sát'})).toBe('bay-khao-sat-15');
        expect(toMissionSlug({id: 15})).toBe('mission-15');

        expect(toUserSlug({id: 4, fullName: 'Nguyễn Văn An'})).toBe('nguyen-van-an-4');
        expect(toUserSlug({id: 4})).toBe('user-4');

        expect(toUavSlug({id: 5, serialNumber: 'UAV-M350-01'})).toBe('uav-m350-01-5');
        expect(toUavSlug({id: 5})).toBe('uav-5');

        expect(toStationSlug({id: 3, code: 'ST-HN01'})).toBe('st-hn01-3');
        expect(toStationSlug({id: 3})).toBe('station-3');

        expect(toServiceSlug({id: 2, code: 'AREA_INSPECTION'})).toBe('area-inspection-2');
        expect(toServiceSlug({id: 2})).toBe('service-2');
    });

    it('resolves service, UAV, and station IDs from slugs, codes, legacy params, or numeric IDs', () => {
        const catalogue = [{id: 2, code: 'AREA_INSPECTION', name: 'Khảo sát khu vực'}];
        expect(resolveServiceIdFromParam(undefined, undefined, catalogue)).toBeUndefined();
        expect(resolveServiceIdFromParam('area-inspection', null, catalogue)).toBe(2);
        expect(resolveServiceIdFromParam('khao-sat-khu-vuc', null, catalogue)).toBe(2);
        expect(resolveServiceIdFromParam(null, '9', catalogue)).toBe(9);
        expect(resolveServiceIdFromParam('unknown-slug', null, catalogue)).toBe(-1);

        const uavs = [{id: 5, serialNumber: 'UAV-M350-01', model: 'M350'}];
        expect(resolveUavIdFromParam('', '', uavs)).toBe('');
        expect(resolveUavIdFromParam('uav-m350-01', null, uavs)).toBe('5');
        expect(resolveUavIdFromParam(null, 'uav-m350-01-5', uavs)).toBe('5');
        expect(resolveUavIdFromParam('77', null, uavs)).toBe('77');
        expect(resolveUavIdFromParam('not-found', null, uavs)).toBe('');

        const stations = [{id: 8, code: 'ST-DN', name: 'Trạm Đà Nẵng'}];
        expect(resolveStationIdFromParam(null, stations)).toBeUndefined();
        expect(resolveStationIdFromParam('st-dn', stations)).toBe(8);
        expect(resolveStationIdFromParam('st-dn-8', stations)).toBe(8);
        expect(resolveStationIdFromParam('12', stations)).toBe(12);
        expect(resolveStationIdFromParam('nonexistent', stations)).toBeUndefined();
    });
});
