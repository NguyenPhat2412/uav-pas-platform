import {describe, expect, test} from 'vitest';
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
} from '@/shared/forms/permit-form';

describe('shared/forms/permit-form', () => {
    test('normalizes datetime-local and ISO strings with/without timezone offsets', () => {
        expect(toDateTimeLocalValue(null)).toBe('');
        expect(toDateTimeLocalValue('   ')).toBe('');
        expect(toDateTimeLocalValue('2026-12-10T08:30:45+07:00')).toBe('2026-12-10T08:30');
        expect(toDateTimeLocalValue('2026-12-10')).toBe('2026-12-10');

        expect(normalizePermitDateTime('')).toBe('');
        expect(normalizePermitDateTime('2026-12-10T08:30')).toBe('2026-12-10T08:30:00');
        expect(normalizePermitDateTime('2026-12-10T08:30:15.123Z')).toBe('2026-12-10T08:30:15');
        expect(normalizePermitDateTime('2026-12-10T08:30:15+07:00')).toBe('2026-12-10T08:30:15');
        expect(normalizePermitDateTime('custom-text')).toBe('custom-text');
    });

    test('hydrates draft from empty/existing permit, validates submission bounds, and builds payloads', () => {
        const empty = emptyPermitDraft({
            startTime: '2026-12-10T08:00:00Z',
            expectedEndTime: '2026-12-10T10:00:00Z',
            altitudeAglMeters: 79.6,
        });
        expect(empty).toMatchObject({validFrom: '2026-12-10T08:00', validUntil: '2026-12-10T10:00', maxAltitudeMeters: '80'});

        expect(permitDraftFromMission(null, {altitudeAglMeters: 50}).maxAltitudeMeters).toBe('50');
        const hydrated = permitDraftFromMission({
            permitNumber: 'PM-2026',
            permitAuthority: 'CAAV',
            validFrom: '2026-12-10T08:00:00',
            validUntil: '2026-12-10T11:00:00',
            maxAltitudeMeters: 120,
            permitMediaId: 55,
            note: 'Approved',
        } as never);
        expect(hydrated.permitMediaId).toBe('55');

        expect(canSubmitPermitDraft(hydrated)).toBe(true);
        expect(canSubmitPermitDraft({...hydrated, permitNumber: ' '})).toBe(false);
        expect(canSubmitPermitDraft({...hydrated, validUntil: hydrated.validFrom})).toBe(false);
        expect(canSubmitPermitDraft({...hydrated, maxAltitudeMeters: 'not-a-num'})).toBe(false);
        expect(canSubmitPermitDraft({...hydrated, permitMediaId: '0'})).toBe(false);
        expect(canSubmitPermitDraft({...hydrated, permitMediaId: '1.5'})).toBe(false);

        expect(toPermitUpsertPayload({...hydrated, maxAltitudeMeters: '119.6', note: '  ok  '})).toEqual({
            permitNumber: 'PM-2026',
            permitAuthority: 'CAAV',
            validFrom: '2026-12-10T08:00:00',
            validUntil: '2026-12-10T11:00:00',
            maxAltitudeMeters: 120,
            permitMediaId: 55,
            note: 'ok',
        });

        expect(toPermitVerifyPayload(true, '  Checked  ')).toEqual({approved: true, note: 'Checked'});
        expect(toPermitVerifyPayload(false, '   ')).toEqual({approved: false, note: null});
    });

    test('enforces edit and verify authorization rules and extracts field errors', () => {
        expect(effectivePermitStatus(null)).toBe('NOT_REQUIRED');
        expect(effectivePermitStatus({status: 'VERIFIED'} as never)).toBe('VERIFIED');

        expect(canEditMissionPermit({status: 'IN_PROGRESS', customerId: 1, operatorId: 2}, 1, true, true)).toBe(false);
        expect(canEditMissionPermit({status: 'DRAFT', customerId: 1, operatorId: 2}, 99, true)).toBe(true);
        expect(canEditMissionPermit({status: 'DRAFT', customerId: 1, operatorId: 2}, 2, false)).toBe(true);
        expect(canEditMissionPermit({status: 'DRAFT', customerId: 1, operatorId: 2}, 99, false)).toBe(false);

        expect(canVerifyMissionPermit({status: 'PENDING_CONFIRMATION', permit: {permitNumber: 'PM-1', status: 'SUBMITTED'} as never}, true)).toBe(true);
        expect(canVerifyMissionPermit({status: 'PENDING_CONFIRMATION', permit: {permitNumber: 'PM-1', status: 'SUBMITTED'} as never}, false)).toBe(false);
        expect(canVerifyMissionPermit({status: 'COMPLETED', permit: {permitNumber: 'PM-1', status: 'SUBMITTED'} as never}, true)).toBe(false);
        expect(canVerifyMissionPermit({status: 'DRAFT', permit: {permitNumber: ' ', status: 'PENDING'} as never}, true)).toBe(false);

        expect(permitFieldErrors(null)).toBeNull();
        expect(permitFieldErrors({fields: {permitNumber: 'Duplicate'}})).toEqual({permitNumber: 'Duplicate'});
    });
});
