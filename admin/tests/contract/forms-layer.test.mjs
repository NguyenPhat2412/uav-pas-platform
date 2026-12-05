import {existsSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const resolvePortalUrl = p => {
    for (const prefix of ['../../', '../../../customer/', '../../../operations/']) {
        const u = new URL(`${prefix}${p}`, import.meta.url);
        if (existsSync(u)) return u;
    }
    return new URL(`../../${p}`, import.meta.url);
};
const readSource = path => readFile(resolvePortalUrl(path), 'utf8');

const hasSiblingPortals =
    existsSync(new URL('../../../customer/package.json', import.meta.url)) &&
    existsSync(new URL('../../../operations/package.json', import.meta.url));

test('components delegate duplicate regex/range/URL validation to backend and wire src/forms/*', async () => {
    const adminSettings = await readSource('src/components/settings/AdminSettingsPanel.tsx');
    assert.doesNotMatch(adminSettings, /function\s+clientCheck\b/);
    assert.match(adminSettings, /@\/forms\/settings-form/);

    const trainingLessons = await readSource('src/components/training/editor/TrainingCourseLessonsPanel.tsx');
    assert.doesNotMatch(trainingLessons, /isSupportedVideoLink|isSupportedDocumentLink/);
    assert.match(trainingLessons, /@\/forms\/training-form/);

    const weatherSettings = await readSource('src/components/weather/WeatherProviderSettingsSection.tsx');
    assert.doesNotMatch(weatherSettings, />\s*120/);
    assert.match(weatherSettings, /@\/forms\/weather-provider-form/);

    for (const [componentPath, formImport] of [
        ['src/components/assistant/console/AssistantSettingsSection.tsx', '@/forms/assistant-settings-form'],
        ['src/components/auth/modal/AuthModalPopup.tsx', '@/forms/auth-form'],
        ['src/components/profile/PasswordChangeCard.tsx', '@/forms/profile-form'],
        ['src/components/user/Users.tsx', '@/forms/user-form'],
        ...(hasSiblingPortals ? [['src/components/mission/operations/OperationsMissionDetail.tsx', '@/forms/operations-mission-form']] : []),
        ['src/components/uav/UavPanel.tsx', '@/forms/uav-form'],
        ['src/components/station/StationPanel.tsx', '@/forms/station-form'],
        ['src/components/inventory/EquipmentPanel.tsx', '@/forms/equipment-form'],
        ['src/components/maintenance/OrderCreate.tsx', '@/forms/maintenance-form'],
        ['src/components/billing/plans/AdminPlansManager.tsx', '@/forms/billing-form'],
        ['src/components/billing/invoices/AdminInvoiceDialogs.tsx', '@/forms/billing-form'],
        ['src/components/billing/reconciliation/PaymentGatewaySettingsSection.tsx', '@/forms/payment-gateway-form'],
        ['src/components/billing/plans/AdminBillingPanel.tsx', '@/forms/billing-form'],
        ['src/components/catalog/AdminServicesPanel.tsx', '@/forms/service-offering-form'],
        ...(hasSiblingPortals ? [['src/components/marketing/ContactQuickForm.tsx', '@/forms/contact-form']] : []),
        ['src/components/webhook/WebhookSubscriptions.tsx', '@/forms/webhook-form'],
        ['src/components/devicekey/AdminDeviceKeysPanel.tsx', '@/forms/device-key-form'],
        ['src/components/notification/inbox/AdminNotificationsPanel.tsx', '@/forms/notification-form'],
        ['src/components/storage/pool/GoogleDriveNodeModal.tsx', '@/forms/storage-pool-form'],
        ['src/components/storage/pool/StoragePolicyFormSection.tsx', '@/forms/storage-pool-form'],
        ['src/components/storage/pool/StorageR2MigrationCard.tsx', '@/forms/storage-pool-form'],
        ['src/components/marketplace/AdminMarketplaceProviders.tsx', '@/forms/admin-marketplace-form'],
        ['src/components/marketplace/AdminMarketplaceListings.tsx', '@/forms/admin-marketplace-form'],
        ['src/components/marketplace/AdminMarketplacePayouts.tsx', '@/forms/admin-marketplace-form'],
    ]) {
        const componentSource = await readSource(componentPath);
        assert.match(componentSource, new RegExp(formImport.replaceAll('/', '\\/')), componentPath);
    }
});
