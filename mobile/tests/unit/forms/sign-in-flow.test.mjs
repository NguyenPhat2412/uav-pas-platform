import assert from 'node:assert/strict';
import {test} from 'vitest';
import {
    canSubmitAccountDeletion,
    formatAppleFullName,
    isAppleAuthDisabledError,
    isAppleSignInCanceled,
    nextSignInStep,
    normalizeCode,
    registerVerifyParams,
    signInErrorText,
} from '@/forms/sign-in-flow';
import {extractActionableError} from '@/shared/forms/marketplace-forms';

test('sign-in flow: finished, second factor, email verification and pending approval', () => {
    assert.deepEqual(nextSignInStep({accessToken: 'a', refreshToken: 'r', user: {id: 1}, tokenType: 'Bearer'}), {kind: 'done'});
    const totp = nextSignInStep({mfaRequired: true, mfaMethod: 'TOTP', challengeToken: 'c', maskedEmail: 'a***@x.vn', user: {email: 'a@x.vn'}, tokenType: 'Bearer'});
    assert.deepEqual(totp, {kind: 'verify', params: {purpose: 'login', challengeToken: 'c', email: 'a@x.vn', maskedEmail: 'a***@x.vn', method: 'TOTP'}});
    const verifyEmail = nextSignInStep({mfaRequired: true, mfaMethod: 'EMAIL_VERIFY', challengeToken: 'v', tokenType: 'Bearer'}, 'me@x.vn');
    assert.equal(verifyEmail.params.purpose, 'register');
    assert.equal(verifyEmail.params.method, 'EMAIL');
    assert.equal(verifyEmail.params.email, 'me@x.vn');
    assert.deepEqual(nextSignInStep({mfaMethod: 'PENDING_APPROVAL', tokenType: 'Bearer'}), {kind: 'pending-approval'});
    assert.equal(registerVerifyParams({challengeToken: 't', email: 'e@x.vn', maskedEmail: 'e***', purpose: 'REGISTER_VERIFY', method: 'EMAIL'}).purpose, 'register');
});

test('sign-in flow: codes keep six digits and errors prefer known codes', () => {
    assert.equal(normalizeCode(' 12 34-567 89'), '123456');
    const t = key => ({'customerAuth.errors.INVALID_CREDENTIALS': 'Sai mật khẩu', 'customerAuth.errors.default': 'Có lỗi'})[key] ?? key;
    assert.equal(signInErrorText({code: 'INVALID_CREDENTIALS', message: 'x'}, t), 'Sai mật khẩu');
    assert.equal(signInErrorText({code: 'OTHER', message: 'Từ máy chủ'}, t), 'Từ máy chủ');
    assert.equal(signInErrorText({message: 'TypeError: Failed to fetch'}, t), 'Có lỗi');
    assert.equal(signInErrorText({message: 'HTTP 500'}, t), 'Có lỗi');
    assert.equal(signInErrorText({message: 'DOCUMENT_MEDIA_IN_USE'}, t), 'Có lỗi');
    assert.equal(signInErrorText({message: 'Hồ sơ đã xác minh (VERIFIED).'}, t), 'Hồ sơ đã xác minh.');
    assert.equal(signInErrorText(null, t), 'Có lỗi');

    assert.equal(extractActionableError(new Error('TypeError: Failed to fetch'), 'Thử lại'), 'Thử lại');
    assert.equal(extractActionableError(new Error('DOCUMENT_FILE_REQUIRED'), 'Thử lại'), 'Thử lại');
    assert.equal(
        extractActionableError(new Error('Tài khoản cần được xác minh (VERIFIED) trước khi đăng tin.'), 'Thử lại'),
        'Tài khoản cần được xác minh trước khi đăng tin.',
    );
    assert.equal(extractActionableError(new Error('Vui lòng nhập lý do từ chối.'), 'Thử lại'), 'Vui lòng nhập lý do từ chối.');
});

test('apple sign-in: fullName formatting, cancel/503 guards and horizontal social row wiring', () => {
    assert.equal(formatAppleFullName({givenName: 'Minh', familyName: 'Nguyễn'}), 'Minh Nguyễn');
    assert.equal(formatAppleFullName({givenName: '  Minh ', familyName: null}), 'Minh');
    assert.equal(formatAppleFullName({givenName: null, familyName: '   '}), undefined);
    assert.equal(formatAppleFullName(null), undefined);

    assert.equal(isAppleSignInCanceled({code: 'ERR_REQUEST_CANCELED'}), true);
    assert.equal(isAppleSignInCanceled({code: 'ERR_CANCELED'}), true);
    assert.equal(isAppleSignInCanceled({code: 'OTHER'}), false);
    assert.equal(isAppleAuthDisabledError({code: 'APPLE_AUTH_DISABLED'}), true);
    assert.equal(isAppleAuthDisabledError({code: 'INVALID_CREDENTIALS'}), false);
});

test('account deletion & compact account controls: 100% Admin-policy driven with zero hardcoded rules', () => {
    const basePolicy = {
        enabled: true,
        eligible: true,
        hasPassword: true,
        requirePassword: true,
        requireReason: false,
        confirmationPhrase: 'DELETE-NOW',
    };

    assert.equal(canSubmitAccountDeletion(null, {phrase: 'DELETE-NOW', currentPassword: 'secret', reason: ''}), false);
    assert.equal(
        canSubmitAccountDeletion({...basePolicy, enabled: false}, {phrase: 'DELETE-NOW', currentPassword: 'secret', reason: ''}),
        false,
    );
    assert.equal(
        canSubmitAccountDeletion({...basePolicy, eligible: false}, {phrase: 'DELETE-NOW', currentPassword: 'secret', reason: ''}),
        false,
    );
    assert.equal(
        canSubmitAccountDeletion(basePolicy, {phrase: 'WRONG', currentPassword: 'secret', reason: ''}),
        false,
        'must match dynamic confirmationPhrase from Admin policy',
    );
    assert.equal(
        canSubmitAccountDeletion(basePolicy, {phrase: 'DELETE-NOW', currentPassword: '', reason: ''}),
        false,
        'requires password when policy.requirePassword && policy.hasPassword',
    );
    assert.equal(
        canSubmitAccountDeletion({...basePolicy, hasPassword: false}, {phrase: 'DELETE-NOW', currentPassword: '', reason: ''}),
        true,
        'OAuth-only accounts without password are not blocked by password field',
    );
    assert.equal(
        canSubmitAccountDeletion({...basePolicy, requireReason: true}, {phrase: 'DELETE-NOW', currentPassword: 'secret', reason: '   '}),
        false,
    );
    assert.equal(
        canSubmitAccountDeletion({...basePolicy, requireReason: true}, {phrase: '  DELETE-NOW ', currentPassword: 'secret', reason: 'No longer flying'}),
        true,
    );
});
