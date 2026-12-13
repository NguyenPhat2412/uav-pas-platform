import {describe, expect, it} from 'vitest';
import {
    formatModuleBadgeLabel,
    pickLocalizedModuleCopy,
    popupDurationMs,
    resolveNotificationPortalHref,
    toUpdateModulePolicyPayload,
    toUpdateUserPreferencePayload,
} from '@/forms/notification-policy-form';
import type {NotificationModulePolicy, UserNotificationModulePreference} from '@/types/notification.types';

describe('forms/notification-policy-form', () => {
    it('picks localized module copy across vi, en, and ja', () => {
        const item = {
            displayNameVi: 'Cảnh báo SAR',
            displayNameEn: 'SAR Alerts',
            displayNameJa: 'SARアラート',
            descriptionVi: 'Mô tả VI',
            descriptionEn: 'Desc EN',
            descriptionJa: '説明 JA',
        };
        expect(pickLocalizedModuleCopy(item, 'en')).toEqual({name: 'SAR Alerts', description: 'Desc EN'});
        expect(pickLocalizedModuleCopy(item, 'ja')).toEqual({name: 'SARアラート', description: '説明 JA'});
        expect(pickLocalizedModuleCopy(item, 'vi')).toEqual({name: 'Cảnh báo SAR', description: 'Mô tả VI'});
    });

    it('enforces mandatory policy invariants (inApp + screenPopup forced true) and clamps cooldown 0..86400', () => {
        const basePolicy: NotificationModulePolicy = {
            moduleCode: 'SAR',
            displayNameVi: '',
            displayNameEn: '',
            displayNameJa: '',
            descriptionVi: '',
            descriptionEn: '',
            descriptionJa: '',
            enabled: true,
            severity: 'CRITICAL',
            mandatory: true,
            inAppEnabled: true,
            screenPopupEnabled: true,
            desktopOsEnabled: false,
            mobilePushEnabled: true,
            emailEnabled: false,
            cooldownSeconds: 30,
        };

        expect(
            toUpdateModulePolicyPayload(basePolicy, {
                inAppEnabled: false,
                screenPopupEnabled: false,
                cooldownSeconds: 999999,
            }),
        ).toMatchObject({
            mandatory: true,
            inAppEnabled: true,
            screenPopupEnabled: true,
            cooldownSeconds: 86400,
        });

        expect(
            toUpdateModulePolicyPayload({...basePolicy, mandatory: false}, {
                inAppEnabled: false,
                screenPopupEnabled: false,
                cooldownSeconds: -10,
            }),
        ).toMatchObject({
            inAppEnabled: false,
            screenPopupEnabled: false,
            cooldownSeconds: 0,
        });
    });

    it('prevents muting mandatory user preferences while allowing optional preferences to mute', () => {
        const mandatoryPref = {
            moduleCode: 'SAR',
            mandatory: true,
            muted: false,
            screenPopupEnabled: true,
            desktopOsEnabled: false,
            mobilePushEnabled: true,
            emailEnabled: false,
        } as UserNotificationModulePreference;

        expect(
            toUpdateUserPreferencePayload(mandatoryPref, {muted: true, screenPopupEnabled: false, emailEnabled: true}),
        ).toEqual({
            muted: false,
            screenPopupEnabled: true,
            desktopOsEnabled: false,
            mobilePushEnabled: true,
            emailEnabled: true,
        });

        expect(
            toUpdateUserPreferencePayload({...mandatoryPref, mandatory: false}, {muted: true, screenPopupEnabled: false}),
        ).toMatchObject({
            muted: true,
            screenPopupEnabled: false,
        });
    });

    it('computes popup durations, badge fallback, and routes notifications accurately per portal area', () => {
        expect(popupDurationMs('CRITICAL')).toBe(0);
        expect(popupDurationMs('ACTION')).toBe(6500);
        expect(popupDurationMs('INFO')).toBe(4500);
        expect(formatModuleBadgeLabel('AIRSPACE')).toBe('AIRSPACE');
        expect(formatModuleBadgeLabel(null)).toBe('SYSTEM');

        // Customer portal
        expect(resolveNotificationPortalHref('customer', {referenceType: 'MISSION', referenceId: 5})).toBe('/customer/missions/5');
        expect(resolveNotificationPortalHref('customer', {referenceType: 'INVOICE'})).toBe('/customer/billing');
        expect(resolveNotificationPortalHref('customer', {referenceType: 'ESCROW'})).toBe('/customer/provider/wallet');
        expect(resolveNotificationPortalHref('customer', {referenceType: 'LISTING'})).toBe('/customer/provider/listings');
        expect(resolveNotificationPortalHref('customer', {referenceType: 'PROVIDER'})).toBe('/customer/provider/onboarding');
        expect(resolveNotificationPortalHref('customer', {referenceType: 'PERMIT', referenceId: 7})).toBe('/customer/missions/7');
        expect(resolveNotificationPortalHref('customer', {referenceType: 'PERMIT'})).toBe('/customer/missions');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'SYSTEM'})).toBe('/customer/notifications');

        // Operations portal
        expect(resolveNotificationPortalHref('operations', {referenceType: 'SAR'})).toBe('/operations/sar-cockpit');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'MISSION', referenceId: 9})).toBe('/operations/missions/9');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'AIRSPACE', referenceId: 4})).toBe('/operations/sar-cockpit');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'REPAIR'})).toBe('/operations/maintenance');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'SYSTEM'})).toBe('/operations/notifications');

        // Admin portal
        expect(resolveNotificationPortalHref('admin', {referenceType: 'SUPPORT'})).toBe('/admin/support');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'PAYMENT'})).toBe('/admin/billing');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'PAYOUT'})).toBe('/admin/billing/payouts');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'LISTING'})).toBe('/admin/marketplace/listings');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'PROVIDER'})).toBe('/admin/marketplace/providers');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'AIRSPACE'})).toBe('/admin/airspace');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'STORAGE'})).toBe('/admin/infrastructure/storage');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'USER', referenceId: 12})).toBe('/admin/users/12');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'SYSTEM'})).toBe('/admin/notifications');
    });
});
