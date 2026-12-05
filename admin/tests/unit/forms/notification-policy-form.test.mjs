import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as mod from '@/forms/notification-policy-form';

test('notification-policy-form enforces mandatory safety invariants, clamps cooldowns, and maps portal deep-links', () => {
    assert.equal(mod.popupDurationMs('CRITICAL'), 0);
    assert.equal(mod.popupDurationMs('ACTION'), 6500);
    assert.equal(mod.popupDurationMs('INFO'), 4500);

    const updatedMandatory = mod.toUpdateModulePolicyPayload(
        {
            id: 1,
            moduleCode: 'SAR',
            displayNameVi: 'SAR',
            displayNameEn: 'SAR',
            displayNameJa: 'SAR',
            descriptionVi: '',
            descriptionEn: '',
            descriptionJa: '',
            severity: 'CRITICAL',
            enabled: true,
            mandatory: true,
            inAppEnabled: true,
            screenPopupEnabled: true,
            desktopOsEnabled: true,
            mobilePushEnabled: true,
            emailEnabled: true,
            cooldownSeconds: 0,
            sortOrder: 10,
            updatedAt: null,
        },
        {inAppEnabled: false, screenPopupEnabled: false, cooldownSeconds: 999999},
    );
    assert.equal(updatedMandatory.inAppEnabled, true);
    assert.equal(updatedMandatory.screenPopupEnabled, true);
    assert.equal(updatedMandatory.cooldownSeconds, 86400);

    assert.equal(
        mod.resolveNotificationPortalHref('customer', {
            moduleCode: 'MISSION',
            referenceType: 'MISSION',
            referenceId: 55,
        }),
        '/customer/missions/55',
    );
    assert.equal(
        mod.resolveNotificationPortalHref('operations', {
            moduleCode: 'SAR',
            referenceType: 'SAR',
            referenceId: 8,
        }),
        '/operations/sar-cockpit',
    );
    assert.equal(
        mod.resolveNotificationPortalHref('admin', {
            moduleCode: 'STORAGE',
            referenceType: 'STORAGE',
            referenceId: null,
        }),
        '/admin/infrastructure/storage',
    );
});
