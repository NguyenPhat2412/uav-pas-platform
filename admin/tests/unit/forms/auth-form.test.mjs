import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as authForm from '@/forms/auth-form';
import * as profileForm from '@/forms/profile-form';
import * as userForm from '@/forms/user-form';
import * as opsMissionForm from '../../../../operations/src/forms/operations-mission-form';

test('auth, profile, user and operations-mission forms normalize payloads and map structured errors', () => {
    assert.deepEqual(authForm.toLoginPayload('  pilot@uav.vn ', 'Secret#123'), {
        usernameOrEmail: 'pilot@uav.vn',
        password: 'Secret#123',
    });
    const orderedAuthErrors = authForm.authFieldErrors(
        {fields: {confirmPassword: 'Không khớp', username: 'Quá ngắn'}},
        ['username', 'email', 'confirmPassword'],
    );
    assert.deepEqual(orderedAuthErrors?.orderedNames, ['username', 'confirmPassword']);

    assert.deepEqual(
        profileForm.toPasswordChangePayload({
            currentPassword: 'old',
            newPassword: 'new',
            confirmPassword: 'new',
        }),
        {current: 'old', next: 'new', confirm: 'new'},
    );

    const userDraft = {
        ...userForm.emptyAdminCreateUserDraft(),
        username: ' operator_01 ',
        email: ' op@uav.vn ',
        phoneNumber: ' 0901234567 ',
        password: 'Password#1',
        confirmPassword: 'Password#1',
    };
    assert.equal(userForm.canSubmitAdminCreateUser(userDraft), true);
    assert.equal(userForm.toAdminCreateUserPayload(userDraft).fullName, undefined);

    assert.deepEqual(opsMissionForm.operationsMissionNotice({status: 403}, 'fallback'), {
        key: 'opsMissions.detail.errors.forbidden',
    });
    assert.deepEqual(
        opsMissionForm.operationsMissionNotice({status: 400, fields: {reason: 'Lý do quá dài.'}}, 'fallback'),
        {text: 'Lý do quá dài.'},
    );
});
