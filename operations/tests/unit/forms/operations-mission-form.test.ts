import {describe, expect, it} from 'vitest';
import {
    canSubmitMissionConfirmation,
    canSubmitResourceRedispatch,
    canSubmitUavRedispatch,
    isValidEquipmentQuantity,
    operationsMissionNotice,
    redispatchAvailableQuantity,
} from '@/forms/operations-mission-form';

describe('forms/operations-mission-form', () => {
    it('maps 403, known mission error codes, field messages, HTTP error text, and fallback notice keys', () => {
        expect(operationsMissionNotice({status: 403}, 'fb')).toEqual({key: 'opsMissions.detail.errors.forbidden'});
        expect(operationsMissionNotice({code: 'UAV_TIME_CONFLICT'}, 'fb')).toEqual({key: 'opsMissions.apiErrors.UAV_TIME_CONFLICT'});
        expect(operationsMissionNotice({message: 'MISSION_WEATHER_UNSAFE'}, 'fb')).toEqual({key: 'opsMissions.apiErrors.MISSION_WEATHER_UNSAFE'});
        expect(operationsMissionNotice({fields: {a: 'Lỗi 1', b: 'Lỗi 1', c: 'Lỗi 2'}}, 'fb')).toEqual({text: 'Lỗi 1 Lỗi 2'});
        expect(operationsMissionNotice({status: 400, message: 'Lý do quá dài'}, 'fb')).toEqual({text: 'Lý do quá dài'});
        expect(operationsMissionNotice({status: 400, message: 'UNKNOWN_ENUM'}, 'fb')).toEqual({key: 'fb'});
        expect(operationsMissionNotice(null, 'fb')).toEqual({key: 'fb'});
    });

    it('enforces confirmation and UAV redispatch rules', () => {
        expect(canSubmitMissionConfirmation('confirm', '', '', false)).toBe(true);
        expect(canSubmitMissionConfirmation('reject', '  ', '', true)).toBe(false);
        expect(canSubmitMissionConfirmation('fail', 'Motor error', '', false)).toBe(true);
        expect(canSubmitMissionConfirmation('complete', 'Done', '', true)).toBe(false);
        expect(canSubmitMissionConfirmation('complete', 'Done', 'Good', false)).toBe(false);
        expect(canSubmitMissionConfirmation('complete', 'Done', 'Good', true)).toBe(true);

        expect(canSubmitUavRedispatch('unassignUav', '', '', [])).toBe(false);
        expect(canSubmitUavRedispatch('unassignUav', 'Bảo trì', '', [])).toBe(true);
        expect(canSubmitUavRedispatch('replaceUav', 'Đổi UAV', '9', [8, 10])).toBe(false);
        expect(canSubmitUavRedispatch('replaceUav', 'Đổi UAV', '8', [8, 10])).toBe(true);
    });

    it('validates equipment quantity, adds currently held quantity on same item, and guards stale version / conflict redispatch', () => {
        expect(isValidEquipmentQuantity('0', 5)).toBe(false);
        expect(isValidEquipmentQuantity('1.5', 5)).toBe(false);
        expect(isValidEquipmentQuantity('6', 5)).toBe(false);
        expect(isValidEquipmentQuantity('5', 5)).toBe(true);

        const eqForm = {kind: 'equipment' as const, version: 3, oldEquipmentId: 7, oldQuantity: 2, reservationId: 1};
        expect(redispatchAvailableQuantity(undefined, eqForm)).toBe(0);
        expect(redispatchAvailableQuantity({id: 7, availableQuantity: 3}, eqForm)).toBe(5);
        expect(redispatchAvailableQuantity({id: 8, availableQuantity: 3}, eqForm)).toBe(3);

        const base = {
            disabled: false,
            form: eqForm,
            snapshotVersion: 3,
            reason: 'Đổi số lượng',
            replacement: '7',
            candidateIds: [7, 8],
            quantity: '4',
            maxAvailable: 5,
            schedule: 'available' as const,
        };
        expect(canSubmitResourceRedispatch(base)).toBe(true);
        // Stale snapshot version blocks submission
        expect(canSubmitResourceRedispatch({...base, snapshotVersion: 4})).toBe(false);
        // No-op equipment change (same item + same quantity) blocked
        expect(canSubmitResourceRedispatch({...base, quantity: '2'})).toBe(false);
        // Quantity exceeding maxAvailable blocked
        expect(canSubmitResourceRedispatch({...base, quantity: '6'})).toBe(false);
        // Operator redispatch requires schedule === 'available'
        expect(canSubmitResourceRedispatch({
            ...base,
            form: {kind: 'operator', version: 3},
            replacement: '8',
            schedule: 'conflict',
        })).toBe(false);
        expect(canSubmitResourceRedispatch({
            ...base,
            form: {kind: 'operator', version: 3},
            replacement: '8',
            schedule: 'available',
        })).toBe(true);
    });
});
