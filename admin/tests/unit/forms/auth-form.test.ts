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
    it('trims identifiers and OTP codes while keeping passwords verbatim', () => {
        expect(toLoginPayload('  admin@uav.vn  ', '  P@ss  ')).toEqual({
            usernameOrEmail: 'admin@uav.vn',
            password: '  P@ss  ',
        });

        expect(
            toRegisterPayload({
                username: ' pilot_1 ',
                email: ' p@uav.vn ',
                phoneNumber: ' 0901234567 ',
                password: 'Secret#1',
                confirmPassword: 'Secret#1',
            }),
        ).toEqual({
            username: 'pilot_1',
            email: 'p@uav.vn',
            phoneNumber: '0901234567',
            password: 'Secret#1',
            confirmPassword: 'Secret#1',
            role: 'ROLE_PILOT',
        });

        expect(toVerifyOtpPayload('tok-1', ' a@uav.vn ', ' 123456 ', 'EMAIL')).toEqual({
            challengeToken: 'tok-1',
            email: 'a@uav.vn',
            code: '123456',
            method: 'EMAIL',
        });
        expect(toForgotPasswordPayload(' a@uav.vn ')).toEqual({email: 'a@uav.vn'});
        expect(
            toResetPasswordPayload({
                challengeToken: 'tok-2',
                email: ' a@uav.vn ',
                code: ' 654321 ',
                newPassword: 'New#1',
                confirmPassword: 'New#1',
            }),
        ).toEqual({
            challengeToken: 'tok-2',
            email: 'a@uav.vn',
            code: '654321',
            newPassword: 'New#1',
            confirmPassword: 'New#1',
        });
        expect(toEnableTwoFactorPayload('TOTP', undefined, ' 112233 ')).toEqual({
            method: 'TOTP',
            challengeToken: undefined,
            code: '112233',
        });
        expect(canSubmitDisableTwoFactor('')).toBe(false);
        expect(canSubmitDisableTwoFactor('pw')).toBe(true);
    });

    it('orders auth field errors by form field order and resolves fallback error messages', () => {
        expect(authFieldErrors({fields: {}})).toBeNull();
        expect(authFieldErrors(null)).toBeNull();

        const res = authFieldErrors(
            {fields: {extra: 'Unknown', password: 'Weak', email: 'Invalid'}},
            ['email', 'password'],
        );
        expect(res).toEqual({
            fields: {extra: 'Unknown', password: 'Weak', email: 'Invalid'},
            orderedNames: ['email', 'password', 'extra'],
            message: 'Invalid\nWeak\nUnknown',
        });

        expect(authErrorMessage({message: 'Account locked'}, 'Fallback')).toBe('Account locked');
        expect(authErrorMessage({message: '   '}, 'Fallback')).toBe('Fallback');
        expect(authErrorMessage(null, 'Fallback')).toBe('Fallback');
    });
});
