import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as form from '@/forms/mail-otp-form';

test('mail-otp-form strips 16-digit Google App Password spaces and builds clean payloads', () => {
    assert.equal(form.stripAppPasswordSpaces('abcd efgh ijkl mnop'), 'abcdefghijklmnop');

    const draft = form.mailOtpDraftFromSettings({
        mailEnabled: true,
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpUsername: 'ops@uav.vn',
        fromAddress: 'ops@uav.vn',
        senderDisplayName: 'UAV PAS',
        smtpAuth: true,
        smtpStarttls: true,
        passwordConfigured: true,
        passwordSource: 'DATABASE',
        passwordHint: '••••mnop',
        hasDatabaseOverride: true,
        otpTtlMinutes: 10,
        resendCooldownSeconds: 60,
        maxOtpAttempts: 5,
        otpPerAccount: 5,
        otpPerIp: 15,
        maxEmailsPerMinute: 60,
        updatedAt: null,
        updatedBy: null,
        connection: {status: 'UP', checkedAt: null, errorClass: null},
    });

    const keepPasswordPayload = form.toMailOtpSettingsPayload(draft);
    assert.equal('smtpPassword' in keepPasswordPayload, false, 'empty password field preserves existing secret');

    const rotatedPayload = form.toMailOtpSettingsPayload({...draft, smtpPassword: ' xxxx yyyy zzzz wwww '});
    assert.equal(rotatedPayload.smtpPassword, 'xxxxyyyyzzzzwwww');

    const resetPayload = form.toMailOtpSettingsPayload(draft, {resetToEnvDefaults: true});
    assert.equal(resetPayload.resetToEnvDefaults, true);

    assert.equal(form.canSubmitOtpSupportEmail('pilot@uav.vn'), true);
    assert.equal(form.canSubmitOtpSupportEmail('invalid-email'), false);
});
