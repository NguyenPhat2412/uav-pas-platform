import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as ab from '@/lib/experiments/ab-experiments';

test('A/B engine provides deterministic 50/50 sticky bucketing and QA URL overrides', () => {
    assert.deepEqual(Object.keys(ab.AB_EXPERIMENTS).sort(), [
        'hero_trust_strip',
        'in_place_booking_auth',
        'localized_catalog_cards',
        'mobile_compact_filter_drawer',
    ]);

    // Deterministic for the same visitor + experiment
    const v1 = ab.assignVariant('in_place_booking_auth', 'visitor-abc-123');
    const v2 = ab.assignVariant('in_place_booking_auth', 'visitor-abc-123');
    assert.equal(v1, v2);
    assert.ok(v1 === 'control' || v1 === 'treatment');

    // Balanced 50/50 split across 1,000 synthetic visitors
    let treatmentCount = 0;
    for (let i = 0; i < 1000; i += 1) {
        if (ab.assignVariant('in_place_booking_auth', `user-${i}`) === 'treatment') {
            treatmentCount += 1;
        }
    }
    assert.ok(treatmentCount >= 430 && treatmentCount <= 570, `expected balanced ~50/50 split, got ${treatmentCount}/1000`);

    // Explicit URL overrides
    assert.equal(ab.readVariantOverride('?ab_in_place_booking_auth=treatment', 'in_place_booking_auth'), 'treatment');
    assert.equal(ab.readVariantOverride('?ab_in_place_booking_auth=A', 'in_place_booking_auth'), 'control');
    assert.equal(ab.readVariantOverride('?ab_all=B', 'mobile_compact_filter_drawer'), 'treatment');
    assert.equal(ab.readVariantOverride('?foo=bar', 'hero_trust_strip'), null);
    assert.equal(ab.assignVariant('hero_trust_strip', 'visitor-abc-123', 'treatment'), 'treatment');
    assert.equal(ab.assignVariant('hero_trust_strip', 'visitor-abc-123', 'control'), 'control');
});
