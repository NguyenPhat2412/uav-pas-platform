import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('useSiteInfo, CustomerMissionMarketplaceCard, and trilingual adminPlatform catalogs stay wired', async () => {
    const siteInfoSrc = await readFile(new URL('../../src/hooks/useSiteInfo.ts', import.meta.url), 'utf8');
    for (const key of [
        'marketplace.platform_fee_rate',
        'marketplace.min_payout_vnd',
        'marketplace.max_payout_vnd',
        'marketplace.default_service_radius_km',
        'marketplace.rfq_enabled',
        'marketplace.require_escrow_before_start',
        'billing.invoice_due_days',
    ]) {
        assert.ok(siteInfoSrc.includes(key), `useSiteInfo must parse dynamic setting ${key}`);
    }

    const cardSrc = await readFile(
        new URL('../../src/components/marketplace/escrow/CustomerMissionMarketplaceCard.tsx', import.meta.url),
        'utf8',
    );
    assert.ok(cardSrc.includes('BankTransferDialog'), 'Mission marketplace card must embed 1-click VietQR dialog');

    for (const locale of ['vi', 'en', 'ja']) {
        const catalog = JSON.parse(
            await readFile(new URL(`../../src/messages/sections/adminPlatform/${locale}.json`, import.meta.url), 'utf8'),
        );
        assert.ok(catalog.adminPlatform.settings.groups.MARKETPLACE, `${locale}: MARKETPLACE group label`);
        for (const flat of [
            'billing_invoice_due_days',
            'marketplace_platform_fee_rate',
            'marketplace_min_payout_vnd',
            'marketplace_max_payout_vnd',
            'marketplace_default_service_radius_km',
            'marketplace_rfq_enabled',
            'marketplace_require_escrow_before_start',
        ]) {
            assert.ok(catalog.adminPlatform.settings.labels[flat], `${locale}: missing label ${flat}`);
        }
    }
});
