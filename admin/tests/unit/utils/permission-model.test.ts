import {describe, expect, it} from 'vitest';
import {permissionState, saveChanges} from '@/utils/permission-model';

describe('utils/permission-model', () => {
    it('evaluates RBAC precedence: inactive account denies all -> explicit override -> role template -> unknown', () => {
        // Inactive user is ALWAYS denied, even with ALLOW override and template inclusion
        expect(permissionState('USER_MANAGE', ['USER_MANAGE'], true, false)).toEqual({
            allowed: false,
            source: 'Tài khoản không hoạt động',
        });

        // Explicit DENY override blocks template-granted permission
        expect(permissionState('USER_LOCK', ['USER_LOCK'], false, true)).toEqual({
            allowed: false,
            source: 'Override DENY',
        });

        // Explicit ALLOW override grants permission missing from template
        expect(permissionState('PAYOUT_MANAGE', [], true, true)).toEqual({
            allowed: true,
            source: 'Override ALLOW',
        });

        // Missing template yields null (indeterminate)
        expect(permissionState('USER_VIEW', undefined, undefined, true)).toEqual({
            allowed: null,
            source: 'Chưa có dữ liệu template',
        });

        // Normal template evaluation with optional translator
        const t = (key: string) => `i18n:${key}`;
        expect(permissionState('USER_VIEW', ['USER_VIEW'], null, true, t)).toEqual({
            allowed: true,
            source: 'i18n:admin.access.source.template',
        });
        expect(permissionState('USER_LOCK', ['USER_VIEW'], undefined, true)).toEqual({
            allowed: false,
            source: 'Template',
        });
    });

    it('saveChanges commits sequentially and records exact succeeded and failed permission codes', async () => {
        const result = await saveChanges(
            [
                {code: 'USER_VIEW', next: true},
                {code: 'USER_LOCK', next: false},
                {code: 'PAYOUT_MANAGE', next: true},
            ],
            async change => {
                if (change.code === 'USER_LOCK') throw new Error('Cannot demote self');
                if (change.code === 'PAYOUT_MANAGE') throw 'unknown';
            },
        );

        expect(result).toEqual({
            succeeded: ['USER_VIEW'],
            failed: [
                {code: 'USER_LOCK', message: 'Cannot demote self'},
                {code: 'PAYOUT_MANAGE', message: 'Không thể lưu'},
            ],
        });
    });
});
