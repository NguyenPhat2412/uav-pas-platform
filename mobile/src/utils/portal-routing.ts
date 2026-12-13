import type {NotificationRecord} from '@/shared/types/notification.types';

export type MobilePortal = 'customer' | 'operations';

const OPERATIONS_ROLES = new Set(['ROLE_ADMIN', 'ROLE_COMMANDER', 'ROLE_OPERATOR']);

/** Whether the signed-in role is permitted to enter the mobile Operations Field Portal. */
export function canAccessOperationsPortal(role: string | null | undefined): boolean {
    return !!role && OPERATIONS_ROLES.has(role);
}

/**
 * Resolves which mobile workspace opens on launch or sign-in:
 * - Customers (`ROLE_PILOT`) always land in `'customer'`.
 * - Staff (`ROLE_OPERATOR`, `ROLE_COMMANDER`, `ROLE_ADMIN`) honour their saved preference, defaulting to `'operations'`.
 */
export function resolveMobilePortal(
    role: string | null | undefined,
    saved?: MobilePortal | null,
): MobilePortal {
    if (!canAccessOperationsPortal(role)) return 'customer';
    if (saved === 'customer' || saved === 'operations') return saved;
    return 'operations';
}

export function resolvePortalEntryHref(portal: MobilePortal): '/operations/missions' | '/customer/home' {
    return portal === 'operations' ? '/operations/missions' : '/customer/home';
}

export type NotificationDeepLink =
    | { pathname: '/customer/invoices/[id]'; params: { id: string } }
    | { pathname: '/customer/billing' }
    | { pathname: '/customer/profile' }
    | { pathname: '/customer/support' }
    | { pathname: '/customer/missions' }
    | { pathname: '/customer/provider/listings' }
    | { pathname: '/customer/provider/wallet' }
    | { pathname: '/customer/provider/onboarding' }
    | { pathname: '/customer/provider/orders' }
    | { pathname: '/operations/sar/[missionId]'; params: { missionId: string } }
    | { pathname: '/operations/sar' }
    | { pathname: '/operations/support'; params?: { threadId: string } }
    | { pathname: '/operations/mission/[id]'; params: { id: string } }
    | { pathname: '/operations/fleet' }
    | { pathname: '/operations/missions' }
    | { pathname: '/operations/admin-quick' }
    | { pathname: '/customer/mission/[id]'; params: { id: string } };

/** Maps an inbox notification row to its mobile screen destination for the active workspace and role. */
export function resolveNotificationTarget(
    item: Pick<NotificationRecord, 'type' | 'referenceType' | 'referenceId'> & { moduleCode?: string | null },
    portal: MobilePortal,
    role?: string | null,
    permissions?: readonly string[],
): NotificationDeepLink | null {
    const ref = (item.referenceType || item.moduleCode || '').trim().toUpperCase();
    const staffAllowed = portal === 'operations' || canAccessOperationsPortal(role);
    const isAdminMarketplace = portal === 'operations' && staffAllowed && Boolean(
        role === 'ROLE_ADMIN' || permissions?.includes('MARKETPLACE_MODERATE') || permissions?.includes('PAYOUT_MANAGE'),
    );

    if (ref === 'LISTING') return isAdminMarketplace ? {pathname: '/operations/admin-quick'} : {pathname: '/customer/provider/listings'};
    if (ref === 'PAYOUT' || ref === 'ESCROW') return isAdminMarketplace ? {pathname: '/operations/admin-quick'} : {pathname: '/customer/provider/wallet'};
    if (ref === 'PROVIDER' || ref === 'PROVIDER_DOCUMENT') return isAdminMarketplace ? {pathname: '/operations/admin-quick'} : {pathname: '/customer/provider/onboarding'};
    if (ref === 'MARKETPLACE') return isAdminMarketplace ? {pathname: '/operations/admin-quick'} : {pathname: '/customer/provider/orders'};
    if (ref === 'BILLING' || ref === 'QUOTA' || ref === 'PAYMENT') return {pathname: '/customer/billing'};
    if (ref === 'USER') return {pathname: '/customer/profile'};
    if ((ref === 'MAINTENANCE' || ref === 'REPAIR') && staffAllowed) return {pathname: '/operations/fleet'};
    if (ref === 'AIRSPACE') return staffAllowed ? {pathname: '/operations/missions'} : {pathname: '/customer/missions'};

    const id = item.referenceId ? String(item.referenceId) : null;

    if (ref === 'INVOICE') {
        return id ? {pathname: '/customer/invoices/[id]', params: {id}} : {pathname: '/customer/billing'};
    }
    if (ref === 'SUPPORT' || ref === 'SUPPORT_THREAD') {
        if (staffAllowed) return id ? {pathname: '/operations/support', params: {threadId: id}} : {pathname: '/operations/support'};
        return {pathname: '/customer/support'};
    }
    if ((ref === 'SAR' || item.type === 'SAR_TARGET_FOUND') && staffAllowed) {
        return id ? {pathname: '/operations/sar/[missionId]', params: {missionId: id}} : {pathname: '/operations/sar'};
    }
    if (ref === 'MISSION' || ref === 'PERMIT') {
        if (portal === 'operations' && staffAllowed) {
            return id ? {pathname: '/operations/mission/[id]', params: {id}} : {pathname: '/operations/missions'};
        }
        return id ? {pathname: '/customer/mission/[id]', params: {id}} : {pathname: '/customer/missions'};
    }
    return null;
}
