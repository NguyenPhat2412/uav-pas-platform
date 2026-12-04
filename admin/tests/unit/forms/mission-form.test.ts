import {describe, expect, it} from 'vitest';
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
import type {Mission, MissionInput} from '@/types/customer';

describe('forms/mission-form', () => {
    it('evaluates flight plan completeness for POLYGON, CIRCLE, and POINT', () => {
        expect(flightPlanComplete({areaType: 'POLYGON', vertices: [[21, 105], [21.1, 105]]} as never)).toBe(false);
        expect(flightPlanComplete({areaType: 'POLYGON', vertices: [[21, 105], [21.1, 105], [21.1, 105.1]]} as never)).toBe(true);
        expect(flightPlanComplete({areaType: 'CIRCLE', vertices: [[21, 105]], radiusMeters: 0} as never)).toBe(false);
        expect(flightPlanComplete({areaType: 'CIRCLE', vertices: [[21, 105]], radiusMeters: 200} as never)).toBe(true);
        expect(flightPlanComplete({areaType: 'POINT', vertices: [], takeoffLatitude: 21, takeoffLongitude: 105} as never)).toBe(true);
        expect(flightPlanComplete({areaType: 'POINT', vertices: [], takeoffLatitude: 21} as never)).toBe(false);
    });

    it('maps service codes, normalizes update/draft payloads, rejects invalid version, and converts detail to form', () => {
        expect(missionTypeForService('AREA_INSPECTION', 'OTHER')).toBe('AREA_INSPECTION');
        expect(missionTypeForService('CUSTOM_CODE', 'UAV_RENTAL')).toBe('UAV_RENTAL');

        const form: MissionInput = {
            title: '  Khảo sát trạm điện  ',
            missionType: 'AREA_INSPECTION',
            serviceId: 2,
            requestedDate: '2026-12-10',
            startTime: '2026-12-10T08:00:00Z',
            expectedEndTime: '2026-12-10T10:00:00Z',
            locationName: '  Hà Nội  ',
            latitude: 21.02,
            longitude: 105.85,
        };

        expect(missionUpdatePayload(form)).toEqual({
            title: 'Khảo sát trạm điện',
            description: '',
            requestedDate: '2026-12-10',
            startTime: '2026-12-10T08:00:00Z',
            expectedEndTime: '2026-12-10T10:00:00Z',
            locationName: 'Hà Nội',
            latitude: 21.02,
            longitude: 105.85,
            priority: 'NORMAL',
            notes: '',
        });
        expect(missionDraftUpdatePayload(form, 2)).toMatchObject({expectedVersion: 2, title: 'Khảo sát trạm điện'});
        expect(() => missionDraftUpdatePayload(form, -1)).toThrow();
        expect(() => missionDraftUpdatePayload(form, Number.NaN)).toThrow();

        const mission = {
            ...form,
            id: 5,
            customerId: 9,
            status: 'DRAFT',
            flightPlan: {
                areaType: 'CIRCLE',
                vertices: [[21.02, 105.85]],
                radiusMeters: 300,
                altitudeAglMeters: 80,
                targetGsdCm: 2.5,
                forwardOverlap: 75,
                sideOverlap: 65,
                sensors: ['RGB'],
                obstacles: null,
                permitSupport: true,
                areaHectares: 28.27, // computed server field must be dropped
            },
        } as unknown as Mission;

        const rebuilt = missionFormFromDetail(mission);
        expect(rebuilt.flightPlan).toEqual({
            areaType: 'CIRCLE',
            vertices: [[21.02, 105.85]],
            radiusMeters: 300,
            takeoffLatitude: undefined,
            takeoffLongitude: undefined,
            altitudeAglMeters: 80,
            targetGsdCm: 2.5,
            forwardOverlap: 75,
            sideOverlap: 65,
            sensors: ['RGB'],
            obstacles: undefined,
            permitSupport: true,
        });
        expect(canEditMission(mission, 9, true)).toBe(true);
        expect(canEditMission(mission, 10, true)).toBe(false);
        expect(canEditMission({...mission, status: 'CONFIRMED'}, 9, true)).toBe(false);
        expect(canEditMission(mission, 9, false)).toBe(false);
    });

    it('computes pagination ranges, list filters, field errors, and airspace/HTTP error fallbacks', () => {
        expect(missionPageRange({page: 1, size: 20, content: [1, 2, 3], totalElements: 23})).toEqual({
            first: 21,
            last: 23,
            total: 23,
        });
        expect(missionPageRange({page: 0, size: 20, content: [], totalElements: 0})).toEqual({
            first: 0,
            last: 0,
            total: 0,
        });
        expect(missionListFilters('solar', 'DRAFT')).toEqual({search: 'solar', status: 'DRAFT', page: 0});
        expect(missionFieldErrors({fields: {title: 'Quá ngắn'}})).toEqual({title: 'Quá ngắn'});
        expect(missionFieldErrors({})).toBeNull();

        expect(missionFormError({code: 'AIRSPACE_PROHIBITED_ZONE'})).toContain('vùng cấm bay');
        expect(missionFormError({message: 'MISSION_PERMIT_EXPIRED'})).toContain('không còn hiệu lực');
        expect(missionFormError({status: 400})).toContain('chưa hợp lệ');
        expect(missionFormError({status: 401})).toContain('hết hạn');
        expect(missionFormError({status: 403})).toContain('không có quyền');
        expect(missionFormError({status: 404})).toContain('Không tìm thấy');
        expect(missionFormError({status: 409})).toContain('đã thay đổi');
        expect(missionFormError({status: 500})).toContain('Chưa xác nhận');
    });
});
