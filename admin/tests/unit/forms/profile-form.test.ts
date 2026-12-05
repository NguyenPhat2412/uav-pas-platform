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

describe('forms/profile-form', () => {
    it('enforces 64-hex expectedRevision on profilePayload and trims fields', () => {
        const rev = '0123456789abcdef'.repeat(4);
        expect(profilePayload({fullName: '  ', phoneNumber: ' 0901234567 '}, rev)).toEqual({
            fullName: null,
            phoneNumber: '0901234567',
            expectedRevision: rev,
        });
        expect(() => profilePayload({fullName: 'An', phoneNumber: '090'}, 'short')).toThrow();
    });

    it('classifies profileError across field errors, duplicate phone 409, revision conflict 409, 401/403/500/other', () => {
        expect(profileError({fields: {phoneNumber: 'Sai định dạng'}})).toEqual({
            kind: 'fields',
            message: 'Sai định dạng',
            fields: {phoneNumber: 'Sai định dạng'},
        });
        expect(profileError({status: 409, code: 'PHONE_EXISTS'}).kind).toBe('phone');
        expect(profileError({status: 409, message: 'Phone number already exists in the system'}).kind).toBe('phone');
        expect(profileError({status: 409, message: 'Stale revision'}).kind).toBe('conflict');
        expect(profileError({status: 401}).kind).toBe('other');
        expect(profileError({status: 403}).kind).toBe('other');
        expect(profileError({status: 503}).kind).toBe('uncertain');
        expect(profileError(new Error('Network')).kind).toBe('uncertain');
        expect(profileError({status: 400}).kind).toBe('other');
    });

    it('handles billing profile, password change, and account deletion policy rules', () => {
        const bp = billingProfileDraftFromDetail({
            organizationName: 'UAV Corp',
            taxCode: null,
            billingEmail: 'acc@uav.vn',
            billingAddress: null,
            emergencyContactName: 'An',
            emergencyContactPhone: '0901',
        } as never);
        expect(bp.taxCode).toBe('');
        expect(toBillingProfilePayload({...bp, organizationName: '  UAV Corp  '}, 4)).toMatchObject({
            version: 4,
            fields: {organizationName: 'UAV Corp', taxCode: ''},
        });
        expect(billingProfileFieldErrors({fields: {taxCode: 'Invalid'}})).toEqual({taxCode: 'Invalid'});
        expect(billingProfileFieldErrors({})).toBeNull();

        const pwDraft = emptyPasswordChangeDraft();
        expect(canSubmitPasswordChange(pwDraft)).toBe(false);
        expect(canSubmitPasswordChange({currentPassword: 'a', newPassword: 'b', confirmPassword: 'b'})).toBe(true);
        expect(toPasswordChangePayload({currentPassword: 'a', newPassword: 'b', confirmPassword: 'b'})).toEqual({
            current: 'a',
            next: 'b',
            confirm: 'b',
        });
        expect(passwordChangeFieldErrors({fields: {currentPassword: 'Wrong'}})).toEqual({currentPassword: 'Wrong'});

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
        expect(
            canSubmitAccountDeletion(
                {confirmationPhrase: ' DELETE MY ACCOUNT ', currentPassword: 'pw', reason: '  no longer needed  '},
                policy,
            ),
        ).toBe(true);
        expect(
            canSubmitAccountDeletion(
                {confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: '', reason: 'ok'},
                policy,
            ),
        ).toBe(false);
        expect(
            canSubmitAccountDeletion(
                {confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: 'pw', reason: 'ok'},
                {...policy, eligible: false},
            ),
        ).toBe(false);

        expect(
            toAccountDeletionPayload(
                {confirmationPhrase: ' DELETE MY ACCOUNT ', currentPassword: 'pw', reason: '  leaving '},
                policy,
            ),
        ).toEqual({
            confirmationPhrase: 'DELETE MY ACCOUNT',
            currentPassword: 'pw',
            reason: 'leaving',
        });
        expect(
            toAccountDeletionPayload(
                {confirmationPhrase: 'DELETE MY ACCOUNT', currentPassword: 'pw', reason: '  '},
                {requirePassword: true, hasPassword: false},
            ),
        ).toEqual({confirmationPhrase: 'DELETE MY ACCOUNT'});
        expect(accountDeletionFieldErrors({fields: {currentPassword: 'Sai'}})).toEqual({currentPassword: 'Sai'});
    });
});
