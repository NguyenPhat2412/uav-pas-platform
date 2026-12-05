import {describe, expect, it} from 'vitest';
import {
    accountDeletionFieldErrors,
    billingProfileDraftFromDetail,
    billingProfileFieldErrors,
    canSubmitAccountDeletion,
    canSubmitPasswordChange,
    emptyAccountDeletionDraft,
    emptyPasswordChangeDraft,
    passwordChangeFieldErrors,
    profileError,
    profilePayload,
    toAccountDeletionPayload,
    toBillingProfilePayload,
    toPasswordChangePayload,
} from '@/forms/profile-form';

const VALID_REV = 'a'.repeat(64);

describe('forms/profile-form', () => {
    it('requires a 64-hex revision hash for profilePayload and normalizes fields', () => {
        expect(() => profilePayload({fullName: 'An', phoneNumber: '0901234567'}, 'short')).toThrow();
        expect(profilePayload({fullName: '   ', phoneNumber: ' 0901234567 '}, VALID_REV)).toEqual({
            fullName: null,
            phoneNumber: '0901234567',
            expectedRevision: VALID_REV,
        });
    });

    it('classifies profile errors across fields, phone duplicate 409, revision conflict 409, 401, 403, 5xx, and 400', () => {
        const t = (key: string) => `t:${key}`;
        expect(profileError({fields: {phoneNumber: 'Sai định dạng'}})).toEqual({
            kind: 'fields',
            message: 'Sai định dạng',
            fields: {phoneNumber: 'Sai định dạng'},
        });
        expect(profileError({status: 409, code: 'PHONE_EXISTS'}, t)).toEqual({kind: 'phone', message: 't:profile.errors.phoneTaken'});
        expect(profileError({status: 409, message: 'Stale'}, t)).toEqual({kind: 'conflict', message: 't:profile.errors.conflict'});
        expect(profileError({status: 401}, t)).toEqual({kind: 'other', message: 't:profile.errors.session'});
        expect(profileError({status: 403}, t)).toEqual({kind: 'other', message: 't:profile.errors.forbidden'});
        expect(profileError({status: 503}, t)).toEqual({kind: 'uncertain', message: 't:profile.errors.uncertain'});
        expect(profileError({status: 400}, t)).toEqual({kind: 'other', message: 't:profile.errors.other'});
    });

    it('handles billing profile, password change, and account deletion drafts/policies', () => {
        const billing = billingProfileDraftFromDetail({
            organizationName: 'UAV Corp',
            taxCode: null,
            billingEmail: 'bill@uav.vn',
            billingAddress: 'HN',
            emergencyContactName: null,
            emergencyContactPhone: null,
            version: 2,
        } as never);
        expect(billing.taxCode).toBe('');
        expect(toBillingProfilePayload({...billing, organizationName: '  UAV Corp  '}, 2)).toEqual({
            fields: {...billing, organizationName: 'UAV Corp'},
            version: 2,
        });
        expect(billingProfileFieldErrors({fields: {taxCode: 'Invalid'}})).toEqual({taxCode: 'Invalid'});

        const pw = emptyPasswordChangeDraft();
        expect(canSubmitPasswordChange(pw)).toBe(false);
        expect(canSubmitPasswordChange({currentPassword: 'a', newPassword: 'b', confirmPassword: 'b'})).toBe(true);
        expect(toPasswordChangePayload({currentPassword: 'a', newPassword: 'b', confirmPassword: 'b'})).toEqual({
            current: 'a', next: 'b', confirm: 'b',
        });
        expect(passwordChangeFieldErrors(null)).toBeNull();

        const policy = {
            enabled: true,
            eligible: true,
            confirmationPhrase: 'DELETE MY ACCOUNT',
            requirePassword: true,
            hasPassword: true,
            requireReason: true,
        };
        const del = emptyAccountDeletionDraft();
        expect(canSubmitAccountDeletion(del, policy)).toBe(false);
        expect(canSubmitAccountDeletion({confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: 'pw', reason: 'done'}, policy)).toBe(true);
        expect(canSubmitAccountDeletion({confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: '', reason: 'done'}, policy)).toBe(false);
        expect(canSubmitAccountDeletion({confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: 'pw', reason: ' '}, policy)).toBe(false);
        expect(canSubmitAccountDeletion({confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: 'pw', reason: 'done'}, {...policy, eligible: false})).toBe(false);

        expect(toAccountDeletionPayload({confirmationPhrase: ' DELETE MY ACCOUNT ', currentPassword: 'pw', reason: ' leaving '}, policy)).toEqual({
            confirmationPhrase: 'DELETE MY ACCOUNT',
            currentPassword: 'pw',
            reason: 'leaving',
        });
        expect(toAccountDeletionPayload({confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: 'pw', reason: '   '}, {requirePassword: false, hasPassword: false})).toEqual({
            confirmationPhrase: 'DELETE MY ACCOUNT',
        });
        expect(accountDeletionFieldErrors({fields: {confirmationPhrase: 'Mismatch'}})).toEqual({confirmationPhrase: 'Mismatch'});
    });
});
