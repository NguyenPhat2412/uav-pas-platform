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
    it('slugifyText normalizes Vietnamese diacritics, đ/Đ, punctuation, and empty values', () => {
        expect(slugifyText('Đội Bay Khảo Sát — Hà Nội!')).toBe('doi-bay-khao-sat-ha-noi');
        expect(slugifyText('  ---  ')).toBe('');
        expect(slugifyText(null)).toBe('');
        expect(slugifyText(undefined)).toBe('');
    });

    it('parseEntityId extracts positive safe integers and rejects zero, negative, or non-numeric slugs', () => {
        expect(parseEntityId('42')).toBe(42);
        expect(parseEntityId('msn-2026-0042-42')).toBe(42);
        expect(parseEntityId('nguyen%20van-9')).toBe(9);
        expect(parseEntityId('0')).toBeNaN();
        expect(parseEntityId('slug-0')).toBeNaN();
        expect(parseEntityId('no-number')).toBeNaN();
        expect(parseEntityId('')).toBeNaN();
        expect(parseEntityId(null)).toBeNaN();
    });

    it('builds fallback slugs when optional code/name fields are missing', () => {
        expect(toMissionSlug({id: 1})).toBe('mission-1');
        expect(toMissionSlug({id: 2, title: 'Khảo sát Đập'})).toBe('khao-sat-dap-2');
        expect(toUserSlug({id: 3})).toBe('user-3');
        expect(toUserSlug({id: 4, fullName: 'Đặng An'})).toBe('dang-an-4');
        expect(toUavSlug({id: 5})).toBe('uav-5');
        expect(toStationSlug({id: 6})).toBe('station-6');
        expect(toServiceSlug({id: 7})).toBe('service-7');
    });

    it('resolves service, UAV, and station IDs from slugs, codes, legacy params, or returns sentinel values', () => {
        const catalogue = [{id: 11, code: 'AREA_INSPECTION', name: 'Khảo sát diện rộng'}];
        expect(resolveServiceIdFromParam(null, null, catalogue)).toBeUndefined();
        expect(resolveServiceIdFromParam('area-inspection', null, catalogue)).toBe(11);
        expect(resolveServiceIdFromParam('khao-sat-dien-rong', null, catalogue)).toBe(11);
        expect(resolveServiceIdFromParam(null, '99', catalogue)).toBe(99);
        expect(resolveServiceIdFromParam('nonexistent-service', null, catalogue)).toBe(-1);

        const uavs = [{id: 5, serialNumber: 'UAV-M350-01', model: 'M350'}];
        expect(resolveUavIdFromParam('', '', uavs)).toBe('');
        expect(resolveUavIdFromParam('uav-m350-01', null, uavs)).toBe('5');
        expect(resolveUavIdFromParam(null, 'uav-m350-01-5', uavs)).toBe('5');
        expect(resolveUavIdFromParam('unknown-uav', null, uavs)).toBe('');

        const stations = [{id: 8, code: 'ST-HN01', name: 'Trạm Hà Nội'}];
        expect(resolveStationIdFromParam(undefined, stations)).toBeUndefined();
        expect(resolveStationIdFromParam('st-hn01', stations)).toBe(8);
        expect(resolveStationIdFromParam('station-12', stations)).toBe(12);
        expect(resolveStationIdFromParam('missing', stations)).toBeUndefined();
    });
});
