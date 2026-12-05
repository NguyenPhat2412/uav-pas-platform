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

describe('auth-form', () => {
    it('trims identifier/email/code fields while preserving passwords untouched', () => {
        expect(toLoginPayload('  pilot@uav.vn  ', '  secret ')).toEqual({
            usernameOrEmail: 'pilot@uav.vn',
            password: '  secret ',
        });
        expect(toRegisterPayload({
            username: ' pilot1 ',
            email: ' p@uav.vn ',
            phoneNumber: ' 0901234567 ',
            password: 'Pass 123',
            confirmPassword: 'Pass 123',
        })).toEqual({
            username: 'pilot1',
            email: 'p@uav.vn',
            phoneNumber: '0901234567',
            password: 'Pass 123',
            confirmPassword: 'Pass 123',
            role: 'ROLE_PILOT',
        });
        expect(toVerifyOtpPayload('tok', ' a@b.vn ', ' 123456 ', 'EMAIL')).toEqual({
            challengeToken: 'tok',
            email: 'a@b.vn',
            code: '123456',
            method: 'EMAIL',
        });
        expect(toForgotPasswordPayload(' a@b.vn ')).toEqual({email: 'a@b.vn'});
        expect(toResetPasswordPayload({
            challengeToken: 't',
            email: ' a@b.vn ',
            code: ' 654321 ',
            newPassword: 'New!1',
            confirmPassword: 'New!1',
        })).toEqual({
            challengeToken: 't',
            email: 'a@b.vn',
            code: '654321',
            newPassword: 'New!1',
            confirmPassword: 'New!1',
        });
        expect(toEnableTwoFactorPayload('TOTP', undefined, ' 111222 ')).toEqual({
            method: 'TOTP',
            challengeToken: undefined,
            code: '111222',
        });
        expect(canSubmitDisableTwoFactor('')).toBe(false);
        expect(canSubmitDisableTwoFactor('p')).toBe(true);
    });

    it('orders field errors according to formFieldOrder and falls back on blank error messages', () => {
        expect(authFieldErrors(null)).toBeNull();
        expect(authFieldErrors({fields: {}})).toBeNull();
        expect(authFieldErrors({
            fields: {password: 'Weak', email: 'Invalid', extra: 'Other'},
        }, ['email', 'password'])).toEqual({
            fields: {password: 'Weak', email: 'Invalid', extra: 'Other'},
            orderedNames: ['email', 'password', 'extra'],
            message: 'Invalid\nWeak\nOther',
        });
        expect(authErrorMessage({message: 'Bad credentials'}, 'Fallback')).toBe('Bad credentials');
        expect(authErrorMessage({message: '   '}, 'Fallback')).toBe('Fallback');
        expect(authErrorMessage(null, 'Fallback')).toBe('Fallback');
    });
});
