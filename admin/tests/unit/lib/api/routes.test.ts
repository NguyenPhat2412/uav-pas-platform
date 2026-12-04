import {describe, expect, it} from 'vitest';
import {API_ROUTES} from '@/lib/api/routes';

describe('lib/api/routes dynamic builders and encoding', () => {
    it('URL-encodes permission codes, role names, setting keys, notification modules, and visitor tokens', () => {
        expect(API_ROUTES.users.removeOverride(4, 'MISSION/VIEW?x=1')).toBe(
            '/api/v1/users/4/permission-overrides/MISSION%2FVIEW%3Fx%3D1',
        );
        expect(API_ROUTES.permissions.userOverride(4, 'UAV READ')).toBe('/api/v1/permissions/users/4/UAV%20READ');
        expect(API_ROUTES.roleTemplates.byRole('ROLE ADMIN')).toBe('/api/v1/role-templates/ROLE%20ADMIN');
        expect(API_ROUTES.roleTemplates.setPermission('ROLE_ADMIN', 'USER_LOCK', false)).toBe(
            '/api/v1/role-templates/ROLE_ADMIN/permissions/USER_LOCK?granted=false',
        );
        expect(API_ROUTES.settings.byKey('mail.otp/ttl')).toBe('/api/v1/settings/mail.otp%2Fttl');
        expect(API_ROUTES.settings.history('mail.otp/ttl')).toBe('/api/v1/settings/mail.otp%2Fttl/history');
        expect(API_ROUTES.notifications.moduleByCode('SAR/ALERT')).toBe('/api/v1/notifications/modules/SAR%2FALERT');
        expect(API_ROUTES.notifications.moduleTest('SAR/ALERT')).toBe('/api/v1/notifications/modules/SAR%2FALERT/test');
        expect(API_ROUTES.notifications.preferenceByModule('BILLING')).toBe('/api/v1/notifications/preferences/BILLING');
        expect(API_ROUTES.public.i18nBundle('vi-VN')).toBe('/api/v1/public/i18n/vi-VN');
        expect(API_ROUTES.public.supportThread('tok/1')).toBe('/api/v1/public/support/threads/tok%2F1?markRead=false');
        expect(API_ROUTES.public.supportThread('tok/1', true)).toBe('/api/v1/public/support/threads/tok%2F1?markRead=true');
        expect(API_ROUTES.public.supportMessages('tok/1')).toBe('/api/v1/public/support/threads/tok%2F1/messages');
        expect(API_ROUTES.public.supportMarkRead('tok/1')).toBe('/api/v1/public/support/threads/tok%2F1/read');
    });

    it('builds inventory movement, mission lifecycle, billing, and marketplace routes accurately', () => {
        expect(API_ROUTES.inventory.equipmentMove(9, 'transfer', 3)).toBe('/api/v1/inventory/equipment/9/transfer/3');
        expect(API_ROUTES.inventory.equipmentMove(9, 'stock-out')).toBe('/api/v1/inventory/equipment/9/stock-out');
        expect(API_ROUTES.uavServices.setActive(7, true)).toBe('/api/v1/uav-services/7/active?active=true');
        expect(API_ROUTES.uavs.station(2, 5)).toBe('/api/v1/uavs/2/station/5');
        expect(API_ROUTES.projects.subscriptionById(1, 2)).toBe('/api/v1/projects/1/subscriptions/2');
        expect(API_ROUTES.missions.mediaConfirm(10, 20)).toBe('/api/v1/missions/10/media/20/confirm');
        expect(API_ROUTES.billing.adminPlanActive(3, false)).toBe('/api/v1/billing/admin/plans/3/active?active=false');
        expect(API_ROUTES.billing.adminPlanStats(6)).toBe('/api/v1/billing/admin/plans/stats?months=6');
        expect(API_ROUTES.billing.confirmPayment(88)).toBe('/api/v1/billing/admin/invoices/88/confirm-payment');
        expect(API_ROUTES.adminMarketplace.moderateProviderDocument(12, 34)).toBe(
            '/api/v1/admin/marketplace/providers/12/documents/34',
        );
        expect(API_ROUTES.webhooks.toggle(5, true)).toBe('/api/v1/webhooks/subscriptions/5/toggle?active=true');
        expect(API_ROUTES.webhooks.retryDelivery(9)).toBe('/api/v1/webhooks/deliveries/9/retry');
        expect(API_ROUTES.webhooks.rotateSecret(5)).toBe('/api/v1/webhooks/subscriptions/5/rotate-secret');
        expect(API_ROUTES.training.byCode('uav 101')).toBe('/api/v1/training/uav%20101');
        expect(API_ROUTES.training.course('uav 101')).toBe('/api/v1/training/courses/uav%20101');
    });
});
