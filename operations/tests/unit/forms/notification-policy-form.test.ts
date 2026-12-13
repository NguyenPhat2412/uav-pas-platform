import {describe, expect, it} from 'vitest';
import type {NotificationModulePolicy, UserNotificationModulePreference} from '@/types/notification.types';
import {
    formatModuleBadgeLabel,
    pickLocalizedModuleCopy,
    popupDurationMs,
    resolveNotificationClickHref,
    resolveNotificationPortalHref,
    toUpdateModulePolicyPayload,
    toUpdateUserPreferencePayload,
} from '@/forms/notification-policy-form';

const basePolicy: NotificationModulePolicy = {
    code: 'SAR',
    displayNameVi: 'Cứu nạn',
    displayNameEn: 'SAR',
    displayNameJa: '救助',
    descriptionVi: 'Mô tả VI',
    descriptionEn: 'Desc EN',
    descriptionJa: '説明 JA',
    enabled: true,
    severity: 'CRITICAL',
    mandatory: false,
    inAppEnabled: true,
    screenPopupEnabled: false,
    desktopOsEnabled: false,
    mobilePushEnabled: true,
    emailEnabled: false,
    cooldownSeconds: 60,
};

const basePref: UserNotificationModulePreference = {
    moduleCode: 'SAR',
    displayNameVi: 'Cứu nạn',
    displayNameEn: 'SAR',
    displayNameJa: '救助',
    descriptionVi: 'VI',
    descriptionEn: 'EN',
    descriptionJa: 'JA',
    enabled: true,
    severity: 'CRITICAL',
    mandatory: false,
    muted: false,
    screenPopupEnabled: true,
    desktopOsEnabled: false,
    mobilePushEnabled: true,
    emailEnabled: false,
};

describe('forms/notification-policy-form', () => {
    it('selects localized module copy for vi, en, and ja', () => {
        expect(pickLocalizedModuleCopy(basePolicy, 'en')).toEqual({name: 'SAR', description: 'Desc EN'});
        expect(pickLocalizedModuleCopy(basePolicy, 'ja')).toEqual({name: '救助', description: '説明 JA'});
        expect(pickLocalizedModuleCopy(basePolicy, 'vi')).toEqual({name: 'Cứu nạn', description: 'Mô tả VI'});
    });

    it('forces inAppEnabled and screenPopupEnabled on mandatory policies and clamps cooldownSeconds to 0..86400', () => {
        expect(toUpdateModulePolicyPayload(basePolicy, {
            mandatory: true,
            inAppEnabled: false,
            screenPopupEnabled: false,
            cooldownSeconds: 999_999,
        })).toMatchObject({
            mandatory: true,
            inAppEnabled: true,
            screenPopupEnabled: true,
            cooldownSeconds: 86400,
        });

        expect(toUpdateModulePolicyPayload(basePolicy, {cooldownSeconds: -50})).toMatchObject({cooldownSeconds: 0});
        expect(toUpdateModulePolicyPayload(basePolicy, {cooldownSeconds: Number.NaN})).toMatchObject({cooldownSeconds: 0});

        // Mandatory user preferences cannot be muted or have screenPopup disabled
        expect(toUpdateUserPreferencePayload({...basePref, mandatory: true}, {
            muted: true,
            screenPopupEnabled: false,
            emailEnabled: true,
        })).toEqual({
            muted: false,
            screenPopupEnabled: true,
            desktopOsEnabled: false,
            mobilePushEnabled: true,
            emailEnabled: true,
        });

        expect(toUpdateUserPreferencePayload(basePref, {muted: true, screenPopupEnabled: false})).toMatchObject({
            muted: true,
            screenPopupEnabled: false,
        });
    });

    it('maps popup durations, module badge labels, and deep-link routes across customer/operations/admin portals', () => {
        expect(popupDurationMs('CRITICAL')).toBe(0);
        expect(popupDurationMs('ACTION')).toBe(6500);
        expect(popupDurationMs('INFO')).toBe(4500);
        expect(formatModuleBadgeLabel(null)).toBe('SYSTEM');
        expect(formatModuleBadgeLabel('AIRSPACE')).toBe('AIRSPACE');

        // Operations portal routes
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'SAR'})).toBe('/operations/sar-cockpit');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'MISSION', referenceId: 42})).toBe('/operations/missions/42');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'MISSION'})).toBe('/operations/assigned-missions');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'PERMIT'})).toBe('/operations/assigned-missions');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'AIRSPACE'})).toBe('/operations/sar-cockpit');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'MAINTENANCE'})).toBe('/operations/maintenance');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'SYSTEM'})).toBe('/operations/notifications');

        // Customer portal routes
        expect(resolveNotificationPortalHref('customer', {referenceType: 'MISSION', referenceId: 7})).toBe('/customer/missions/7');
        expect(resolveNotificationPortalHref('customer', {referenceType: 'INVOICE'})).toBe('/customer/billing');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'MARKETPLACE'})).toBe('/customer/provider/orders');
        expect(resolveNotificationPortalHref('customer', {referenceType: 'PERMIT', referenceId: 7})).toBe('/customer/missions/7');
        expect(resolveNotificationPortalHref('customer', {referenceType: 'PERMIT'})).toBe('/customer/missions');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'SYSTEM'})).toBe('/customer/notifications');

        // Admin portal routes
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'SUPPORT'})).toBe('/admin/support');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'BILLING'})).toBe('/admin/billing');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'PAYOUT'})).toBe('/admin/billing/payouts');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'LISTING'})).toBe('/admin/marketplace/listings');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'PROVIDER'})).toBe('/admin/marketplace/providers');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'AIRSPACE'})).toBe('/admin/airspace');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'STORAGE'})).toBe('/admin/infrastructure/storage');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'USER', referenceId: 9})).toBe('/admin/users/9');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'SYSTEM'})).toBe('/admin/notifications');
    });

    it('deep-links provider KYC, document and listing notifications into the provider studio', () => {
        expect(resolveNotificationPortalHref('operations', {referenceType: 'PROVIDER', referenceId: 3})).toBe('/operations/provider/onboarding');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'PROVIDER_DOCUMENT', referenceId: 3})).toBe('/operations/provider/onboarding');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'LISTING', referenceId: 9})).toBe('/operations/provider/listings');
        expect(resolveNotificationPortalHref('customer', {referenceType: 'PROVIDER_DOCUMENT', referenceId: 3})).toBe('/customer/provider/onboarding');
        expect(resolveNotificationClickHref('operations', {referenceType: 'PROVIDER_DOCUMENT', referenceId: 3})).toBe('/operations/provider/onboarding');
        expect(resolveNotificationClickHref('operations', {moduleCode: 'SAR'})).toBeNull();
        expect(resolveNotificationClickHref('operations', {referenceType: 'SOMETHING_NEW'})).toBeNull();
    });
});
