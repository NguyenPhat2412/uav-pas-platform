import type {
    NotificationModuleCode,
    NotificationModulePolicy,
    NotificationSeverity,
    RealtimeNotificationPopupPayload,
    UpdateNotificationModulePolicyInput,
    UpdateUserNotificationPreferenceInput,
    UserNotificationModulePreference,
} from '@/types/notification.types';

export interface LocalizedModuleCopy {
    name: string;
    description: string;
}

export function pickLocalizedModuleCopy(
    item: Pick<
        NotificationModulePolicy,
        | 'displayNameVi'
        | 'displayNameEn'
        | 'displayNameJa'
        | 'descriptionVi'
        | 'descriptionEn'
        | 'descriptionJa'
    >,
    locale: string,
): LocalizedModuleCopy {
    if (locale === 'en') {
        return {name: item.displayNameEn, description: item.descriptionEn};
    }
    if (locale === 'ja') {
        return {name: item.displayNameJa, description: item.descriptionJa};
    }
    return {name: item.displayNameVi, description: item.descriptionVi};
}

export function toUpdateModulePolicyPayload(
    current: NotificationModulePolicy,
    patch: Partial<UpdateNotificationModulePolicyInput>,
): UpdateNotificationModulePolicyInput {
    const mandatory = patch.mandatory ?? current.mandatory;
    const rawCooldown = patch.cooldownSeconds ?? current.cooldownSeconds;
    const cooldownSeconds = Number.isFinite(rawCooldown)
        ? Math.min(86400, Math.max(0, Math.round(rawCooldown)))
        : 0;
    return {
        enabled: patch.enabled ?? current.enabled,
        severity: patch.severity ?? current.severity,
        mandatory,
        inAppEnabled: mandatory ? true : (patch.inAppEnabled ?? current.inAppEnabled),
        screenPopupEnabled: mandatory
            ? true
            : (patch.screenPopupEnabled ?? current.screenPopupEnabled),
        desktopOsEnabled: patch.desktopOsEnabled ?? current.desktopOsEnabled,
        mobilePushEnabled: patch.mobilePushEnabled ?? current.mobilePushEnabled,
        emailEnabled: patch.emailEnabled ?? current.emailEnabled,
        cooldownSeconds,
    };
}

export function toUpdateUserPreferencePayload(
    current: UserNotificationModulePreference,
    patch: Partial<UpdateUserNotificationPreferenceInput>,
): UpdateUserNotificationPreferenceInput {
    if (current.mandatory) {
        return {
            muted: false,
            screenPopupEnabled: true,
            desktopOsEnabled: patch.desktopOsEnabled ?? current.desktopOsEnabled,
            mobilePushEnabled: patch.mobilePushEnabled ?? current.mobilePushEnabled,
            emailEnabled: patch.emailEnabled ?? current.emailEnabled,
        };
    }
    return {
        muted: patch.muted ?? current.muted,
        screenPopupEnabled: patch.screenPopupEnabled ?? current.screenPopupEnabled,
        desktopOsEnabled: patch.desktopOsEnabled ?? current.desktopOsEnabled,
        mobilePushEnabled: patch.mobilePushEnabled ?? current.mobilePushEnabled,
        emailEnabled: patch.emailEnabled ?? current.emailEnabled,
    };
}

export function popupDurationMs(severity?: NotificationSeverity | null): number {
    if (severity === 'CRITICAL') return 0;
    if (severity === 'ACTION') return 6500;
    return 4500;
}

export function resolveNotificationPortalHref(
    area: 'customer' | 'operations' | 'admin',
    item: Pick<
        RealtimeNotificationPopupPayload,
        'moduleCode' | 'referenceType' | 'referenceId'
    >,
): string {
    const ref = (item.referenceType || item.moduleCode || '').toUpperCase();
    const id = item.referenceId;

    if (area === 'customer') {
        if (ref === 'MISSION') return id ? `/customer/missions/${id}` : '/customer/missions';
        if (ref === 'INVOICE' || ref === 'BILLING' || ref === 'QUOTA' || ref === 'PAYMENT') {
            return '/customer/billing';
        }
        if (ref === 'LISTING') return '/customer/provider/listings';
        if (ref === 'PAYOUT' || ref === 'ESCROW') return '/customer/provider/wallet';
        if (ref === 'PROVIDER' || ref === 'PROVIDER_DOCUMENT') return '/customer/provider/onboarding';
        if (ref === 'MARKETPLACE') return '/customer/provider/orders';
        if (ref === 'PERMIT') return id ? `/customer/missions/${id}` : '/customer/missions';
        if (ref === 'AIRSPACE') return '/customer/missions';
        if (ref === 'USER') return '/customer/profile';
        return '/customer/notifications';
    }

    if (area === 'operations') {
        if (ref === 'SAR') return '/operations/overview';
        if (ref === 'MISSION' || ref === 'PERMIT') {
            return id ? `/operations/missions/${id}` : '/operations/assigned-missions';
        }
        if (ref === 'AIRSPACE') return '/operations/overview';
        if (ref === 'MAINTENANCE' || ref === 'REPAIR') return '/operations/maintenance';
        if (ref === 'LISTING') return '/operations/provider/listings';
        if (ref === 'PAYOUT' || ref === 'ESCROW') return '/operations/provider/wallet';
        if (ref === 'PROVIDER' || ref === 'PROVIDER_DOCUMENT') return '/operations/provider/onboarding';
        if (ref === 'MARKETPLACE') return '/operations/provider/orders';
        return '/operations/notifications';
    }

    if (ref === 'SUPPORT') return '/admin/support';
    if (ref === 'INVOICE' || ref === 'BILLING' || ref === 'QUOTA' || ref === 'PAYMENT') {
        return '/admin/billing';
    }
    if (ref === 'PAYOUT') return '/admin/billing/payouts';
    if (ref === 'REFUND') return '/admin/billing/refunds';
    if (ref === 'MARKETPLACE' || ref === 'ESCROW') {
        return '/admin/marketplace/orders';
    }
    if (ref === 'LISTING') return '/admin/marketplace/listings';
    if (ref === 'PROVIDER' || ref === 'PROVIDER_DOCUMENT') return '/admin/marketplace/providers';
    if (ref === 'AIRSPACE' || ref === 'PERMIT') return '/admin/airspace';
    if (ref === 'MAINTENANCE' || ref === 'REPAIR') return '/admin/uavs';
    if (ref === 'STORAGE' || ref === 'DRIVE' || ref === 'FILE') return '/admin/infrastructure/storage';
    if (ref === 'USER') return id ? `/admin/users/${id}` : '/admin/users';
    return '/admin/notifications';
}

/** Page a clicked inbox notification opens; null when it carries no reference to deep-link to. */
export function resolveNotificationClickHref(
    area: 'customer' | 'operations' | 'admin',
    item: Pick<RealtimeNotificationPopupPayload, 'moduleCode' | 'referenceType' | 'referenceId'>,
): string | null {
    if (!item.referenceType) return null;
    const href = resolveNotificationPortalHref(area, item);
    return href === `/${area}/notifications` ? null : href;
}

export function formatModuleBadgeLabel(code?: NotificationModuleCode | null): string {
    return code || 'SYSTEM';
}
