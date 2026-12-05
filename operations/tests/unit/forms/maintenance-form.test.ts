import {describe, expect, it} from 'vitest';
import {
    canSubmitMaintenanceOrder,
    canSubmitMaintenanceSchedule,
    canSubmitOrderConfirmation,
    createMaintenanceOrderDraft,
    createMaintenanceScheduleDraft,
    emptyMaterialRowDraft,
    emptyOrderConfirmationDraft,
    maintenanceBusinessToday,
    maintenanceFieldErrors,
    toEditOrderFields,
    toMaintenanceOrderPayload,
    toMaintenanceSchedulePayload,
    toMaterialRowsDraft,
    toMaterialRowsPayload,
} from '@/forms/maintenance-form';

describe('forms/maintenance-form', () => {
    it('computes maintenanceBusinessToday in Asia/Ho_Chi_Minh timezone and initializes order/schedule drafts', () => {
        expect(maintenanceBusinessToday(new Date('2026-07-01T18:00:00Z'))).toBe('2026-07-02');

        const fromSchedule = createMaintenanceOrderDraft('9', {uavId: 12, title: 'Bảo dưỡng pin', nextDueDate: '2026-08-01'}, '2026-07-01');
        expect(fromSchedule).toEqual({
            uavId: '12',
            fields: {title: 'Bảo dưỡng pin', description: '', plannedDate: '2026-08-01', technicianName: ''},
        });

        const freshOrder = createMaintenanceOrderDraft('9', undefined, '2026-07-01');
        expect(freshOrder.uavId).toBe('9');
        expect(freshOrder.fields.plannedDate).toBe('2026-07-01');

        expect(toEditOrderFields({
            title: 'Thay cánh',
            description: null,
            plannedDate: '2026-07-10',
            technicianName: 'An',
        })).toEqual({title: 'Thay cánh', description: '', plannedDate: '2026-07-10', technicianName: 'An'});
    });

    it('enforces required fields for orders, schedules, and order confirmations (start vs complete vs cancel)', () => {
        expect(canSubmitMaintenanceOrder('9', {title: 'Pin', description: '', plannedDate: '2026-07-01', technicianName: 'An'})).toBe(true);
        expect(canSubmitMaintenanceOrder('', {title: 'Pin', description: '', plannedDate: '2026-07-01', technicianName: 'An'})).toBe(false);
        expect(toMaintenanceOrderPayload({title: ' Pin ', description: ' Chi tiết ', plannedDate: '', technicianName: ' An '})).toEqual({
            title: 'Pin', description: 'Chi tiết', plannedDate: null, technicianName: 'An',
        });

        const emptyConf = emptyOrderConfirmationDraft();
        expect(canSubmitOrderConfirmation('start', emptyConf)).toBe(true);
        expect(canSubmitOrderConfirmation('cancel', emptyConf)).toBe(false);
        expect(canSubmitOrderConfirmation('cancel', {note: 'Thiếu phụ tùng', passed: false})).toBe(true);
        expect(canSubmitOrderConfirmation('complete', {note: 'Đạt', passed: false})).toBe(false);
        expect(canSubmitOrderConfirmation('complete', {note: 'Đạt', passed: true})).toBe(true);

        const schedDraft = createMaintenanceScheduleDraft('5', undefined, '2026-07-01');
        expect(schedDraft.fields.intervalDays).toBe('30');
        expect(canSubmitMaintenanceSchedule('5', {...schedDraft.fields, title: 'Định kỳ'})).toBe(true);
        expect(canSubmitMaintenanceSchedule('5', schedDraft.fields)).toBe(false);
        expect(toMaintenanceSchedulePayload({title: ' Định kỳ ', intervalDays: ' ', nextDueDate: ''})).toEqual({
            title: 'Định kỳ', intervalDays: null, nextDueDate: null,
        });
        expect(toMaintenanceSchedulePayload({title: ' Định kỳ ', intervalDays: '45', nextDueDate: '2026-08-01'})).toEqual({
            title: 'Định kỳ', intervalDays: 45, nextDueDate: '2026-08-01',
        });
    });

    it('normalizes material rows and extracts backend field errors', () => {
        expect(emptyMaterialRowDraft()).toEqual({name: '', unit: '', quantity: '1', unitPrice: '0'});
        const rows = toMaterialRowsDraft({
            materials: [{id: 1, name: 'Cánh', unit: 'bộ', quantity: '2', unitPrice: '150000', lineTotal: '300000'}],
        });
        expect(rows).toEqual([{name: 'Cánh', unit: 'bộ', quantity: '2', unitPrice: '150000'}]);
        expect(toMaterialRowsPayload([{name: ' Pin ', unit: ' cái ', quantity: ' 1.5 ', unitPrice: ' 500000 '}])).toEqual([
            {name: 'Pin', unit: 'cái', quantity: '1.5', unitPrice: '500000'},
        ]);
        expect(maintenanceFieldErrors(null)).toBeNull();
        expect(maintenanceFieldErrors({fields: {plannedDate: 'Ngày không hợp lệ'}})).toEqual({plannedDate: 'Ngày không hợp lệ'});
    });
});
