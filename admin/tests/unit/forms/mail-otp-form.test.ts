import {describe, expect, it} from 'vitest';
import {
    canSubmitOtpSupportEmail,
    mailOtpDraftFromSettings,
    mailOtpFieldErrors,
    stripAppPasswordSpaces,
    toMailOtpSettingsPayload,
} from '@/forms/mail-otp-form';

describe('forms/mail-otp-form', () => {
    it('strips spaces in Google App Passwords and hydrates draft with empty smtpPassword', () => {
        expect(stripAppPasswordSpaces(' abcd efgh ijkl mnop ')).toBe('abcdefghijklmnop');

        const draft = mailOtpDraftFromSettings({
            mailEnabled: true,
            smtpHost: 'smtp.gmail.com',
            smtpPort: null,
            smtpUsername: 'noreply@uav.vn',
            fromAddress: 'noreply@uav.vn',
            senderDisplayName: null,
            smtpAuth: true,
            smtpStarttls: true,
            otpTtlMinutes: 5,
            resendCooldownSeconds: 45,
            maxOtpAttempts: 3,
            otpPerAccount: 4,
            otpPerIp: 10,
            maxEmailsPerMinute: 30,
        } as never);

        expect(draft.smtpPort).toBe('587');
        expect(draft.smtpPassword).toBe('');
        expect(draft.senderDisplayName).toBe('');
    });

    it('normalizes SMTP payload, omits empty password, falls back invalid integer strings, and supports resetToEnvDefaults', () => {
        const draft = mailOtpDraftFromSettings({mailEnabled: true} as never);
        draft.smtpHost = ' smtp.mail.vn ';
        draft.smtpPort = '465.9';
        draft.smtpPassword = 'aaaa bbbb cccc dddd';
        draft.otpTtlMinutes = 'invalid';
        draft.resendCooldownSeconds = '';
        draft.maxOtpAttempts = '7.8';

        expect(toMailOtpSettingsPayload(draft)).toMatchObject({
            smtpHost: 'smtp.mail.vn',
            smtpPort: 465,
            smtpPassword: 'aaaabbbbccccdddd',
            otpTtlMinutes: 10,
            resendCooldownSeconds: 60,
            maxOtpAttempts: 7,
        });

        const resetPayload = toMailOtpSettingsPayload(
            {...draft, smtpPort: '  ', smtpPassword: '   ', senderDisplayName: '  '},
            {resetToEnvDefaults: true},
        );
        expect(resetPayload.smtpPort).toBeNull();
        expect('smtpPassword' in resetPayload).toBe(false);
        expect(resetPayload.resetToEnvDefaults).toBe(true);
        expect(resetPayload.senderDisplayName).toBeNull();
    });

    it('validates support email format and extracts field errors', () => {
        expect(canSubmitOtpSupportEmail(' a@b.c ')).toBe(true);
        expect(canSubmitOtpSupportEmail('a@b')).toBe(false);
        expect(canSubmitOtpSupportEmail('no-at-symbol')).toBe(false);
        expect(canSubmitOtpSupportEmail('a b@uav.vn')).toBe(false);
        expect(mailOtpFieldErrors({fields: {smtpPort: 'Invalid port'}})).toEqual({smtpPort: 'Invalid port'});
        expect(mailOtpFieldErrors({})).toBeNull();
    });
});
