import {describe, expect, it} from 'vitest';
import type {Mission, MissionInput} from '@/types/customer';
import {
    canEditMission,
    flightPlanComplete,
    missionDraftUpdatePayload,
    missionFieldErrors,
    missionFormError,
    missionFormFromDetail,
    missionListFilters,
    missionPageRange,
    missionTypeForService,
    missionUpdatePayload,
} from '@/forms/mission-form';

const sampleForm: MissionInput = {
    title: '  Bay khảo sát  ',
    description: 'Chi tiết',
    missionType: 'AREA_INSPECTION',
    requestedDate: '2026-06-01',
    startTime: '2026-06-01T08:00',
    expectedEndTime: '2026-06-01T10:00',
    locationName: '  Hà Nội  ',
    latitude: 21.02,
    longitude: 105.83,
    priority: 'HIGH',
    notes: 'Ghi chú',
};

describe('forms/mission-form', () => {
    it('validates flight plan completeness for POLYGON, CIRCLE, and POINT/other area types', () => {
        expect(flightPlanComplete({areaType: 'POLYGON', vertices: [[21, 105], [21.1, 105], [21.1, 105.1]]})).toBe(true);
        expect(flightPlanComplete({areaType: 'POLYGON', vertices: [[21, 105], [21.1, 105]]})).toBe(false);
        expect(flightPlanComplete({areaType: 'CIRCLE', vertices: [[21, 105]], radiusMeters: 500})).toBe(true);
        expect(flightPlanComplete({areaType: 'CIRCLE', vertices: [[21, 105]], radiusMeters: 0})).toBe(false);
        expect(flightPlanComplete({areaType: 'CORRIDOR', vertices: [], takeoffLatitude: 21, takeoffLongitude: 105})).toBe(true);
        expect(flightPlanComplete({areaType: 'CORRIDOR', vertices: []})).toBe(false);
    });

    it('normalizes update & draft payloads and throws on invalid expectedVersion', () => {
        expect(missionTypeForService('DATA_COLLECTION', 'AREA_INSPECTION')).toBe('DATA_COLLECTION');
        expect(missionTypeForService('UNKNOWN_CODE', 'AREA_INSPECTION')).toBe('AREA_INSPECTION');

        expect(missionUpdatePayload(sampleForm)).toMatchObject({
            title: 'Bay khảo sát',
            locationName: 'Hà Nội',
            priority: 'HIGH',
        });
        expect(missionDraftUpdatePayload(sampleForm, 0)).toMatchObject({expectedVersion: 0});
        expect(() => missionDraftUpdatePayload(sampleForm, -1)).toThrow();
        expect(() => missionDraftUpdatePayload(sampleForm, 1.5)).toThrow();
    });

    it('hydrates form from mission detail (stripping computed flightPlan fields) and evaluates edit/pagination helpers', () => {
        const mission = {
            ...sampleForm,
            id: 10,
            customerId: 5,
            status: 'DRAFT',
            serviceId: 3,
            flightPlan: {
                areaType: 'CIRCLE',
                vertices: [[21, 105]],
                radiusMeters: 300,
                takeoffLatitude: 21,
                takeoffLongitude: 105,
                altitudeAglMeters: 80,
                targetGsdCm: 2,
                forwardOverlap: 75,
                sideOverlap: 65,
                sensors: ['RGB'],
                obstacles: null,
                permitSupport: true,
                areaSqm: 282743, // server-computed, must be stripped
            },
        } as unknown as Mission;

        const hydrated = missionFormFromDetail(mission);
        expect(hydrated.flightPlan).toBeDefined();
        expect('areaSqm' in (hydrated.flightPlan ?? {})).toBe(false);

        expect(canEditMission(mission, 5, true)).toBe(true);
        expect(canEditMission(mission, 6, true)).toBe(false);
        expect(canEditMission({...mission, status: 'CONFIRMED'}, 5, true)).toBe(false);
        expect(canEditMission(mission, 5, false)).toBe(false);

        expect(missionPageRange({page: 1, size: 10, content: [1, 2, 3], totalElements: 13})).toEqual({first: 11, last: 13, total: 13});
        expect(missionPageRange({page: 0, size: 10, content: [], totalElements: 0})).toEqual({first: 0, last: 0, total: 0});
        expect(missionListFilters('abc', 'READY')).toEqual({search: 'abc', status: 'READY', page: 0});
    });

    it('maps backend field errors, airspace codes, and HTTP 400/401/403/404/409/500 errors', () => {
        expect(missionFieldErrors(null)).toBeNull();
        expect(missionFieldErrors({fields: {title: 'Bắt buộc'}})).toEqual({title: 'Bắt buộc'});

        const t = (key: string) => `t:${key}`;
        expect(missionFormError({code: 'AIRSPACE_PROHIBITED_ZONE'}, t)).toBe('t:missions.errors.AIRSPACE_PROHIBITED_ZONE');
        expect(missionFormError({message: 'MISSION_PERMIT_EXPIRED'})).toContain('hiệu lực');
        expect(missionFormError({status: 400}, t)).toBe('t:missions.errors.save400');
        expect(missionFormError({status: 401}, t)).toBe('t:missions.errors.save401');
        expect(missionFormError({status: 403}, t)).toBe('t:missions.errors.save403');
        expect(missionFormError({status: 404}, t)).toBe('t:missions.errors.save404');
        expect(missionFormError({status: 409}, t)).toBe('t:missions.errors.save409');
        expect(missionFormError({status: 500}, t)).toBe('t:missions.errors.saveUnknown');
    });
});
