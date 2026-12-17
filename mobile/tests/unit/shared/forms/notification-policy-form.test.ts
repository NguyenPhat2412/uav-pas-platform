import {describe, expect, test} from 'vitest';
import {
    formatModuleBadgeLabel,
    pickLocalizedModuleCopy,
    popupDurationMs,
    resolveNotificationPortalHref,
    toUpdateModulePolicyPayload,
    toUpdateUserPreferencePayload,
} from '@/shared/forms/notification-policy-form';
import type {NotificationModulePolicy, UserNotificationModulePreference} from '@/shared/types/notification.types';

const basePolicy: NotificationModulePolicy = {
    moduleCode: 'SAFETY_ALERT' as never,
    displayNameVi: 'An toàn bay',
    displayNameEn: 'Flight Safety',
    displayNameJa: '飛行安全',
    descriptionVi: 'Cảnh báo',
    descriptionEn: 'Alerts',
    descriptionJa: '警告',
    enabled: true,
    severity: 'CRITICAL',
    mandatory: false,
    inAppEnabled: true,
    screenPopupEnabled: false,
    desktopOsEnabled: true,
    mobilePushEnabled: true,
    emailEnabled: false,
    cooldownSeconds: 60,
} as unknown as NotificationModulePolicy;

const basePref: UserNotificationModulePreference = {
    moduleCode: 'SAFETY_ALERT' as never,
    mandatory: false,
    muted: false,
    screenPopupEnabled: true,
    desktopOsEnabled: true,
    mobilePushEnabled: true,
    emailEnabled: false,
} as unknown as UserNotificationModulePreference;

describe('shared/forms/notification-policy-form', () => {
    test('picks localized module copy for vi/en/ja and formats badge label', () => {
        expect(pickLocalizedModuleCopy(basePolicy, 'vi')).toEqual({name: 'An toàn bay', description: 'Cảnh báo'});
        expect(pickLocalizedModuleCopy(basePolicy, 'en')).toEqual({name: 'Flight Safety', description: 'Alerts'});
        expect(pickLocalizedModuleCopy(basePolicy, 'ja')).toEqual({name: '飛行安全', description: '警告'});
        expect(formatModuleBadgeLabel('BILLING' as never)).toBe('BILLING');
        expect(formatModuleBadgeLabel(null)).toBe('SYSTEM');
    });

    test('enforces mandatory inApp/popup flags and clamps cooldownSeconds into [0, 86400]', () => {
        const mandatoryPayload = toUpdateModulePolicyPayload(basePolicy, {
            mandatory: true,
            inAppEnabled: false,
            screenPopupEnabled: false,
            cooldownSeconds: 999999,
        });
        expect(mandatoryPayload.inAppEnabled).toBe(true);
        expect(mandatoryPayload.screenPopupEnabled).toBe(true);
        expect(mandatoryPayload.cooldownSeconds).toBe(86400);

        const negativeCooldown = toUpdateModulePolicyPayload(basePolicy, {cooldownSeconds: -10});
        expect(negativeCooldown.cooldownSeconds).toBe(0);

        const nanCooldown = toUpdateModulePolicyPayload(basePolicy, {cooldownSeconds: Number.NaN});
        expect(nanCooldown.cooldownSeconds).toBe(0);
    });

    test('prevents muting or disabling screenPopup on mandatory user preferences', () => {
        const mandatoryPref = toUpdateUserPreferencePayload({...basePref, mandatory: true}, {
            muted: true,
            screenPopupEnabled: false,
            emailEnabled: true,
        });
        expect(mandatoryPref).toEqual({
            muted: false,
            screenPopupEnabled: true,
            desktopOsEnabled: true,
            mobilePushEnabled: true,
            emailEnabled: true,
        });

        const optionalPref = toUpdateUserPreferencePayload(basePref, {muted: true, screenPopupEnabled: false});
        expect(optionalPref.muted).toBe(true);
        expect(optionalPref.screenPopupEnabled).toBe(false);
    });

    test('computes popupDurationMs by severity and resolves portal deep links for customer, operations, and admin', () => {
        expect(popupDurationMs('CRITICAL')).toBe(0);
        expect(popupDurationMs('ACTION')).toBe(6500);
        expect(popupDurationMs('INFO')).toBe(4500);

        expect(resolveNotificationPortalHref('customer', {moduleCode: 'MISSION' as never, referenceType: 'MISSION', referenceId: 42})).toBe('/customer/missions/42');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'BILLING' as never, referenceType: 'INVOICE', referenceId: 1})).toBe('/customer/billing');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'MARKETPLACE' as never, referenceType: 'ESCROW'})).toBe('/customer/provider/wallet');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'MARKETPLACE' as never, referenceType: 'LISTING'})).toBe('/customer/provider/listings');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'AIRSPACE' as never, referenceType: 'PERMIT', referenceId: 9})).toBe('/customer/missions/9');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'AIRSPACE' as never, referenceType: 'PERMIT'})).toBe('/customer/missions');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'SYSTEM' as never})).toBe('/customer/notifications');

        expect(resolveNotificationPortalHref('operations', {moduleCode: 'SAR' as never, referenceType: 'SAR'})).toBe('/operations/overview');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'AIRSPACE' as never, referenceType: 'AIRSPACE'})).toBe('/operations/overview');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'MISSION' as never, referenceType: 'MISSION', referenceId: 7})).toBe('/operations/missions/7');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'MAINTENANCE' as never, referenceType: 'REPAIR'})).toBe('/operations/maintenance');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'SYSTEM' as never})).toBe('/operations/notifications');

        expect(resolveNotificationPortalHref('admin', {moduleCode: 'SUPPORT' as never, referenceType: 'SUPPORT'})).toBe('/admin/support');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'BILLING' as never, referenceType: 'PAYMENT'})).toBe('/admin/billing');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'MARKETPLACE' as never, referenceType: 'PAYOUT'})).toBe('/admin/billing/payouts');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'MARKETPLACE' as never, referenceType: 'LISTING'})).toBe('/admin/marketplace/listings');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'MARKETPLACE' as never, referenceType: 'PROVIDER'})).toBe('/admin/marketplace/providers');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'AIRSPACE' as never, referenceType: 'AIRSPACE'})).toBe('/admin/airspace');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'SYSTEM' as never, referenceType: 'STORAGE'})).toBe('/admin/infrastructure/storage');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'SYSTEM' as never, referenceType: 'USER', referenceId: 5})).toBe('/admin/users/5');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'SYSTEM' as never})).toBe('/admin/notifications');
    });
});
