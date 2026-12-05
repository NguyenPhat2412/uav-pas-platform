import {describe, expect, it} from 'vitest';
import {
    businessToday,
    calendarDate,
    closingNote,
    formatVnd,
    materialInput,
    orderInput,
    positiveId,
    scheduleInput,
} from '@/utils/maintenance-workflows';

describe('utils/maintenance-workflows edge cases', () => {
    it('computes businessToday in Asia/Ho_Chi_Minh timezone across UTC midnight boundary', () => {
        // 2026-05-10T18:30:00Z is 2026-05-11 01:30 in Asia/Ho_Chi_Minh (UTC+7)
        expect(businessToday(new Date('2026-05-10T18:30:00Z'))).toBe('2026-05-11');
        // 2026-05-10T16:59:59Z is 2026-05-10 23:59:59 in Asia/Ho_Chi_Minh
        expect(businessToday(new Date('2026-05-10T16:59:59Z'))).toBe('2026-05-10');
    });

    it('trims order, material, schedule, closing notes, and parses positiveId', () => {
        expect(scheduleInput({title: '  Pin  ', intervalDays: '   ', nextDueDate: ''})).toEqual({
            title: 'Pin',
            intervalDays: null,
            nextDueDate: null,
        });
        expect(orderInput({
            title: '  Thay cánh  ',
            description: '  Kiểm tra motor  ',
            plannedDate: '',
            technicianName: '  An  ',
        })).toEqual({
            title: 'Thay cánh',
            description: 'Kiểm tra motor',
            plannedDate: null,
            technicianName: 'An',
        });
        expect(materialInput([{name: ' Pin ', unit: ' cái ', quantity: ' 2 ', unitPrice: ' 500000 '}])).toEqual([
            {name: 'Pin', unit: 'cái', quantity: '2', unitPrice: '500000'},
        ]);
        expect(closingNote('  Xong  ')).toBe('Xong');
        expect(positiveId('')).toBe(0);
        expect(positiveId('42')).toBe(42);
    });

    it('formats VND and calendar dates with optional translator and locale', () => {
        const t = (key: string) => `t:${key}`;
        expect(formatVnd('not-a-number', t)).toBe('t:opsAssets.maintenance.undetermined');
        expect(formatVnd('0')).toBe('0 ₫');
        expect(calendarDate(null, t)).toBe('t:opsAssets.maintenance.none');
        expect(calendarDate('2026-05-15', undefined, 'en-GB')).toBe('15/05/2026');
        expect(calendarDate('invalid', undefined, 'en-GB')).toBe('invalid');
    });
});
