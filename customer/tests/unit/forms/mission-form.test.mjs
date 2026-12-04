import assert from 'node:assert/strict';
import {test} from 'vitest';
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
} from '@/forms/mission-form';

const form = {
    missionType: 'AREA_INSPECTION',
    title: 'Khảo sát ruộng lúa',
    requestedDate: '2030-05-01',
    startTime: '2030-05-01T10:00',
    expectedEndTime: '2030-05-01T11:00',
    locationName: 'Hà Nội',
    serviceId: 8,
    priority: 'HIGH',
    latitude: 0,
    longitude: 105.1234567,
    notes: 'Giữ nguyên ghi chú',
    description: 'Mô tả yêu cầu'
};

test('draft update sends every editable field and never changes service, type or ownership', () => {
    const detail = {
        ...form,
        id: 4,
        code: 'M004',
        customerId: 9,
        status: 'DRAFT',
        title: '  Khảo sát ruộng lúa  ',
        locationName: ' Hà Nội ',
        updatedAt: '2030-01-01'
    };
    const loaded = missionFormFromDetail(detail);
    const payload = missionUpdatePayload(loaded);
    assert.deepEqual(payload, {
        title: form.title,
        description: form.description,
        requestedDate: form.requestedDate,
        startTime: form.startTime,
        expectedEndTime: form.expectedEndTime,
        locationName: form.locationName,
        latitude: 0,
        longitude: form.longitude,
        priority: 'HIGH',
        notes: form.notes
    });
    assert.equal(loaded.serviceId, 8);
    assert.equal(loaded.missionType, 'AREA_INSPECTION');
    for (const key of ['id', 'code', 'customerId', 'serviceId', 'missionType', 'status', 'updatedAt']) assert.equal(key in payload, false, key);
    assert.equal(missionUpdatePayload({...loaded, notes: '', description: ''}).notes, '');
});

test('mission rules live on the server: the form shows its field errors as returned', () => {
    // Dates, lengths, coordinates and the flight area are judged by POST /missions/validate and create/update.
    const fields = {title: 'Tiêu đề không được vượt quá 180 ký tự.', 'flightPlan.vertices': 'Vùng bay quá nhỏ.'};
    assert.deepEqual(missionFieldErrors({status: 400, code: 'VALIDATION_ERROR', fields}), fields);
    assert.equal(missionFieldErrors({status: 400, fields: {}}), null);
    assert.equal(missionFieldErrors({status: 409, message: 'MISSION_DRAFT_STALE'}), null);
    assert.equal(missionFieldErrors(null), null);
    // The payload is sent as authored apart from trimming; nothing is dropped or clamped client-side.
    const raw = missionUpdatePayload({...form, title: '  ' + 'x'.repeat(300) + '  ', latitude: 95});
    assert.equal(raw.title, 'x'.repeat(300));
    assert.equal(raw.latitude, 95);
});

test('service catalogue codes cannot produce an invalid mission enum', () => {
    for (const code of ['SURVEY_PREMIUM_2026', 'area_inspection', '', undefined]) assert.equal(missionTypeForService(code, 'AERIAL_RECORDING'), 'AERIAL_RECORDING');
    assert.equal(missionTypeForService('DATA_COLLECTION', 'OTHER'), 'DATA_COLLECTION');
});

test('edit action requires the owner, draft status and effective update permission', () => {
    const mission = {...form, customerId: 9, status: 'DRAFT'};
    assert.equal(canEditMission(mission, 9, true), true);
    assert.equal(canEditMission(mission, 10, true), false);
    assert.equal(canEditMission(mission, undefined, true), false);
    assert.equal(canEditMission(mission, 9, false), false);
    for (const status of ['PENDING_CONFIRMATION', 'CONFIRMED', 'READY', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REJECTED', 'FAILED']) assert.equal(canEditMission({
        ...mission,
        status
    }, 9, true), false, status);
});

test('pagination covers records beyond twenty and filter changes return to the first page', () => {
    assert.deepEqual(missionPageRange({page: 0, size: 20, content: Array(20), totalElements: 43}), {
        first: 1,
        last: 20,
        total: 43
    });
    assert.deepEqual(missionPageRange({page: 2, size: 20, content: Array(3), totalElements: 43}), {
        first: 41,
        last: 43,
        total: 43
    });
    assert.deepEqual(missionPageRange({page: 0, size: 20, content: [], totalElements: 0}), {
        first: 0,
        last: 0,
        total: 0
    });
    assert.deepEqual(missionListFilters('M001', 'DRAFT'), {search: 'M001', status: 'DRAFT', page: 0});
});

