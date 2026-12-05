import {describe, expect, it} from 'vitest';
import {
    businessToday,
    calendarDate,
    closingNote,
    formatVnd,
    materialInput,
    orderControls,
    orderInput,
    pageAfterRefresh,
    positiveId,
    scheduleInput,
} from '@/utils/maintenance-workflows';

describe('utils/maintenance-workflows', () => {
    it('computes order action permissions per status and allowed flag', () => {
        expect(orderControls('OPEN', true)).toEqual({edit: true, start: true, complete: false, cancel: true});
        expect(orderControls('IN_PROGRESS', true)).toEqual({edit: true, start: false, complete: true, cancel: true});
        expect(orderControls('COMPLETED', true)).toEqual({edit: false, start: false, complete: false, cancel: false});
        expect(orderControls('OPEN', false)).toEqual({edit: false, start: false, complete: false, cancel: false});
    });

    it('computes businessToday in Asia/Ho_Chi_Minh timezone across UTC midnight boundary', () => {
        // 2026-12-05 18:30 UTC is 2026-12-06 01:30 in Asia/Ho_Chi_Minh (UTC+7)
        expect(businessToday(new Date('2026-12-05T18:30:00Z'))).toBe('2026-12-06');
        // 2026-12-05 16:59 UTC is 2026-12-05 23:59 in Asia/Ho_Chi_Minh (UTC+7)
        expect(businessToday(new Date('2026-12-05T16:59:00Z'))).toBe('2026-12-05');
    });

    it('normalizes schedule, order, material, closing note, and positiveId inputs', () => {
        expect(scheduleInput({title: '  Check  ', intervalDays: '30', nextDueDate: '2026-12-31'})).toEqual({
            title: 'Check',
            intervalDays: 30,
            nextDueDate: '2026-12-31',
        });
        expect(scheduleInput({title: 'Check', intervalDays: '  ', nextDueDate: ''})).toEqual({
            title: 'Check',
            intervalDays: null,
            nextDueDate: null,
        });
        expect(
            orderInput({
                title: '  Fix  ',
                description: '  Motor  ',
                plannedDate: '',
                technicianName: '  An  ',
            }),
        ).toEqual({title: 'Fix', description: 'Motor', plannedDate: null, technicianName: 'An'});
        expect(materialInput([{name: ' Prop ', unit: ' pair ', quantity: ' 2 ', unitPrice: ' 500000 '}])).toEqual([
            {name: 'Prop', unit: 'pair', quantity: '2', unitPrice: '500000'},
        ]);
        expect(closingNote('  OK  ')).toBe('OK');
        expect(positiveId('')).toBe(0);
        expect(positiveId('42')).toBe(42);
    });

    it('formats VND amounts safely using BigInt, formats calendar dates, and clamps pageAfterRefresh', () => {
        expect(formatVnd('1250000')).toBe('1.250.000 ₫');
        expect(formatVnd('0')).toBe('0 ₫');
        expect(formatVnd('-100')).toBe('Chưa xác định');
        expect(formatVnd('abc', key => key)).toBe('opsAssets.maintenance.undetermined');

        expect(calendarDate(null)).toBe('Chưa có');
        expect(calendarDate('2026-12-05')).toBe('05/12/2026');
        expect(calendarDate('2026-12-05', undefined, 'en-US')).toBe('12/05/2026');
        expect(calendarDate('not-a-date', undefined, 'en-US')).toBe('not-a-date');

        expect(pageAfterRefresh(5, 3)).toBe(2);
        expect(pageAfterRefresh(0, 0)).toBe(0);
        expect(pageAfterRefresh(1, 4)).toBe(1);
    });
});
