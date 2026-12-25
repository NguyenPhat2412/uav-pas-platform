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
        expect(canSubmitUavCreate({model: 'M350', serialNumber: 'SN-1', manufacturer: 'DJI', registrationNumber: 'VN-01', maxTakeoffWeightKg: '9.2'})).toBe(true);
        expect(canSubmitUavCreate({model: 'M350', serialNumber: 'SN-1', manufacturer: 'DJI', registrationNumber: 'VN-01', maxTakeoffWeightKg: '0'})).toBe(false);
        expect(toUavCreatePayload({model: ' M350 ', serialNumber: ' SN-1 ', manufacturer: ' DJI ', registrationNumber: ' VN-01 ', maxTakeoffWeightKg: ' 9,2 '})).toEqual({
            model: 'M350',
            serialNumber: 'SN-1',
            manufacturer: 'DJI',
            registrationNumber: 'VN-01', maxTakeoffWeightKg: 9.2,
        });
        expect(uavFieldErrors(null)).toBeNull();
        expect(uavFieldErrors({fields: {serialNumber: 'Trùng serial'}})).toEqual({serialNumber: 'Trùng serial'});
    });

    it('validates lifecycle confirmation payloads and station assignment rules (only ACTIVE different station)', () => {
        const conf = createUavLifecycleConfirmation('maintenance', 'AVAILABLE');
        expect(canSubmitUavLifecycleReason('   ')).toBe(false);
        expect(canSubmitUavLifecycleReason('Thay pin')).toBe(true);
        expect(toUavLifecyclePayload(7, conf, 'Thay pin')).toEqual({
            id: 7,
            reason: 'Thay pin',
            expectedStatus: 'AVAILABLE',
        });

        const stations = [
            {id: 1, status: 'ACTIVE'},
            {id: 2, status: 'INACTIVE'},
            {id: 3, status: 'ACTIVE'},
        ];
        expect(canAssignUavToStation('1', 1, stations)).toBe(false); // same station
        expect(canAssignUavToStation('2', 1, stations)).toBe(false); // inactive station
        expect(canAssignUavToStation('0', 1, stations)).toBe(false); // invalid id
        expect(canAssignUavToStation('3', 1, stations)).toBe(true);
        expect(toUavStationAssignPayload(7, '3')).toEqual({id: 7, stationId: 3});
    });
});
