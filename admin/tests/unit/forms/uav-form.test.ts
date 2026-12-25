import {describe, expect, it} from 'vitest';
import {
    canAssignUavToStation,
    canSubmitUavCreate,
    canSubmitUavLifecycleReason,
    createUavLifecycleConfirmation,
    emptyUavCreateDraft,
    toUavCreatePayload,
    toUavLifecyclePayload,
    toUavStationAssignPayload,
    uavFieldErrors,
} from '@/forms/uav-form';

describe('forms/uav-form', () => {
    it('validates and trims UAV creation draft and extracts field errors', () => {
        const empty = emptyUavCreateDraft();
        expect(canSubmitUavCreate(empty)).toBe(false);

        const draft = {model: ' M350 RTK ', serialNumber: ' SN-001 ', manufacturer: ' DJI ', registrationNumber: ' VN-01 ', maxTakeoffWeightKg: ' 9,2 '};
        expect(canSubmitUavCreate(draft)).toBe(true);
        expect(toUavCreatePayload(draft)).toEqual({model: 'M350 RTK', serialNumber: 'SN-001', manufacturer: 'DJI', registrationNumber: 'VN-01', maxTakeoffWeightKg: 9.2});
        expect(uavFieldErrors({fields: {serialNumber: 'Trùng serial'}})).toEqual({serialNumber: 'Trùng serial'});
        expect(uavFieldErrors(null)).toBeNull();
    });

    it('builds lifecycle confirmation payloads and validates active target station assignment', () => {
        const conf = createUavLifecycleConfirmation('maintenance', 'AVAILABLE');
        expect(canSubmitUavLifecycleReason('  ')).toBe(false);
        expect(canSubmitUavLifecycleReason('Kiểm tra động cơ')).toBe(true);
        expect(toUavLifecyclePayload(7, conf, 'Kiểm tra')).toEqual({
            id: 7,
            reason: 'Kiểm tra',
            expectedStatus: 'AVAILABLE',
        });

        const stations = [
            {id: 1, status: 'ACTIVE' as const},
            {id: 2, status: 'INACTIVE' as const},
        ];
        expect(canAssignUavToStation('1', undefined, stations)).toBe(true);
        expect(canAssignUavToStation('1', 1, stations)).toBe(false); // same station
        expect(canAssignUavToStation('2', 1, stations)).toBe(false); // inactive station
        expect(canAssignUavToStation('0', 1, stations)).toBe(false);
        expect(canAssignUavToStation('abc', 1, stations)).toBe(false);
        expect(toUavStationAssignPayload(7, '1')).toEqual({id: 7, stationId: 1});
    });
});
