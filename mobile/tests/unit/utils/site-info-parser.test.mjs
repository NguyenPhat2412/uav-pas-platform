import assert from 'node:assert/strict';
import {test} from 'vitest';
import {parseBoolSetting, parseNumberSetting, parseSiteInfo} from '@/utils/site-info-parser';

test('mobile marketplace: dynamic site-info parser resolves defaults and numeric/boolean overrides', () => {
    const defaults = parseSiteInfo(null);
    assert.equal(defaults.platformFeeRate, 0.1);
    assert.equal(defaults.minPayoutVnd, 100_000);
    assert.equal(defaults.defaultServiceRadiusKm, 100);
    assert.equal(defaults.rfqEnabled, false);
    assert.equal(defaults.invoiceDueDays, 7);
    const parsed = parseSiteInfo({
        settings: {
            'marketplace.platform_fee_rate': '0.12',
            'marketplace.min_payout_vnd': '1000000',
            'marketplace.max_payout_vnd': '250000000',
            'marketplace.default_service_radius_km': '120',
            'marketplace.rfq_enabled': 'false',
            'marketplace.require_escrow_before_start': 'true',
            'billing.invoice_due_days': '5',
        },
    });
    assert.equal(parsed.platformFeeRate, 0.12);
    assert.equal(parsed.minPayoutVnd, 1_000_000);
    assert.equal(parsed.maxPayoutVnd, 250_000_000);
    assert.equal(parsed.defaultServiceRadiusKm, 120);
    assert.equal(parsed.rfqEnabled, false);
    assert.equal(parsed.requireEscrowBeforeStart, true);
    assert.equal(parsed.invoiceDueDays, 5);
});

test('site-info-parser: rejects NaN, out-of-range numbers, and unknown boolean literals', () => {
    assert.equal(parseNumberSetting('abc', 10, 0, 100), 10);
    assert.equal(parseNumberSetting('-5', 10, 0, 100), 10);
    assert.equal(parseNumberSetting('500', 10, 0, 100), 10);
    assert.equal(parseNumberSetting('0', 10, 0, 100), 0);
    assert.equal(parseBoolSetting('maybe', true), true);
    assert.equal(parseBoolSetting('  ', false), false);
});
