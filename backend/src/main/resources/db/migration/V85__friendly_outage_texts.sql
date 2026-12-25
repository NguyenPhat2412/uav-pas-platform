-- Outage and server-error texts no longer show codes such as "500"; they say the system is being upgraded.
-- Stored texts override the ones shipped with the apps, so drop the old wording that nobody edited:
-- the startup seeder writes the new one (removed keys simply disappear).
DELETE FROM ui_translations
WHERE updated_by = 'SYSTEM'
  AND translation_key IN (
      'errorPage.maintenanceBadge',
      'errorPage.maintenanceDetail',
      'errorPage.maintenancePill',
      'errorPage.maintenanceTitle',
      'errorPage.offlineDetail',
      'errorPage.offlineTitle',
      'errorPage.serverBadge',
      'errorPage.serverDetail',
      'errorPage.serverPill',
      'errorPage.serverTitle',
      'errors.serverError',
      'mobile.status.networkLostDetail',
      'mobile.status.networkLostTitle',
      'mobile.status.offlineHint',
      'mobile.status.offlineTitle',
      'opsShared.query.networkError',
      'opsShared.query.networkErrorTitle',
      'opsShared.query.serverError',
      'opsShared.query.serverErrorTitle',
      'opsShared.routes.customer.notFoundTitle');
