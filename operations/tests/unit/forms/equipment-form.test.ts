import {describe, expect, it} from 'vitest';
import {
    canSubmitEquipmentCreate,
    canSubmitInventoryMovement,
    emptyEquipmentCreateDraft,
    emptyInventoryMovementDraft,
    equipmentFieldErrors,
    toEquipmentCreatePayload,
    toInventoryMovementPayload,
} from '@/forms/equipment-form';

describe('forms/equipment-form', () => {
    it('validates and normalizes equipment creation draft, omitting invalid/zero stationId and empty serialNumber', () => {
        const empty = emptyEquipmentCreateDraft();
        expect(canSubmitEquipmentCreate(empty)).toBe(false);
        expect(canSubmitEquipmentCreate({...empty, name: '  TB65 Battery  '})).toBe(true);

        expect(toEquipmentCreatePayload({
            name: '  TB65 Battery  ',
            type: 'BATTERY',
            serialNumber: '   ',
            stationId: '0',
        })).toEqual({
            name: 'TB65 Battery',
            type: 'BATTERY',
            serialNumber: undefined,
            stationId: undefined,
        });

        expect(toEquipmentCreatePayload({
            name: 'LiDAR L2',
            type: 'SENSOR',
            serialNumber: '  SN-L2-01  ',
            stationId: '5',
        })).toEqual({
            name: 'LiDAR L2',
            type: 'SENSOR',
            serialNumber: 'SN-L2-01',
            stationId: 5,
        });
    });

    it('requires destination stationId only for transfer movements and extracts backend field errors', () => {
        const move = emptyInventoryMovementDraft();
        expect(canSubmitInventoryMovement(move)).toBe(false);
        expect(canSubmitInventoryMovement({...move, id: '10', quantity: '3'})).toBe(true);
        expect(canSubmitInventoryMovement({...move, id: '10', action: 'transfer', quantity: '2', stationId: ''})).toBe(false);
        expect(canSubmitInventoryMovement({...move, id: '10', action: 'transfer', quantity: '2', stationId: '4'})).toBe(true);

        expect(toInventoryMovementPayload({
            id: '10',
            action: 'transfer',
            quantity: '2',
            note: '  Chuyển trạm  ',
            stationId: '4',
        }, 'req-123')).toEqual({
            id: 10,
            action: 'transfer',
            quantity: 2,
            note: 'Chuyển trạm',
            stationId: 4,
            requestId: 'req-123',
        });

        expect(equipmentFieldErrors(null)).toBeNull();
        expect(equipmentFieldErrors({fields: {quantity: 'Vượt tồn kho'}})).toEqual({quantity: 'Vượt tồn kho'});
    });
});
