import {describe, expect, it} from 'vitest';
import {API_ROUTES} from '@/lib/api/routes';

describe('API_ROUTES dynamic route builders', () => {
    it('encodes special characters in user/role/permission/setting/training/marketplace slugs', () => {
        expect(API_ROUTES.users.removeOverride(7, 'MISSION/VIEW?x=1')).toBe(
            '/api/v1/users/7/permission-overrides/MISSION%2FVIEW%3Fx%3D1',
        );
        expect(API_ROUTES.permissions.userOverride(7, 'A B')).toBe('/api/v1/permissions/users/7/A%20B');
        expect(API_ROUTES.roleTemplates.byRole('ROLE/ADMIN')).toBe('/api/v1/role-templates/ROLE%2FADMIN');
        expect(API_ROUTES.roleTemplates.setPermission('ROLE_OPERATOR', 'UAV:VIEW', true)).toBe(
            '/api/v1/role-templates/ROLE_OPERATOR/permissions/UAV%3AVIEW?granted=true',
        );
        expect(API_ROUTES.settings.byKey('map.default/key')).toBe('/api/v1/settings/map.default%2Fkey');
        expect(API_ROUTES.settings.history('map.default/key')).toBe('/api/v1/settings/map.default%2Fkey/history');
        expect(API_ROUTES.training.byCode('course/01')).toBe('/api/v1/training/course%2F01');
        expect(API_ROUTES.training.course('course 01')).toBe('/api/v1/training/courses/course%2001');
        expect(API_ROUTES.public.i18nBundle('vi/VN')).toBe('/api/v1/public/i18n/vi%2FVN');
        expect(API_ROUTES.public.supportThread('tok/1', true)).toBe('/api/v1/public/support/threads/tok%2F1?markRead=true');
        expect(API_ROUTES.public.supportThread('tok/1')).toBe('/api/v1/public/support/threads/tok%2F1?markRead=false');
        expect(API_ROUTES.marketplace.publicListingBySlug('goi bay/1')).toBe('/api/v1/public/marketplace/listings/goi%20bay%2F1');
        expect(API_ROUTES.marketplace.publicProviderBySlug('doi bay/1')).toBe('/api/v1/public/marketplace/providers/doi%20bay%2F1');
    });

    it('appends destination stationId only for inventory transfer moves', () => {
        expect(API_ROUTES.inventory.equipmentMove(5, 'transfer', 9)).toBe('/api/v1/inventory/equipment/5/transfer/9');
        expect(API_ROUTES.inventory.equipmentMove(5, 'stock-out', 9)).toBe('/api/v1/inventory/equipment/5/stock-out');
    });

    it('builds parameterized resource paths for missions, maintenance, billing, webhooks, sar, ai, and marketplace', () => {
        expect(API_ROUTES.dashboard.analytics(30)).toBe('/api/v1/dashboard/analytics?days=30');
        expect(API_ROUTES.uavServices.setActive(4, false)).toBe('/api/v1/uav-services/4/active?active=false');
        expect(API_ROUTES.uavs.station(3, 8)).toBe('/api/v1/uavs/3/station/8');
        expect(API_ROUTES.missions.mediaConfirm(10, 22)).toBe('/api/v1/missions/10/media/22/confirm');
        expect(API_ROUTES.billing.adminPlanActive(2, true)).toBe('/api/v1/billing/admin/plans/2/active?active=true');
        expect(API_ROUTES.billing.adminPlanStats(6)).toBe('/api/v1/billing/admin/plans/stats?months=6');
        expect(API_ROUTES.webhooks.toggle(9, false)).toBe('/api/v1/webhooks/subscriptions/9/toggle?active=false');
        expect(API_ROUTES.sar.dispatchRescue(11)).toBe('/api/v1/sar/missions/11/dispatch-rescue');
        expect(API_ROUTES.ai.verifyDetection(12)).toBe('/api/v1/ai/detections/12/verify');
        expect(API_ROUTES.marketplace.rfqAcceptBid(15, 3)).toBe('/api/v1/marketplace/rfq/missions/15/bids/3/accept');
        expect(API_ROUTES.adminMarketplace.processPayout(8)).toBe('/api/v1/admin/marketplace/payouts/8/process');
    });
});
