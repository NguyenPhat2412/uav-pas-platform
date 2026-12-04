import {describe, expect, it} from 'vitest';
import {
    adminUserFieldErrors,
    canSubmitAdminCreateUser,
    canSubmitAdminPasswordReset,
    emptyAdminCreateUserDraft,
    toAdminCreateUserPayload,
    toAdminPasswordResetPayload,
} from '@/forms/user-form';

describe('forms/user-form', () => {
    it('validates and normalizes admin user creation and password reset payloads', () => {
        const empty = emptyAdminCreateUserDraft();
        expect(empty.role).toBe('ROLE_PILOT');
        expect(canSubmitAdminCreateUser(empty)).toBe(false);

        const valid = {
            ...empty,
            username: '  op_01  ',
            fullName: '  Nguyễn An  ',
            email: '  op@uav.vn  ',
            phoneNumber: '  0901234567  ',
            password: 'Password#1',
            confirmPassword: 'Password#1',
            role: 'ROLE_OPERATOR' as const,
        };
        expect(canSubmitAdminCreateUser(valid)).toBe(true);
        expect(toAdminCreateUserPayload(valid)).toEqual({
            username: 'op_01',
            fullName: 'Nguyễn An',
            email: 'op@uav.vn',
            phoneNumber: '0901234567',
            password: 'Password#1',
            confirmPassword: 'Password#1',
            role: 'ROLE_OPERATOR',
        });
        expect(toAdminCreateUserPayload({...valid, fullName: '   '}).fullName).toBeUndefined();

        expect(adminUserFieldErrors({fields: {email: 'Đã tồn tại'}})).toEqual({email: 'Đã tồn tại'});
        expect(adminUserFieldErrors(null)).toBeNull();
        expect(canSubmitAdminPasswordReset('')).toBe(false);
        expect(canSubmitAdminPasswordReset('NewPass#1')).toBe(true);
        expect(toAdminPasswordResetPayload(12, 'NewPass#1')).toEqual({id: 12, password: 'NewPass#1'});
    });
});
