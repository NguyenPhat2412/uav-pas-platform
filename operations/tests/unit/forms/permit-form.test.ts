import {describe, expect, it} from 'vitest';
import {
    canEditMissionPermit,
    canSubmitPermitDraft,
    canVerifyMissionPermit,
    effectivePermitStatus,
    emptyPermitDraft,
    normalizePermitDateTime,
    permitDraftFromMission,
    permitFieldErrors,
    toDateTimeLocalValue,
    toPermitUpsertPayload,
    toPermitVerifyPayload,
} from '@/forms/permit-form';

describe('forms/permit-form', () => {
    it('normalizes ISO/offset datetimes to datetime-local and Spring LocalDateTime formats', () => {
        expect(toDateTimeLocalValue(null)).toBe('');
        expect(toDateTimeLocalValue('  ')).toBe('');
        expect(toDateTimeLocalValue('2026-06-01T08:30:45+07:00')).toBe('2026-06-01T08:30');

        expect(normalizePermitDateTime('')).toBe('');
        expect(normalizePermitDateTime('2026-06-01T08:30')).toBe('2026-06-01T08:30:00');
        expect(normalizePermitDateTime('2026-06-01T08:30:45.123Z')).toBe('2026-06-01T08:30:45');
        expect(normalizePermitDateTime('2026-06-01T08:30:45+07:00')).toBe('2026-06-01T08:30:45');
    });

    it('hydrates drafts from mission defaults or existing permit and validates submission boundaries', () => {
        const defaults = {startTime: '2026-06-01T08:00:00', expectedEndTime: '2026-06-01T12:00:00', altitudeAglMeters: 119.6};
        const empty = emptyPermitDraft(defaults);
        expect(empty).toMatchObject({validFrom: '2026-06-01T08:00', validUntil: '2026-06-01T12:00', maxAltitudeMeters: '120'});
        expect(permitDraftFromMission(null, defaults)).toEqual(empty);

        const hydrated = permitDraftFromMission({
            status: 'SUBMITTED',
            permitNumber: 'GP-01',
            permitAuthority: 'BQP',
            validFrom: '2026-06-01T07:00:00',
            validUntil: '2026-06-01T18:00:00',
            maxAltitudeMeters: 150,
            permitMediaId: 99,
            note: 'Đã duyệt',
        }, defaults);
        expect(canSubmitPermitDraft(hydrated)).toBe(true);

        // Inverted validity range rejected
        expect(canSubmitPermitDraft({...hydrated, validUntil: '2026-06-01T07:00'})).toBe(false);
        // Non-numeric altitude or invalid mediaId rejected
        expect(canSubmitPermitDraft({...hydrated, maxAltitudeMeters: 'abc'})).toBe(false);
        expect(canSubmitPermitDraft({...hydrated, permitMediaId: '0'})).toBe(false);
        expect(canSubmitPermitDraft({...hydrated, permitNumber: '   '})).toBe(false);

        expect(toPermitUpsertPayload({...hydrated, maxAltitudeMeters: '120.4', note: '  ok  '})).toEqual({
            permitNumber: 'GP-01',
            permitAuthority: 'BQP',
            validFrom: '2026-06-01T07:00:00',
            validUntil: '2026-06-01T18:00:00',
            maxAltitudeMeters: 120,
            permitMediaId: 99,
            note: 'ok',
        });

        expect(toPermitVerifyPayload(true, '  Hợp lệ  ')).toEqual({approved: true, note: 'Hợp lệ'});
        expect(toPermitVerifyPayload(false, '   ')).toEqual({approved: false, note: null});
    });

    it('enforces preflight-only edit and verification permissions and extracts field errors', () => {
        expect(effectivePermitStatus(null)).toBe('NOT_REQUIRED');
        expect(effectivePermitStatus({status: 'VERIFIED'})).toBe('VERIFIED');

        expect(canEditMissionPermit({status: 'IN_PROGRESS', customerId: 1, operatorId: 2}, 1, true, true)).toBe(false);
        expect(canEditMissionPermit({status: 'CONFIRMED', customerId: 1, operatorId: 2}, 2, false)).toBe(true);
        expect(canEditMissionPermit({status: 'CONFIRMED', customerId: 1, operatorId: 2}, 9, false)).toBe(false);
        expect(canEditMissionPermit({status: 'CONFIRMED', customerId: 1, operatorId: 2}, 9, true)).toBe(true);

        expect(canVerifyMissionPermit({status: 'CONFIRMED', permit: {status: 'SUBMITTED', permitNumber: 'GP-1'}}, true)).toBe(true);
        expect(canVerifyMissionPermit({status: 'CONFIRMED', permit: {status: 'SUBMITTED', permitNumber: 'GP-1'}}, false)).toBe(false);
        expect(canVerifyMissionPermit({status: 'COMPLETED', permit: {status: 'SUBMITTED', permitNumber: 'GP-1'}}, true)).toBe(false);
        expect(canVerifyMissionPermit({status: 'CONFIRMED', permit: {status: 'VERIFIED', permitNumber: 'GP-1'}}, true)).toBe(false);
        expect(canVerifyMissionPermit({status: 'CONFIRMED', permit: {status: 'SUBMITTED', permitNumber: '   '}}, true)).toBe(false);

        expect(permitFieldErrors(null)).toBeNull();
        expect(permitFieldErrors({fields: {validUntil: 'Hết hạn phải sau bắt đầu'}})).toEqual({
            validUntil: 'Hết hạn phải sau bắt đầu',
        });
    });
});
