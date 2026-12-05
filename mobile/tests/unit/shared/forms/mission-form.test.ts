import {describe, expect, test} from 'vitest';
import {
    canEditMission,
    flightPlanComplete,
    missionCreatePayload,
    missionDraftUpdatePayload,
    missionFieldErrors,
    missionFormError,
    missionFormFromDetail,
    missionListFilters,
    missionPageRange,
    missionTypeForService,
    missionUpdatePayload,
} from '@/shared/forms/mission-form';

const baseForm = {
    title: '  Solar Inspection  ',
    description: 'Check panel hotspots',
    requestedDate: '2026-12-15',
    startTime: '2026-12-15T08:00:00',
    expectedEndTime: '2026-12-15T10:00:00',
    locationName: '  Hoa Lac  ',
    latitude: 21.01,
    longitude: 105.52,
    missionType: 'AREA_INSPECTION' as const,
    serviceId: 4,
};

describe('shared/forms/mission-form', () => {
    test('validates flight plan completeness per areaType and maps service codes', () => {
        expect(flightPlanComplete({areaType: 'POLYGON', vertices: [[21, 105], [21.1, 105]]} as never)).toBe(false);
        expect(flightPlanComplete({areaType: 'POLYGON', vertices: [[21, 105], [21.1, 105], [21.1, 105.1]]} as never)).toBe(true);
        expect(flightPlanComplete({areaType: 'CIRCLE', vertices: [[21, 105]], radiusMeters: 0} as never)).toBe(false);
        expect(flightPlanComplete({areaType: 'CIRCLE', vertices: [[21, 105]], radiusMeters: 200} as never)).toBe(true);
        expect(flightPlanComplete({areaType: 'POINT', vertices: [], takeoffLatitude: 21, takeoffLongitude: 105} as never)).toBe(true);
        expect(flightPlanComplete({areaType: 'POINT', vertices: []} as never)).toBe(false);

        expect(missionTypeForService('DATA_COLLECTION', 'OTHER')).toBe('DATA_COLLECTION');
        expect(missionTypeForService('UNKNOWN_CODE', 'UAV_RENTAL')).toBe('UAV_RENTAL');
    });

    test('builds create/update/draft payloads, rejects invalid expectedVersion, and hydrates from detail', () => {
        const updated = missionUpdatePayload(baseForm as never);
        expect(updated.title).toBe('Solar Inspection');
        expect(updated.locationName).toBe('Hoa Lac');
        expect(updated.priority).toBe('NORMAL');
        expect('flightPlan' in updated).toBe(false);

        const created = missionCreatePayload({...baseForm, listingId: 12, bookingUnits: 3, openRfq: true} as never);
        expect(created).toMatchObject({missionType: 'AREA_INSPECTION', serviceId: 4, listingId: 12, bookingUnits: 3, openRfq: true});

        expect(() => missionDraftUpdatePayload(baseForm as never, -1)).toThrow(/phiên bản/);
        expect(() => missionDraftUpdatePayload(baseForm as never, 1.5)).toThrow(/phiên bản/);
        expect(missionDraftUpdatePayload(baseForm as never, 0)).toMatchObject({expectedVersion: 0, title: 'Solar Inspection'});

        const hydrated = missionFormFromDetail({
            ...baseForm,
            id: 9,
            customerId: 1,
            status: 'DRAFT',
            flightPlan: {
                areaType: 'POLYGON',
                vertices: [[21, 105], [21.1, 105], [21.1, 105.1]],
                radiusMeters: null,
                takeoffLatitude: 21,
                takeoffLongitude: 105,
                altitudeAglMeters: 80,
                targetGsdCm: 2,
                forwardOverlap: 75,
                sideOverlap: 65,
                sensors: ['RGB'],
                obstacles: null,
                permitSupport: true,
                estimatedAreaSqm: 9999,
            },
        } as never);
        expect(hydrated.flightPlan).toBeDefined();
        expect('estimatedAreaSqm' in (hydrated.flightPlan as object)).toBe(false);
    });

    test('evaluates edit permissions, page range, list filters, field errors, and localized HTTP/airspace errors', () => {
        const draftMission = {customerId: 7, status: 'DRAFT'} as never;
        expect(canEditMission(draftMission, 7, true)).toBe(true);
        expect(canEditMission(draftMission, 8, true)).toBe(false);
        expect(canEditMission(draftMission, 7, false)).toBe(false);
        expect(canEditMission({customerId: 7, status: 'SUBMITTED'} as never, 7, true)).toBe(false);

        expect(missionPageRange({page: 1, size: 20, content: [1, 2, 3], totalElements: 23})).toEqual({first: 21, last: 23, total: 23});
        expect(missionPageRange({page: 0, size: 20, content: [], totalElements: 0})).toEqual({first: 0, last: 0, total: 0});
        expect(missionListFilters('rice', 'DRAFT')).toEqual({search: 'rice', status: 'DRAFT', page: 0});

        expect(missionFieldErrors(null)).toBeNull();
        expect(missionFieldErrors({fields: {title: 'Required'}})).toEqual({title: 'Required'});

        expect(missionFormError({code: 'AIRSPACE_PROHIBITED_ZONE'})).toContain('vùng cấm bay');
        expect(missionFormError({message: 'MISSION_PERMIT_EXPIRED'})).toContain('hiệu lực');
        expect(missionFormError({status: 400, fields: {title: 'Tiêu đề quá ngắn'}})).toBe('Tiêu đề quá ngắn');
        expect(missionFormError({status: 400, message: 'Thời gian bay phải sau hiện tại'})).toBe('Thời gian bay phải sau hiện tại');
        expect(missionFormError({status: 400, message: 'java.lang.IllegalArgumentException: bad'})).toContain('Thông tin chưa hợp lệ');
        expect(missionFormError({status: 401})).toContain('Phiên đăng nhập');
        expect(missionFormError({status: 403})).toContain('không có quyền');
        expect(missionFormError({status: 404})).toContain('Không tìm thấy');
        expect(missionFormError({status: 409})).toContain('đã thay đổi');
        expect(missionFormError({status: 500})).toContain('Chưa xác nhận');
        expect(missionFormError({status: 403}, key => `i18n:${key}`)).toBe('i18n:missions.errors.save403');
    });
});
