import assert from 'node:assert/strict';
import {test} from 'vitest';
import {API_ROUTES} from '@/shared/lib/api/routes';

test('mobile shared API_ROUTES exposes all 6 multi-tier UAV PAS endpoints', () => {
    assert.equal(API_ROUTES.flightSites.list, '/api/v1/flight-sites');
    assert.equal(API_ROUTES.flightSites.detail(7), '/api/v1/flight-sites/7');
    assert.equal(API_ROUTES.missions.clone(21), '/api/v1/missions/21/clone');
    assert.equal(API_ROUTES.missions.review(21), '/api/v1/missions/21/review');
    assert.equal(API_ROUTES.missions.preflight(21), '/api/v1/missions/21/preflight');
    assert.equal(API_ROUTES.missions.dispatchCandidates(21), '/api/v1/missions/21/dispatch-candidates');
    assert.equal(API_ROUTES.missions.autoAssign(21), '/api/v1/missions/21/auto-assign');
    assert.equal(API_ROUTES.missions.operatorLogbook, '/api/v1/missions/operator-logbook');
    assert.equal(API_ROUTES.admin.slaIntelligence, '/api/v1/admin/sla-intelligence');
    assert.equal(API_ROUTES.simulation.runs, '/api/v1/simulation/runs');
    assert.equal(API_ROUTES.simulation.rehearseMission(15), '/api/v1/simulation/rehearse-mission/15');
});

