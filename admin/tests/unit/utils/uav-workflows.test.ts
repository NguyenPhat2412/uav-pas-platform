import {describe, expect, it} from 'vitest';
import {uavChangeReason, uavControls, uavHistoryReason} from '@/utils/uav-workflows';

describe('utils/uav-workflows', () => {
    it('trims change reasons and computes UAV lifecycle controls per status and permission', () => {
        expect(uavChangeReason('  Thay cánh quạt  ')).toBe('Thay cánh quạt');

        expect(uavControls('AVAILABLE', true)).toEqual({
            maintenance: true,
            recover: false,
            station: true,
            busy: false,
        });
        expect(uavControls('MAINTENANCE', true)).toEqual({
            maintenance: false,
            recover: true,
            station: false,
            busy: false,
        });
        expect(uavControls('ASSIGNED', true)).toEqual({
            maintenance: false,
            recover: true,
            station: false,
            busy: true,
        });
        expect(uavControls('IN_USE', false)).toEqual({
            maintenance: false,
            recover: false,
            station: false,
            busy: true,
        });
    });

    it('formats UAV history reasons for creation, repair orders, station transfers, and raw passthrough', () => {
        expect(uavHistoryReason(undefined)).toBe('');
        expect(uavHistoryReason('Created')).toBe('Tạo UAV');
        expect(uavHistoryReason('Repair order #42 started')).toBe('Bắt đầu phiếu sửa chữa #42');
        expect(uavHistoryReason('Repair order #42 completed')).toBe('Hoàn tất phiếu sửa chữa #42');
        expect(uavHistoryReason('Home station changed: none -> 5')).toBe('Điều chuyển trạm: Chưa gán → #5');
        expect(uavHistoryReason('Home station changed: 2 -> 5')).toBe('Điều chuyển trạm: #2 → #5');
        expect(uavHistoryReason('Manual inspection')).toBe('Manual inspection');
    });
});
