import assert from 'node:assert/strict';
import {test} from 'vitest';
import {
    ORDER_STATUS_GROUPS,
    formatTrackingLink,
    matchesOrderStatusGroup,
    resolveOrderStatusGroup,
} from '@/utils/order-groups';

test('S1 order-groups: maps backend Mission statuses and statusGroup to 5 Shopee customer tabs', () => {
    assert.deepEqual(ORDER_STATUS_GROUPS, [
        'PENDING',
        'SCHEDULED',
        'IN_FLIGHT',
        'DELIVERED',
        'TO_REVIEW',
    ]);

    assert.equal(resolveOrderStatusGroup({status: 'DRAFT'}), 'PENDING');
    assert.equal(resolveOrderStatusGroup({status: 'PENDING_DISPATCH'}), 'PENDING');
    assert.equal(resolveOrderStatusGroup({status: 'PENDING_PROVIDER'}), 'PENDING');
    assert.equal(resolveOrderStatusGroup({status: 'ACCEPTED'}), 'SCHEDULED');
    assert.equal(resolveOrderStatusGroup({status: 'READY'}), 'SCHEDULED');
    assert.equal(resolveOrderStatusGroup({status: 'IN_PROGRESS'}), 'IN_FLIGHT');
    assert.equal(resolveOrderStatusGroup({status: 'IN_FLIGHT'}), 'IN_FLIGHT');
    assert.equal(resolveOrderStatusGroup({status: 'DELIVERED', reviewed: false}), 'TO_REVIEW');
    assert.equal(resolveOrderStatusGroup({status: 'COMPLETED'}), 'TO_REVIEW');
    assert.equal(resolveOrderStatusGroup({status: 'DELIVERED', reviewed: true}), 'DELIVERED');
    assert.equal(resolveOrderStatusGroup({status: 'REVIEWED', reviewed: true}), 'DELIVERED');
    assert.equal(resolveOrderStatusGroup({status: 'CANCELLED'}), null);

    assert.equal(matchesOrderStatusGroup({status: 'DELIVERED', reviewed: false}, 'TO_REVIEW'), true);
    assert.equal(matchesOrderStatusGroup({status: 'DELIVERED', reviewed: false}, 'DELIVERED'), false);
    assert.equal(matchesOrderStatusGroup({status: 'DELIVERED', reviewed: true}, 'TO_REVIEW'), false);
    assert.equal(matchesOrderStatusGroup({status: 'DELIVERED', reviewed: true}, 'DELIVERED'), true);
});

test('S1 formatTrackingLink: safely formats S0 OrderTrackingResponse.Link record, numbers, and strings', () => {
    assert.equal(
        formatTrackingLink({sent: 100, delivered: 98, lost: 2, lossPct: 2.2, averageLatencyMs: 18}),
        '98%',
    );
    assert.equal(formatTrackingLink(95.6), '96%');
    assert.equal(formatTrackingLink('4G LTE'), '4G LTE');
    assert.equal(formatTrackingLink(null), '—');
    assert.equal(formatTrackingLink(undefined), '—');
});

test('order-groups: ALL group, explicit statusGroup override, unknown status, and empty/object link fallbacks', () => {
    assert.equal(resolveOrderStatusGroup({status: 'DRAFT', statusGroup: 'PENDING'}), 'PENDING');
    assert.equal(resolveOrderStatusGroup({status: 'CANCELLED'}), null);
    assert.equal(resolveOrderStatusGroup({status: 'FAILED'}), null);
    assert.equal(matchesOrderStatusGroup({status: 'CANCELLED'}, 'ALL'), true);
    assert.equal(matchesOrderStatusGroup({status: 'IN_PROGRESS'}, 'IN_FLIGHT'), true);
    assert.equal(matchesOrderStatusGroup({status: 'IN_PROGRESS'}, 'PENDING'), false);
    assert.equal(formatTrackingLink('   '), '—');
    assert.equal(formatTrackingLink({lossPct: 120}), '0%');
    assert.equal(formatTrackingLink({other: 1}), '—');
});
