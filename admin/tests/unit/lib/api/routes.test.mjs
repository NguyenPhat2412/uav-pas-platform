import assert from 'node:assert/strict';
import {test} from 'vitest';
import {API_ROUTES} from '@/lib/api/routes';

test('API_ROUTES wires airspace, mission permits, and notification push-tokens contracts', () => {
    assert.equal(API_ROUTES.airspace.zones, '/api/v1/airspace/zones');
    assert.equal(API_ROUTES.airspace.check, '/api/v1/airspace/check');
    assert.equal(API_ROUTES.airspace.zoneById(42), '/api/v1/airspace/zones/42');

    assert.equal(API_ROUTES.missions.permit(19), '/api/v1/missions/19/permit');
    assert.equal(API_ROUTES.missions.permitVerify(19), '/api/v1/missions/19/permit/verify');
    assert.equal(API_ROUTES.notifications.pushTokens, '/api/v1/notifications/push-tokens');

    assert.equal(API_ROUTES.weather.forecast, '/api/v1/weather/forecast');
    assert.equal(API_ROUTES.weather.byMission(42), '/api/v1/weather/missions/42');
    assert.equal(API_ROUTES.weather.stations, '/api/v1/weather/stations');
    assert.equal(API_ROUTES.weather.adminProvider, '/api/v1/admin/weather/provider');
});

test('billing routes expose invoice PDF receipt and SePay webhook paths', () => {
    assert.equal(API_ROUTES.billing.invoiceReceipt(42), '/api/v1/billing/invoices/42/receipt');
    assert.equal(API_ROUTES.billing.invoiceReceipt('99'), '/api/v1/billing/invoices/99/receipt');
    assert.equal(API_ROUTES.billing.sepayWebhook, '/api/v1/billing/webhook/sepay');
});

test('API_ROUTES exposes invoice email dispatch and dynamic SMTP/OTP management endpoints', () => {
    assert.equal(API_ROUTES.billing.sendInvoiceEmail(42), '/api/v1/billing/invoices/42/send-email');
    assert.equal(API_ROUTES.admin.infrastructureMailOtpSettings, '/api/v1/admin/infrastructure/mail-otp-settings');
    assert.equal(API_ROUTES.admin.infrastructureOtpTokens, '/api/v1/admin/infrastructure/otp-tokens');
    assert.equal(API_ROUTES.admin.infrastructureOtpTokenInvalidate(9), '/api/v1/admin/infrastructure/otp-tokens/9/invalidate');
    assert.equal(API_ROUTES.admin.infrastructureOtpSendReset, '/api/v1/admin/infrastructure/otp-support/send-reset');
    assert.equal(API_ROUTES.admin.infrastructureOtpClearRateLimit, '/api/v1/admin/infrastructure/otp-support/clear-rate-limit');
});

test('API_ROUTES defines all 6 multi-tier UAV PAS capability endpoints', () => {
    assert.equal(API_ROUTES.flightSites.list, '/api/v1/flight-sites');
    assert.equal(API_ROUTES.flightSites.detail(12), '/api/v1/flight-sites/12');
    assert.equal(API_ROUTES.missions.clone(88), '/api/v1/missions/88/clone');
    assert.equal(API_ROUTES.missions.review(88), '/api/v1/missions/88/review');
    assert.equal(API_ROUTES.missions.preflight(88), '/api/v1/missions/88/preflight');
    assert.equal(API_ROUTES.missions.dispatchCandidates(88), '/api/v1/missions/88/dispatch-candidates');
    assert.equal(API_ROUTES.missions.autoAssign(88), '/api/v1/missions/88/auto-assign');
    assert.equal(API_ROUTES.missions.operatorLogbook, '/api/v1/missions/operator-logbook');
    assert.equal(API_ROUTES.admin.slaIntelligence, '/api/v1/admin/sla-intelligence');

    assert.equal(API_ROUTES.adminMarketplace.dispatch, '/api/v1/admin/marketplace/dispatch');
    assert.equal(API_ROUTES.adminMarketplace.dispatchMission(77), '/api/v1/admin/marketplace/dispatch/77');
    assert.equal(API_ROUTES.adminMarketplace.dispatchMissionAuto(77), '/api/v1/admin/marketplace/dispatch/77/auto');
    assert.equal(API_ROUTES.adminMarketplace.stats, '/api/v1/admin/marketplace/stats');

    assert.equal(API_ROUTES.projects.list, '/api/v1/projects');
    assert.equal(API_ROUTES.projects.detail(12), '/api/v1/projects/12');
    assert.equal(API_ROUTES.projects.subscriptions(12), '/api/v1/projects/12/subscriptions');
    assert.equal(API_ROUTES.projects.subscriptionById(12, 34), '/api/v1/projects/12/subscriptions/34');
});
