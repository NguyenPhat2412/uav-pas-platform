import assert from 'node:assert/strict';
import {test} from 'vitest';
import {
    classifySellerOrderTab,
    extractActionableError,
    formatProviderConflictError,
    formatVndCompact,
    inferMissionTypeFromServiceCode,
    listingFormFromTemplate,
    normalizeUavStatusCardKey,
    sanitizeEntityName,
    sanitizeMarketplaceText,
} from '@/forms/marketplace-forms';
import mockVi from '@/messages/sections/opsMarketplace/vi.json';

test('S3 marketplace form helpers classify order tabs, UAV/pilot status cards, and illustrative VND prices accurately', () => {
    assert.equal(
        sanitizeMarketplaceText('Khảo sát RTK (minh hoạ)'),
        'Khảo sát GNSS',
    );
    assert.equal(
        sanitizeEntityName('Ghi hình trên không 4K — minh hoạ'),
        'Ghi hình trên không 4K',
    );
    assert.equal(
        sanitizeEntityName('Đội bay Miền Bắc – minh họa'),
        'Đội bay Miền Bắc',
    );

    const lookupVi = key =>
        key.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), mockVi) ?? key;

    for (const code of [
        'UAV_TIME_CONFLICT',
        'OPERATOR_TIME_CONFLICT',
        'UAV_IN_USE',
        'NO_UAV_AVAILABLE',
    ]) {
        const msg = formatProviderConflictError({code, message: 'HTTP 409'}, lookupVi);
        assert.equal(msg, lookupVi(`opsMarketplace.orders.conflicts.${code}`));
        assert.ok(msg.length > 10);
    }

    assert.equal(
        classifySellerOrderTab({id: 1, status: 'CONFIRMED', providerResponseStatus: 'PENDING_PROVIDER'}),
        'PENDING_ACCEPT',
    );
    assert.equal(
        classifySellerOrderTab({id: 2, status: 'PENDING_CONFIRMATION', providerResponseStatus: null}),
        'PENDING_ACCEPT',
    );
    assert.equal(
        classifySellerOrderTab({id: 3, status: 'READY', providerResponseStatus: 'ACCEPTED'}),
        'WAITING_FLIGHT',
    );
    assert.equal(
        classifySellerOrderTab({id: 4, status: 'IN_PROGRESS', providerResponseStatus: 'ACCEPTED'}),
        'IN_FLIGHT',
    );
    assert.equal(
        classifySellerOrderTab({id: 5, status: 'COMPLETED', providerResponseStatus: 'ACCEPTED'}),
        'DELIVERED',
    );
    assert.equal(
        classifySellerOrderTab({id: 6, status: 'CONFIRMED', providerResponseStatus: 'DECLINED'}),
        'DELIVERED',
    );

    assert.equal(normalizeUavStatusCardKey('AVAILABLE'), 'READY');
    assert.equal(normalizeUavStatusCardKey('IN_USE'), 'FLYING');
    assert.equal(normalizeUavStatusCardKey('IN_FLIGHT'), 'FLYING');
    assert.equal(normalizeUavStatusCardKey('MAINTENANCE'), 'MAINTENANCE');
    assert.equal(normalizeUavStatusCardKey('OFF_DUTY'), 'MAINTENANCE');

    assert.match(formatVndCompact(1500000), /1\.500\.000\s*₫/);
    assert.equal(formatVndCompact(null), '0 ₫');

    assert.equal(
        extractActionableError({fields: {province: 'Thiếu tỉnh', title: 'Thiếu tên'}}, 'fallback'),
        'Thiếu tỉnh · Thiếu tên',
    );
    assert.equal(inferMissionTypeFromServiceCode('LIDAR_DATA_SURVEY'), 'DATA_COLLECTION');
    assert.equal(inferMissionTypeFromServiceCode('AERIAL_VIDEO_4K'), 'AERIAL_RECORDING');

    const tplForm = listingFormFromTemplate(
        {
            id: 9,
            code: 'LIDAR_MAP',
            name: 'Khảo sát bản đồ 3D',
            description: 'Bàn giao đám mây điểm',
            active: true,
            defaultDurationMinutes: 60,
            sensors: ['LiDAR', 'RGB'],
            deliveryHours: 36,
        },
        'Đà Nẵng',
        120,
    );
    assert.equal(tplForm.categoryServiceId, 9);
    assert.equal(tplForm.province, 'Đà Nẵng');
    assert.equal(tplForm.serviceRadiusKm, 120);
    assert.equal(tplForm.deliverySlaHours, 36);
});
