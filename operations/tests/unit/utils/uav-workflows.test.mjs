import assert from 'node:assert/strict';
import {test} from 'vitest';
import {uavControls, uavHistoryReason} from '@/utils/uav-workflows';

test('neutral repair history is translated without rewriting user-authored text', () => {
    assert.equal(uavHistoryReason('Repair order #42 started'), 'Bắt đầu phiếu sửa chữa #42');
    assert.equal(uavHistoryReason('Repair order #42 completed'), 'Hoàn tất phiếu sửa chữa #42');
    assert.equal(uavHistoryReason('Đã kiểm tra động cơ'), 'Đã kiểm tra động cơ');
});

test('maintenance and transfer affordances exclude mission-owned and unknown UAV states', () => {
    for (const status of ['AVAILABLE', 'INACTIVE', 'MAINTENANCE', 'ASSIGNED', 'IN_USE', 'UNKNOWN']) {
        const controls = uavControls(status, true);
        assert.equal(controls.maintenance, ['AVAILABLE', 'INACTIVE'].includes(status));
        assert.equal(controls.recover, ['MAINTENANCE', 'ASSIGNED'].includes(status));
        assert.equal(controls.station, status === 'AVAILABLE');
        assert.equal(controls.busy, ['ASSIGNED', 'IN_USE'].includes(status));
        const denied = uavControls(status, false);
        assert.deepEqual([denied.maintenance, denied.recover, denied.station], [false, false, false]);
    }
});

test('UAV history translates generated messages while retaining authored reasons', () => {
    assert.equal(uavHistoryReason('Created'), 'Tạo UAV');
    assert.equal(uavHistoryReason('Home station changed: none -> 12'), 'Điều chuyển trạm: Chưa gán → #12');
    assert.equal(uavHistoryReason('Home station changed: 10 -> 12'), 'Điều chuyển trạm: #10 → #12');
    assert.equal(uavHistoryReason('Đã kiểm tra cánh quạt.'), 'Đã kiểm tra cánh quạt.');
    assert.equal(uavHistoryReason('Engine checked by technician'), 'Engine checked by technician');
});
