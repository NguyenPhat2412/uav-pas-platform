import {describe, expect, it} from 'vitest';
import {
    formatModuleBadgeLabel,
    pickLocalizedModuleCopy,
    popupDurationMs,
    resolveNotificationClickHref,
    resolveNotificationPortalHref,
    toUpdateModulePolicyPayload,
    toUpdateUserPreferencePayload,
} from '@/forms/notification-policy-form';
import type {NotificationModulePolicy, UserNotificationModulePreference} from '@/types/notification.types';

describe('notification-policy-form', () => {
    it('picks localized copy, enforces mandatory policy lock, and clamps cooldownSeconds', () => {
        const policy: NotificationModulePolicy = {
            moduleCode: 'MISSION',
            displayNameVi: 'Nhiệm vụ',
            displayNameEn: 'Missions',
            displayNameJa: 'ミッション',
            descriptionVi: 'Mô tả VI',
            descriptionEn: 'Desc EN',
            descriptionJa: '説明 JA',
            enabled: true,
            severity: 'ACTION',
            mandatory: false,
            inAppEnabled: true,
            screenPopupEnabled: false,
            desktopOsEnabled: false,
            mobilePushEnabled: true,
            emailEnabled: false,
            cooldownSeconds: 60,
        };

        expect(pickLocalizedModuleCopy(policy, 'en')).toEqual({name: 'Missions', description: 'Desc EN'});
        expect(pickLocalizedModuleCopy(policy, 'ja')).toEqual({name: 'ミッション', description: '説明 JA'});
        expect(pickLocalizedModuleCopy(policy, 'vi')).toEqual({name: 'Nhiệm vụ', description: 'Mô tả VI'});

        expect(toUpdateModulePolicyPayload(policy, {
            mandatory: true,
            inAppEnabled: false,
            screenPopupEnabled: false,
            cooldownSeconds: 999999,
        })).toMatchObject({
            mandatory: true,
            inAppEnabled: true,
            screenPopupEnabled: true,
            cooldownSeconds: 86400,
        });

        expect(toUpdateModulePolicyPayload(policy, {cooldownSeconds: -10})).toMatchObject({cooldownSeconds: 0});
        expect(toUpdateModulePolicyPayload(policy, {cooldownSeconds: Number.NaN})).toMatchObject({cooldownSeconds: 0});
    });

    it('prevents muting mandatory user preferences and computes popup durations and portal hrefs', () => {
        const pref: UserNotificationModulePreference = {
            moduleCode: 'AIRSPACE',
            displayNameVi: 'Vùng bay',
            displayNameEn: 'Airspace',
            displayNameJa: '空域',
            descriptionVi: '',
            descriptionEn: '',
            descriptionJa: '',
            severity: 'CRITICAL',
            mandatory: true,
            muted: false,
            screenPopupEnabled: true,
            desktopOsEnabled: false,
            mobilePushEnabled: true,
            emailEnabled: true,
        };

        expect(toUpdateUserPreferencePayload(pref, {muted: true, screenPopupEnabled: false, emailEnabled: false})).toEqual({
            muted: false,
            screenPopupEnabled: true,
            desktopOsEnabled: false,
            mobilePushEnabled: true,
            emailEnabled: false,
        });
        expect(toUpdateUserPreferencePayload({...pref, mandatory: false}, {muted: true, screenPopupEnabled: false})).toMatchObject({
            muted: true,
            screenPopupEnabled: false,
        });

        expect(popupDurationMs('CRITICAL')).toBe(0);
        expect(popupDurationMs('ACTION')).toBe(6500);
        expect(popupDurationMs('INFO')).toBe(4500);

        expect(resolveNotificationPortalHref('customer', {moduleCode: 'MISSION', referenceType: 'MISSION', referenceId: 7})).toBe('/customer/missions/7');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'BILLING', referenceType: 'INVOICE', referenceId: 1})).toBe('/customer/billing');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'MARKETPLACE', referenceType: 'PAYOUT', referenceId: 1})).toBe('/customer/provider/wallet');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'MARKETPLACE', referenceType: 'LISTING', referenceId: 3})).toBe('/customer/provider/listings');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'MARKETPLACE', referenceType: 'PROVIDER', referenceId: 4})).toBe('/customer/provider/onboarding');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'MARKETPLACE', referenceType: 'MARKETPLACE', referenceId: 5})).toBe('/customer/provider/orders');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'PERMIT', referenceType: 'PERMIT', referenceId: null})).toBe('/customer/missions');
        expect(resolveNotificationPortalHref('customer', {moduleCode: 'SYSTEM', referenceType: null, referenceId: null})).toBe('/customer/notifications');

        expect(resolveNotificationPortalHref('operations', {moduleCode: 'SAR', referenceType: 'SAR', referenceId: 9})).toBe('/operations/sar-cockpit');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'MISSION', referenceType: 'MISSION', referenceId: 9})).toBe('/operations/missions/9');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'AIRSPACE', referenceType: 'AIRSPACE', referenceId: 3})).toBe('/operations/sar-cockpit');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'MAINTENANCE', referenceType: 'REPAIR', referenceId: null})).toBe('/operations/maintenance');
        expect(resolveNotificationPortalHref('operations', {moduleCode: 'OTHER', referenceType: null, referenceId: null})).toBe('/operations/notifications');

        expect(resolveNotificationPortalHref('admin', {moduleCode: 'SUPPORT', referenceType: 'SUPPORT', referenceId: null})).toBe('/admin/support');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'BILLING', referenceType: 'QUOTA', referenceId: null})).toBe('/admin/billing');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'MARKETPLACE', referenceType: 'PAYOUT', referenceId: null})).toBe('/admin/billing/payouts');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'ESCROW', referenceType: 'ESCROW', referenceId: null})).toBe('/admin/marketplace/orders');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'LISTING', referenceType: 'LISTING', referenceId: null})).toBe('/admin/marketplace/listings');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'PROVIDER', referenceType: 'PROVIDER', referenceId: null})).toBe('/admin/marketplace/providers');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'AIRSPACE', referenceType: 'AIRSPACE', referenceId: null})).toBe('/admin/airspace');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'MAINTENANCE', referenceType: 'MAINTENANCE', referenceId: 2})).toBe('/admin/uavs');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'STORAGE', referenceType: 'FILE', referenceId: null})).toBe('/admin/infrastructure/storage');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'USER', referenceType: 'USER', referenceId: 42})).toBe('/admin/users/42');
        expect(resolveNotificationPortalHref('admin', {moduleCode: 'OTHER', referenceType: null, referenceId: null})).toBe('/admin/notifications');

        // Provider KYC / document / listing events deep-link into the provider studio.
        expect(resolveNotificationPortalHref('customer', {referenceType: 'PROVIDER_DOCUMENT', referenceId: 4})).toBe('/customer/provider/onboarding');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'PROVIDER', referenceId: 4})).toBe('/operations/provider/onboarding');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'provider_document', referenceId: 4})).toBe('/operations/provider/onboarding');
        expect(resolveNotificationPortalHref('operations', {referenceType: 'LISTING', referenceId: 8})).toBe('/operations/provider/listings');
        expect(resolveNotificationPortalHref('admin', {referenceType: 'PROVIDER_DOCUMENT', referenceId: 4})).toBe('/admin/marketplace/providers');
        expect(resolveNotificationClickHref('customer', {referenceType: 'PROVIDER', referenceId: 4})).toBe('/customer/provider/onboarding');
        expect(resolveNotificationClickHref('customer', {referenceType: 'LISTING', referenceId: 8})).toBe('/customer/provider/listings');
        expect(resolveNotificationClickHref('customer', {moduleCode: 'MARKETPLACE', referenceType: null})).toBeNull();
        expect(resolveNotificationClickHref('operations', {referenceType: 'UNKNOWN_REF'})).toBeNull();

        expect(formatModuleBadgeLabel('MISSION')).toBe('MISSION');
        expect(formatModuleBadgeLabel(null)).toBe('SYSTEM');
    });
});
