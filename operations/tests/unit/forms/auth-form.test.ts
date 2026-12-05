import {describe, expect, it} from 'vitest';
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
} from '@/forms/auth-form';

describe('forms/auth-form', () => {
    it('trims identifier/contact/OTP inputs while preserving password whitespace verbatim', () => {
        expect(toLoginPayload('  pilot@uav.vn  ', '  secret  ')).toEqual({
            usernameOrEmail: 'pilot@uav.vn',
            password: '  secret  ',
        });
        expect(toRegisterPayload({
            username: '  op01 ',
            email: ' op01@uav.vn ',
            phoneNumber: ' 0901234567 ',
            password: 'Pass 123',
            confirmPassword: 'Pass 123',
        })).toEqual({
            username: 'op01',
            email: 'op01@uav.vn',
            phoneNumber: '0901234567',
            password: 'Pass 123',
            confirmPassword: 'Pass 123',
            role: 'ROLE_PILOT',
        });
        expect(toVerifyOtpPayload('ch-1', ' a@b.vn ', ' 123456 ', 'EMAIL_OTP')).toEqual({
            challengeToken: 'ch-1',
            email: 'a@b.vn',
            code: '123456',
            method: 'EMAIL_OTP',
        });
        expect(toForgotPasswordPayload('  a@b.vn  ')).toEqual({email: 'a@b.vn'});
        expect(toResetPasswordPayload({
            challengeToken: 'ch-2',
            email: ' a@b.vn ',
            code: ' 654321 ',
            newPassword: 'New 1',
            confirmPassword: 'New 1',
        })).toEqual({
            challengeToken: 'ch-2',
            email: 'a@b.vn',
            code: '654321',
            newPassword: 'New 1',
            confirmPassword: 'New 1',
        });
        expect(toEnableTwoFactorPayload('TOTP', undefined, ' 001122 ')).toEqual({
            method: 'TOTP',
            challengeToken: undefined,
            code: '001122',
        });
        expect(canSubmitDisableTwoFactor('')).toBe(false);
        expect(canSubmitDisableTwoFactor('x')).toBe(true);
    });

    it('orders backend field errors by formFieldOrder and falls back cleanly when fields or message are absent', () => {
        expect(authFieldErrors(null)).toBeNull();
        expect(authFieldErrors({fields: {}})).toBeNull();
        expect(authFieldErrors(
            {fields: {password: 'Weak', email: 'Bad email', extra: 'Other'}},
            ['email', 'password'],
        )).toEqual({
            fields: {password: 'Weak', email: 'Bad email', extra: 'Other'},
            orderedNames: ['email', 'password', 'extra'],
            message: 'Bad email\nWeak\nOther',
        });

        expect(authErrorMessage({message: 'Invalid credentials'}, 'Fallback')).toBe('Invalid credentials');
        expect(authErrorMessage({message: '   '}, 'Fallback')).toBe('Fallback');
        expect(authErrorMessage(null, 'Fallback')).toBe('Fallback');
    });
});
