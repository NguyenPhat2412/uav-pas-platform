import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as profileForm from '@/forms/profile-form';
import {profileError, profilePayload} from '@/forms/profile-form';

test('profile payload trims approved fields, preserves revision and excludes administrative fields', () => {
    const data = profilePayload({
        fullName: '  Nguyễn Xuân Phát  ',
        phoneNumber: ' 0912345678 ',
        role: 'ROLE_ADMIN',
        id: 77
    }, 'a'.repeat(64));
    assert.deepEqual(data, {fullName: 'Nguyễn Xuân Phát', phoneNumber: '0912345678', expectedRevision: 'a'.repeat(64)});
    assert.equal(profilePayload({fullName: '   ', phoneNumber: '0912345678'}, 'b'.repeat(64)).fullName, null);
    assert.throws(() => profilePayload({fullName: 'A', phoneNumber: '123'}, undefined), /phiên bản/);

    assert.equal(profileForm.BILLING_PROFILE_FIELD_KEYS.includes('billingEmail'), true);

    const draft = profileForm.billingProfileDraftFromDetail({
        organizationName: 'Công ty UAV',
        taxCode: '0101234567',
        billingEmail: null,
        billingAddress: 'Hà Nội',
        emergencyContactName: null,
        emergencyContactPhone: null,
        version: 2,
        updatedAt: null,
    });
    assert.equal(draft.billingEmail, '');

    const payload = profileForm.toBillingProfilePayload({...draft, billingEmail: '  ke-toan@uav.vn  '}, 2);
    assert.equal(payload.fields.billingEmail, 'ke-toan@uav.vn');
    assert.equal(payload.version, 2);
});

test('profile rules live on the server: field errors from the API are returned for the inputs', () => {
    const failure = profileError({status: 400, code: 'PROFILE_PHONE_INVALID', fields: {phoneNumber: 'Số điện thoại Việt Nam gồm 10–11 chữ số.'}});
    assert.equal(failure.kind, 'fields');
    assert.deepEqual(failure.fields, {phoneNumber: 'Số điện thoại Việt Nam gồm 10–11 chữ số.'});
    assert.equal(failure.message, 'Số điện thoại Việt Nam gồm 10–11 chữ số.');
});

test('profile failures distinguish stale data, duplicate phone and uncertain network outcome without exposing internals', () => {
    assert.equal(profileError({status: 409, message: 'Phone number already exists in the system'}).kind, 'phone');
    assert.equal(profileError({status: 409, message: 'internal'}).kind, 'conflict');
    assert.equal(profileError({status: 0}).kind, 'uncertain');
    assert.doesNotMatch(profileError(new Error('SQL secret')).message, /SQL|secret/);
    assert.match(profileError({status: 403}).message, /tài khoản|Tài khoản/);
});

test('pure profile-form helpers enforce dynamic server AccountDeletionPolicy without hardcoded values', () => {
    const basePolicy = {
        enabled: true,
        eligible: true,
        confirmationPhrase: 'DELETE-MY-UAV-ACCOUNT',
        requirePassword: true,
        hasPassword: true,
        requireReason: true,
    };

    const empty = profileForm.emptyAccountDeletionDraft();
    assert.equal(profileForm.canSubmitAccountDeletion(empty, basePolicy), false);

    assert.equal(
        profileForm.canSubmitAccountDeletion(
            {confirmationPhrase: 'WRONG', currentPassword: 'secret', reason: 'No longer needed'},
            basePolicy,
        ),
        false,
    );
    assert.equal(
        profileForm.canSubmitAccountDeletion(
            {confirmationPhrase: 'DELETE-MY-UAV-ACCOUNT', currentPassword: '', reason: 'No longer needed'},
            basePolicy,
        ),
        false,
    );
    assert.equal(
        profileForm.canSubmitAccountDeletion(
            {confirmationPhrase: 'DELETE-MY-UAV-ACCOUNT', currentPassword: '', reason: 'No longer needed'},
            {...basePolicy, hasPassword: false},
        ),
        true,
    );
    assert.equal(
        profileForm.canSubmitAccountDeletion(
            {confirmationPhrase: 'DELETE-MY-UAV-ACCOUNT', currentPassword: 'secret', reason: '  '},
            basePolicy,
        ),
        false,
    );
    assert.equal(
        profileForm.canSubmitAccountDeletion(
            {confirmationPhrase: 'DELETE-MY-UAV-ACCOUNT', currentPassword: 'secret', reason: 'Closing test workspace'},
            basePolicy,
        ),
        true,
    );

    assert.deepEqual(
        profileForm.toAccountDeletionPayload(
            {confirmationPhrase: ' DELETE-MY-UAV-ACCOUNT ', currentPassword: 'secret', reason: '  Closing workspace  '},
            basePolicy,
        ),
        {confirmationPhrase: 'DELETE-MY-UAV-ACCOUNT', currentPassword: 'secret', reason: 'Closing workspace'},
    );
    assert.deepEqual(
        profileForm.toAccountDeletionPayload(
            {confirmationPhrase: 'CUSTOM-PHRASE', currentPassword: 'ignored', reason: ''},
            {...basePolicy, hasPassword: false, requireReason: false},
        ),
        {confirmationPhrase: 'CUSTOM-PHRASE'},
    );

    assert.equal(profileForm.canSubmitAccountDeletion({confirmationPhrase: 'DELETE-MY-UAV-ACCOUNT', currentPassword: 's', reason: 'r'}, {...basePolicy, enabled: false}), false);
    assert.deepEqual(profileForm.accountDeletionFieldErrors({fields: {confirmationPhrase: 'Mismatch'}}), {confirmationPhrase: 'Mismatch'});
    assert.equal(profileForm.accountDeletionFieldErrors(null), null);
    assert.deepEqual(profileForm.billingProfileFieldErrors({fields: {taxCode: 'Invalid'}}), {taxCode: 'Invalid'});
    assert.equal(profileForm.billingProfileFieldErrors({}), null);

    const pwdDraft = profileForm.emptyPasswordChangeDraft();
    assert.equal(profileForm.canSubmitPasswordChange(pwdDraft), false);
    assert.equal(profileForm.canSubmitPasswordChange({currentPassword: 'a', newPassword: 'b', confirmPassword: 'b'}), true);
    assert.deepEqual(profileForm.toPasswordChangePayload({currentPassword: 'a', newPassword: 'b', confirmPassword: 'c'}), {current: 'a', next: 'b', confirm: 'c'});
    assert.deepEqual(profileForm.passwordChangeFieldErrors({fields: {newPassword: 'Weak'}}), {newPassword: 'Weak'});
    assert.equal(profileForm.passwordChangeFieldErrors(null), null);
    assert.equal(profileForm.profileError({status: 401}).kind, 'other');
    assert.equal(profileForm.profileError({status: 422}).kind, 'other');
});
