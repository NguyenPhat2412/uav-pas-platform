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

describe('permit-form', () => {
    it('normalizes datetimes and hydrates defaults vs existing mission permit', () => {
        expect(toDateTimeLocalValue(null)).toBe('');
        expect(toDateTimeLocalValue('   ')).toBe('');
        expect(toDateTimeLocalValue('2026-06-01T07:15:30Z')).toBe('2026-06-01T07:15');
        expect(normalizePermitDateTime('')).toBe('');
        expect(normalizePermitDateTime('2026-06-01T07:15')).toBe('2026-06-01T07:15:00');
        expect(normalizePermitDateTime('2026-06-01T07:15:30.123+07:00')).toBe('2026-06-01T07:15:30');
        expect(normalizePermitDateTime('2026-06-01')).toBe('2026-06-01');

        const defaults = {startTime: '2026-06-01T07:00:00', expectedEndTime: '2026-06-01T09:00:00', altitudeAglMeters: 95.6};
        expect(emptyPermitDraft(defaults)).toMatchObject({
            validFrom: '2026-06-01T07:00',
            validUntil: '2026-06-01T09:00',
            maxAltitudeMeters: '96',
        });

        expect(permitDraftFromMission(null, defaults).maxAltitudeMeters).toBe('96');
        expect(permitDraftFromMission({
            permitNumber: 'CAAV-01',
            permitAuthority: 'Cục Tác chiến',
            validFrom: '2026-06-02T08:00:00',
            validUntil: '2026-06-02T12:00:00',
            maxAltitudeMeters: 120,
            permitMediaId: 55,
            note: 'OK',
            status: 'SUBMITTED',
        }, defaults)).toEqual({
            permitNumber: 'CAAV-01',
            permitAuthority: 'Cục Tác chiến',
            validFrom: '2026-06-02T08:00',
            validUntil: '2026-06-02T12:00',
            maxAltitudeMeters: '120',
            permitMediaId: '55',
            note: 'OK',
        });
    });

    it('validates permit drafts, builds payloads, and enforces edit/verify permissions', () => {
        const valid = {
            permitNumber: ' P-100 ',
            permitAuthority: ' CAAV ',
            validFrom: '2026-06-02T08:00',
            validUntil: '2026-06-02T10:00',
            maxAltitudeMeters: '119.6',
            permitMediaId: '77',
            note: '  attached  ',
        };
        expect(canSubmitPermitDraft(valid)).toBe(true);
        expect(canSubmitPermitDraft({...valid, permitNumber: ' '})).toBe(false);
        expect(canSubmitPermitDraft({...valid, validUntil: '2026-06-02T07:00'})).toBe(false);
        expect(canSubmitPermitDraft({...valid, maxAltitudeMeters: 'abc'})).toBe(false);
        expect(canSubmitPermitDraft({...valid, permitMediaId: '-1'})).toBe(false);
        expect(canSubmitPermitDraft({...valid, permitMediaId: '1.5'})).toBe(false);

        expect(toPermitUpsertPayload(valid)).toEqual({
            permitNumber: 'P-100',
            permitAuthority: 'CAAV',
            validFrom: '2026-06-02T08:00:00',
            validUntil: '2026-06-02T10:00:00',
            maxAltitudeMeters: 120,
            permitMediaId: 77,
            note: 'attached',
        });
        expect(toPermitVerifyPayload(true, '  approved  ')).toEqual({approved: true, note: 'approved'});
        expect(toPermitVerifyPayload(false, '   ')).toEqual({approved: false, note: null});
        expect(effectivePermitStatus(null)).toBe('NOT_REQUIRED');
        expect(effectivePermitStatus({status: 'VERIFIED'} as never)).toBe('VERIFIED');

        expect(canEditMissionPermit({status: 'IN_PROGRESS', customerId: 1, operatorId: 2}, 1, true, true)).toBe(false);
        expect(canEditMissionPermit({status: 'CONFIRMED', customerId: 1, operatorId: 2}, 99, true, false)).toBe(true);
        expect(canEditMissionPermit({status: 'CONFIRMED', customerId: 1, operatorId: 2}, 1, false, false)).toBe(true);
        expect(canEditMissionPermit({status: 'CONFIRMED', customerId: 1, operatorId: 2}, 2, false, false)).toBe(true);
        expect(canEditMissionPermit({status: 'CONFIRMED', customerId: 1, operatorId: 2}, 3, false, false)).toBe(false);

        expect(canVerifyMissionPermit({status: 'CONFIRMED', permit: {permitNumber: 'P-1', status: 'SUBMITTED'} as never}, true)).toBe(true);
        expect(canVerifyMissionPermit({status: 'CONFIRMED', permit: {permitNumber: 'P-1', status: 'VERIFIED'} as never}, true)).toBe(false);
        expect(canVerifyMissionPermit({status: 'CONFIRMED', permit: {permitNumber: 'P-1', status: 'SUBMITTED'} as never}, false)).toBe(false);
        expect(canVerifyMissionPermit({status: 'COMPLETED', permit: {permitNumber: 'P-1', status: 'SUBMITTED'} as never}, true)).toBe(false);
        expect(permitFieldErrors({fields: {permitNumber: 'Invalid'}})).toEqual({permitNumber: 'Invalid'});
        expect(permitFieldErrors(null)).toBeNull();
    });
});