test('errors do not expose backend internals and distinguish conflict recovery', () => {
    assert.match(missionFormError({status: 409, message: 'secret internal details'}), /bản mới nhất/);
    assert.match(missionFormError({status: 403}), /không có quyền/);
    assert.doesNotMatch(missionFormError(new Error('SQL diagnostic')), /SQL|diagnostic/);
});

test('draft PATCH carries the version loaded with the form and excludes privileged fields', () => {
    const payload = missionDraftUpdatePayload({...form, version: 99, customerId: 50, status: 'COMPLETED'}, 3);
    assert.equal(payload.expectedVersion, 3);
    assert.equal(payload.title, form.title);
    for (const field of ['version', 'customerId', 'status', 'serviceId', 'missionType']) assert.equal(field in payload, false);
});

test('a missing or invalid draft version cannot produce an unprotected PATCH', () => {
    for (const version of [undefined, null, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1]) {
        assert.throws(() => missionDraftUpdatePayload(form, version), /phiên bản/);
    }
    assert.equal(missionDraftUpdatePayload(form, 0).expectedVersion, 0);
});

test('Mission creation validates flight plan geometry, builds create/draft payloads, and sanitizes validation errors', () => {
    assert.equal(flightPlanComplete({areaType: 'POLYGON', vertices: [{lat: 21, lng: 105}, {lat: 21.1, lng: 105}]}), false);
    assert.equal(flightPlanComplete({
        areaType: 'POLYGON',
        vertices: [{lat: 21, lng: 105}, {lat: 21.1, lng: 105}, {lat: 21.1, lng: 105.1}],
    }), true);

    assert.equal(flightPlanComplete({areaType: 'CIRCLE', vertices: [{lat: 21, lng: 105}], radiusMeters: 0}), false);
    assert.equal(flightPlanComplete({areaType: 'CIRCLE', vertices: [], radiusMeters: 200}), false);
    assert.equal(flightPlanComplete({areaType: 'CIRCLE', vertices: [{lat: 21, lng: 105}], radiusMeters: 200}), true);

    assert.equal(flightPlanComplete({areaType: 'POINT', vertices: [], takeoffLatitude: 0, takeoffLongitude: 0}), true);
    assert.equal(flightPlanComplete({areaType: 'POINT', vertices: [], takeoffLatitude: 21, takeoffLongitude: null}), false);

    const baseForm = {
        missionType: 'AREA_INSPECTION',
        serviceId: 12,
        title: '  Khảo sát điện mặt trời  ',
        description: 'Kiểm tra tấm pin',
        requestedDate: '2026-06-15',
        startTime: '2026-06-15T08:00',
        expectedEndTime: '2026-06-15T10:00',
        locationName: '  Ninh Thuận  ',
        latitude: 11.564,
        longitude: 108.988,
        listingId: 55,
        bookingUnits: 4,
        openRfq: true,
    };
    const created = missionCreatePayload(baseForm);
    assert.equal(created.title, 'Khảo sát điện mặt trời');
    assert.equal(created.locationName, 'Ninh Thuận');
    assert.equal(created.priority, 'NORMAL');
    assert.equal(created.listingId, 55);
    assert.equal(created.bookingUnits, 4);
    assert.equal(created.openRfq, true);
    assert.equal('flightPlan' in created, false);

    assert.throws(() => missionDraftUpdatePayload(baseForm, -1));
    assert.throws(() => missionDraftUpdatePayload(baseForm, 1.5));
    assert.throws(() => missionDraftUpdatePayload(baseForm, Number.NaN));
    assert.equal(missionDraftUpdatePayload(baseForm, 0).expectedVersion, 0);
    assert.equal(missionDraftUpdatePayload(baseForm, 3).expectedVersion, 3);

    assert.match(missionFormError({code: 'AIRSPACE_PROHIBITED_ZONE'}), /vùng cấm bay/i);
    assert.equal(
        missionFormError({status: 400, fields: {title: 'Tiêu đề quá ngắn'}}),
        'Tiêu đề quá ngắn',
    );
    assert.doesNotMatch(
        missionFormError({status: 400, message: 'org.hibernate.exception.SQLGrammarException: SELECT *'}),
        /SQL|hibernate/i,
    );
});