test('API_ROUTES encodes dynamic path segments safely and builds nested resource routes', () => {
    assert.equal(API_ROUTES.users.detail(10), '/api/v1/users/10');
    assert.equal(API_ROUTES.users.status(10), '/api/v1/users/10/status');
    assert.equal(API_ROUTES.users.role(10), '/api/v1/users/10/role');
    assert.equal(API_ROUTES.users.resetPassword(10), '/api/v1/users/10/reset-password');
    assert.equal(API_ROUTES.users.effectivePermissions(10), '/api/v1/users/10/effective-permissions');
    assert.equal(API_ROUTES.users.overrides(10), '/api/v1/users/10/permission-overrides');
    assert.equal(API_ROUTES.users.removeOverride(10, 'A/B'), '/api/v1/users/10/permission-overrides/A%2FB');

    assert.equal(API_ROUTES.permissions.byUser(3), '/api/v1/permissions/users/3');
    assert.equal(API_ROUTES.permissions.userOverride(3, 'M:1'), '/api/v1/permissions/users/3/M%3A1');
    assert.equal(API_ROUTES.roleTemplates.byRole('ROLE/ADMIN'), '/api/v1/role-templates/ROLE%2FADMIN');
    assert.equal(API_ROUTES.roleTemplates.setPermission('ROLE_ADMIN', 'M:1', true), '/api/v1/role-templates/ROLE_ADMIN/permissions/M%3A1?granted=true');

    assert.equal(API_ROUTES.uavServices.detail(4), '/api/v1/uav-services/4');
    assert.equal(API_ROUTES.uavServices.setActive(4, false), '/api/v1/uav-services/4/active?active=false');
    assert.equal(API_ROUTES.stations.detail(2), '/api/v1/stations/2');
    assert.equal(API_ROUTES.stations.status(2), '/api/v1/stations/2/status');
    assert.equal(API_ROUTES.uavs.detail(5), '/api/v1/uavs/5');
    assert.equal(API_ROUTES.uavs.history(5), '/api/v1/uavs/5/history');
    assert.equal(API_ROUTES.uavs.maintenance(5), '/api/v1/uavs/5/maintenance');
    assert.equal(API_ROUTES.uavs.status(5), '/api/v1/uavs/5/status');
    assert.equal(API_ROUTES.uavs.station(5, 2), '/api/v1/uavs/5/station/2');
    assert.equal(API_ROUTES.uavs.telemetry(5), '/api/v1/uavs/5/telemetry');
    assert.equal(API_ROUTES.uavs.latestTelemetry(5), '/api/v1/uavs/5/telemetry/latest');

    assert.equal(API_ROUTES.inventory.equipmentById(9), '/api/v1/inventory/equipment/9');
    assert.equal(API_ROUTES.inventory.equipmentStockIn(9), '/api/v1/inventory/equipment/9/stock-in');
    assert.equal(API_ROUTES.inventory.equipmentReserve(9), '/api/v1/inventory/equipment/9/reserve');
    assert.equal(API_ROUTES.inventory.equipmentRelease(9), '/api/v1/inventory/equipment/9/release');
    assert.equal(API_ROUTES.inventory.equipmentMove(9, 'transfer', 4), '/api/v1/inventory/equipment/9/transfer/4');
    assert.equal(API_ROUTES.inventory.equipmentMove(9, 'stock-out'), '/api/v1/inventory/equipment/9/stock-out');
    assert.equal(API_ROUTES.inventory.itemById(8), '/api/v1/inventory/items/8');
    assert.equal(API_ROUTES.inventory.approveRequest(7), '/api/v1/inventory/requests/7/approve');
    assert.equal(API_ROUTES.inventory.rejectRequest(7), '/api/v1/inventory/requests/7/reject');
    assert.equal(API_ROUTES.inventory.returnRequest(7), '/api/v1/inventory/requests/7/return');

    assert.equal(API_ROUTES.maintenance.scheduleById(3), '/api/v1/maintenance/schedules/3');
    assert.equal(API_ROUTES.maintenance.orderById(4), '/api/v1/maintenance/orders/4');
    assert.equal(API_ROUTES.maintenance.orderMaterials(4), '/api/v1/maintenance/orders/4/materials');
    assert.equal(API_ROUTES.maintenance.orderCancel(4), '/api/v1/maintenance/orders/4/cancel');

    assert.equal(API_ROUTES.media.detail(6), '/api/v1/media/6');
    assert.equal(API_ROUTES.media.uploadUrl(6), '/api/v1/media/6/upload-url');
    assert.equal(API_ROUTES.media.confirm(6), '/api/v1/media/6/confirm');
    assert.equal(API_ROUTES.media.confirmUpload(6), '/api/v1/media/6/confirm-upload');
    assert.equal(API_ROUTES.media.completeUpload(6), '/api/v1/media/6/complete');

    assert.equal(API_ROUTES.billing.adminPlanById(2), '/api/v1/billing/admin/plans/2');
    assert.equal(API_ROUTES.billing.adminPlanActive(2, true), '/api/v1/billing/admin/plans/2/active?active=true');
    assert.equal(API_ROUTES.billing.adminPlanStats(6), '/api/v1/billing/admin/plans/stats?months=6');
    assert.equal(API_ROUTES.billing.payInvoice(11), '/api/v1/billing/invoices/11/pay');
    assert.equal(API_ROUTES.billing.adminQuotaByUser(3), '/api/v1/billing/admin/quotas/3');

    assert.equal(API_ROUTES.webhooks.detail(5), '/api/v1/webhooks/subscriptions/5');
    assert.equal(API_ROUTES.webhooks.toggle(5, true), '/api/v1/webhooks/subscriptions/5/toggle?active=true');
    assert.equal(API_ROUTES.webhooks.retryDelivery(9), '/api/v1/webhooks/deliveries/9/retry');
    assert.equal(API_ROUTES.webhooks.rotateSecret(5), '/api/v1/webhooks/subscriptions/5/rotate-secret');

    assert.equal(API_ROUTES.training.byCode('a/b'), '/api/v1/training/a%2Fb');
    assert.equal(API_ROUTES.training.byId(4), '/api/v1/training/4');
    assert.equal(API_ROUTES.training.adminCourseLessons(4), '/api/v1/training/admin/courses/4/lessons');
    assert.equal(API_ROUTES.training.adminLesson(7), '/api/v1/training/admin/lessons/7');
    assert.equal(API_ROUTES.training.adminCourseCover(4), '/api/v1/training/admin/courses/4/cover');
    assert.equal(API_ROUTES.training.adminAssetConfirm(9), '/api/v1/training/admin/assets/9/confirm');

    assert.equal(API_ROUTES.admin.infrastructureOtpTokenInvalidate(8), '/api/v1/admin/infrastructure/otp-tokens/8/invalidate');
    assert.equal(API_ROUTES.admin.userBillingProfile(2), '/api/v1/admin/users/2/billing-profile');
    assert.equal(API_ROUTES.admin.i18nById(3), '/api/v1/admin/i18n/3');
});
