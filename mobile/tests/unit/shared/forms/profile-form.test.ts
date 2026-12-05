import {describe, expect, test} from 'vitest';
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
} from '@/shared/forms/profile-form';

const VALID_REV = 'a'.repeat(64);

describe('shared/forms/profile-form', () => {
    test('profilePayload validates 64-hex-char revision and trims fields', () => {
        expect(() => profilePayload({fullName: 'An', phoneNumber: '0901'}, 'short')).toThrow(/phiên bản hồ sơ/);
        expect(profilePayload({fullName: '  ', phoneNumber: ' 0901234567 '}, VALID_REV)).toEqual({
            fullName: null,
            phoneNumber: '0901234567',
            expectedRevision: VALID_REV,
        });
    });

    test('profileError classifies fields, phone conflict, revision conflict, 401/403, 5xx/offline, and fallback', () => {
        expect(profileError({fields: {phoneNumber: 'Invalid phone'}})).toEqual({
            kind: 'fields',
            message: 'Invalid phone',
            fields: {phoneNumber: 'Invalid phone'},
        });
        expect(profileError({status: 409, code: 'PHONE_EXISTS'})).toMatchObject({kind: 'phone'});
        expect(profileError({status: 409, message: 'Phone number already exists in the system'})).toMatchObject({kind: 'phone'});
        expect(profileError({status: 409, message: 'Revision mismatch'})).toMatchObject({kind: 'conflict'});
        expect(profileError({status: 401})).toMatchObject({kind: 'other'});
        expect(profileError({status: 403})).toMatchObject({kind: 'other'});
        expect(profileError({status: 503})).toMatchObject({kind: 'uncertain'});
        expect(profileError(new Error('network'))).toMatchObject({kind: 'uncertain'});
        expect(profileError({status: 400})).toMatchObject({kind: 'other'});
        expect(profileError({status: 401}, key => `t:${key}`).message).toBe('t:profile.errors.session');
    });

    test('billing profile, password change, and account deletion drafts/validation/payloads', () => {
        const billingDraft = billingProfileDraftFromDetail({
            organizationName: 'UAV Co',
            taxCode: null,
            billingEmail: 'acc@uav.vn',
            billingAddress: 'Hanoi',
            emergencyContactName: null,
            emergencyContactPhone: '0909',
        } as never);
        expect(billingDraft.taxCode).toBe('');
        expect(toBillingProfilePayload({...billingDraft, organizationName: '  UAV Co  '}, 3)).toEqual({
            fields: {
                organizationName: 'UAV Co',
                taxCode: '',
                billingEmail: 'acc@uav.vn',
                billingAddress: 'Hanoi',
                emergencyContactName: '',
                emergencyContactPhone: '0909',
            },
            version: 3,
        });
        expect(billingProfileFieldErrors({fields: {taxCode: 'Invalid'}})).toEqual({taxCode: 'Invalid'});
        expect(billingProfileFieldErrors(null)).toBeNull();

        const pwDraft = emptyPasswordChangeDraft();
        expect(canSubmitPasswordChange(pwDraft)).toBe(false);
        const filledPw = {currentPassword: 'old', newPassword: 'new', confirmPassword: 'new'};
        expect(canSubmitPasswordChange(filledPw)).toBe(true);
        expect(toPasswordChangePayload(filledPw)).toEqual({current: 'old', next: 'new', confirm: 'new'});
        expect(passwordChangeFieldErrors({fields: {newPassword: 'Weak'}})).toEqual({newPassword: 'Weak'});
        expect(passwordChangeFieldErrors({})).toBeNull();

        const delDraft = emptyAccountDeletionDraft();
        const policy = {
            enabled: true,
            eligible: true,
            confirmationPhrase: 'DELETE MY ACCOUNT',
            requirePassword: true,
            hasPassword: true,
            requireReason: true,
        };
        expect(canSubmitAccountDeletion(delDraft, policy)).toBe(false);
        expect(canSubmitAccountDeletion({...delDraft, confirmationPhrase: 'DELETE MY ACCOUNT'}, {...policy, enabled: false})).toBe(false);
        expect(canSubmitAccountDeletion({confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: '', reason: 'Bye'}, policy)).toBe(false);
        expect(canSubmitAccountDeletion({confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: 'pw', reason: '   '}, policy)).toBe(false);
        expect(canSubmitAccountDeletion({confirmationPhrase: ' DELETE MY ACCOUNT ', currentPassword: 'pw', reason: ' Done '}, policy)).toBe(true);

        expect(
            toAccountDeletionPayload({confirmationPhrase: ' DELETE MY ACCOUNT ', currentPassword: 'pw', reason: ' Done '}, policy),
        ).toEqual({
            confirmationPhrase: 'DELETE MY ACCOUNT',
            currentPassword: 'pw',
            reason: 'Done',
        });
        expect(
            toAccountDeletionPayload(
                {confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: 'pw', reason: '   '},
                {requirePassword: true, hasPassword: false},
            ),
        ).toEqual({confirmationPhrase: 'DELETE MY ACCOUNT'});
        expect(accountDeletionFieldErrors({fields: {confirmationPhrase: 'Mismatch'}})).toEqual({confirmationPhrase: 'Mismatch'});
        expect(accountDeletionFieldErrors(null)).toBeNull();
    });
});
