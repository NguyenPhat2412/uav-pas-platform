import {describe, expect, test} from 'vitest';
import {
    authErrorMessage,
    authFieldErrors,
    canSubmitDisableTwoFactor,
    toEnableTwoFactorPayload,
    toForgotPasswordPayload,
    toLoginPayload,
    toRegisterPayload,
    toResetPasswordPayload,
    toVerifyOtpPayload,
} from '@/shared/forms/auth-form';

describe('shared/forms/auth-form', () => {
    test('trims identifiers and codes while preserving passwords verbatim', () => {
        expect(toLoginPayload('  pilot@uav.vn  ', '  pw  ')).toEqual({
            usernameOrEmail: 'pilot@uav.vn',
            password: '  pw  ',
        });

        expect(
            toRegisterPayload({
                username: '  pilot01 ',
                email: ' p@uav.vn ',
                phoneNumber: ' 0901234567 ',
                password: 'Pass 123',
                confirmPassword: 'Pass 123',
            }),
        ).toEqual({
            username: 'pilot01',
            email: 'p@uav.vn',
            phoneNumber: '0901234567',
            password: 'Pass 123',
            confirmPassword: 'Pass 123',
            role: 'ROLE_PILOT',
        });

        expect(toVerifyOtpPayload('ch-1', ' u@x.vn ', ' 123456 ', 'EMAIL')).toEqual({
            challengeToken: 'ch-1',
            email: 'u@x.vn',
            code: '123456',
            method: 'EMAIL',
        });

        expect(toForgotPasswordPayload('  a@b.vn  ')).toEqual({email: 'a@b.vn'});

        expect(
            toResetPasswordPayload({
                challengeToken: 'ch-2',
                email: ' a@b.vn ',
                code: ' 654321 ',
                newPassword: 'New!1',
                confirmPassword: 'New!1',
            }),
        ).toEqual({
            challengeToken: 'ch-2',
            email: 'a@b.vn',
            code: '654321',
            newPassword: 'New!1',
            confirmPassword: 'New!1',
        });

        expect(toEnableTwoFactorPayload('TOTP', 'ch-3', ' 999888 ')).toEqual({
            method: 'TOTP',
            challengeToken: 'ch-3',
            code: '999888',
        });

        expect(canSubmitDisableTwoFactor('')).toBe(false);
        expect(canSubmitDisableTwoFactor('secret')).toBe(true);
    });

    test('authFieldErrors orders fields by formFieldOrder and authErrorMessage falls back on blank messages', () => {
        expect(authFieldErrors(null)).toBeNull();
        expect(authFieldErrors({fields: {}})).toBeNull();

        const ordered = authFieldErrors(
            {fields: {password: 'Too short', extra: 'Other', username: 'Taken'}},
            ['username', 'password'],
        );
        expect(ordered).toEqual({
            fields: {password: 'Too short', extra: 'Other', username: 'Taken'},
            orderedNames: ['username', 'password', 'extra'],
            message: 'Taken\nToo short\nOther',
        });

        expect(authErrorMessage({message: 'Invalid code'}, 'Fallback')).toBe('Invalid code');
        expect(authErrorMessage({message: '   '}, 'Fallback')).toBe('Fallback');
        expect(authErrorMessage(null, 'Fallback')).toBe('Fallback');
    });
});
