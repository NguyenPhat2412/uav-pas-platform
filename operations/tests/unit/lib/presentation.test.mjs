import assert from 'node:assert/strict';
import {test} from 'vitest';
import {auditDetail, displayLabel, eventNote, eventTitle} from '@/lib/presentation';

test('maintenance audit translates generated records and retains exact VND amount and unknown text', () => {
    assert.equal(displayLabel('REPAIR_ORDER'), 'Phiếu sửa chữa');
    assert.equal(displayLabel('MAINTENANCE_SCHEDULE'), 'Lịch bảo trì');
    assert.equal(auditDetail('MATERIALS_UPDATED lines=2 totalVND=1000000000000000'), 'Cập nhật 2 dòng vật tư · Tổng 1.000.000.000.000.000 ₫');
    assert.equal(auditDetail('ADVANCED order=42'), 'Cập nhật kỳ bảo trì tiếp theo sau phiếu #42');
    assert.equal(auditDetail('Ghi chú do người dùng nhập'), 'Ghi chú do người dùng nhập');
});

test('redispatch timeline shows Vietnamese action and preserves the supplied reason', () => {
    assert.equal(eventTitle({eventType: 'UAV_REPLACED'}), 'Thay UAV');
    assert.equal(eventTitle({eventType: 'UAV_UNASSIGNED'}), 'Gỡ UAV khỏi nhiệm vụ');
    for (const eventType of ['UAV_REPLACED', 'UAV_UNASSIGNED']) assert.equal(eventNote({
        eventType,
        description: 'UAV-A → UAV-B. Lý do: kiểm tra pin.'
    }), 'UAV-A → UAV-B. Lý do: kiểm tra pin.');
});

test('resource redispatch timeline retains meaningful Vietnamese actions and authored reasons', () => {
    for (const [eventType, title] of Object.entries({
        OPERATOR_REPLACED: 'Thay người vận hành',
        OPERATOR_UNASSIGNED: 'Gỡ người vận hành',
        STATION_REPLACED: 'Đổi trạm',
        STATION_UNASSIGNED: 'Gỡ trạm',
        EQUIPMENT_CHANGED: 'Đổi thiết bị hoặc số lượng',
        EQUIPMENT_RELEASED: 'Hoàn trả thiết bị'
    })) {
        assert.equal(eventTitle({eventType}), title);
        assert.equal(eventNote({
            eventType,
            description: 'Cần điều phối lại ca vận hành.'
        }), 'Cần điều phối lại ca vận hành.');
    }
});

test('known codes are translated; unknown data and operator reasons are preserved', () => {
    assert.equal(displayLabel('COMPLETED'), 'Hoàn tất');
    assert.equal(displayLabel('STOCK_IN'), 'Nhập kho');
    assert.equal(auditDetail('STATION:DN-01'), 'Trạm: DN-01');
    assert.equal(auditDetail('document/report.txt'), 'document/report.txt');
    assert.equal(displayLabel('AREA_INSPECTION'), 'Khảo sát khu vực');
    assert.equal(displayLabel('new-backend-value'), 'new-backend-value');
    assert.equal(eventTitle({eventType: 'STATUS_CHANGED', newStatus: 'READY'}), 'Sẵn sàng');
    assert.equal(eventNote({
        eventType: 'OPERATOR_CONFLICT',
        description: 'Gió lớn, cần đổi lịch'
    }), 'Gió lớn, cần đổi lịch');
    assert.equal(eventNote({eventType: 'CREATED', description: 'Mission created'}), undefined);
});

test('profile audit renders approved field names in Vietnamese and preserves unrelated notes', () => {
    assert.equal(displayLabel('USER_PROFILE'), 'Hồ sơ cá nhân');
    assert.equal(auditDetail('Updated fields: fullName, phoneNumber'), 'Cập nhật hồ sơ: họ tên, số điện thoại');
    assert.equal(auditDetail('Updated fields: phoneNumber'), 'Cập nhật hồ sơ: số điện thoại');
    assert.equal(auditDetail('Updated fields: unknown'), 'Updated fields: unknown');
});
