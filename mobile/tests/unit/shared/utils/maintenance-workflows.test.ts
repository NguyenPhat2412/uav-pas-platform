import {describe, expect, test} from 'vitest';
import {
    businessToday,
    calendarDate,
    closingNote,
    dueLabels,
    formatVnd,
    materialInput,
    orderControls,
    orderInput,
    orderLabels,
    pageAfterRefresh,
    positiveId,
    scheduleInput,
} from '@/shared/utils/maintenance-workflows';

describe('shared/utils/maintenance-workflows', () => {
    test('computes repair order controls by status and permission', () => {
        expect(dueLabels.OVERDUE).toBe('Quá hạn');
        expect(orderLabels.IN_PROGRESS).toBe('Đang sửa chữa');

        expect(orderControls('OPEN', true)).toEqual({edit: true, start: true, complete: false, cancel: true});
        expect(orderControls('IN_PROGRESS', true)).toEqual({edit: true, start: false, complete: true, cancel: true});
        expect(orderControls('COMPLETED', true)).toEqual({edit: false, start: false, complete: false, cancel: false});
        expect(orderControls('OPEN', false)).toEqual({edit: false, start: false, complete: false, cancel: false});
    });

    test('businessToday uses Asia/Ho_Chi_Minh timezone across UTC midnight boundary', () => {
        // 2026-12-05T18:30:00Z is 2026-12-06 01:30 in Asia/Ho_Chi_Minh (UTC+7)
        expect(businessToday(new Date('2026-12-05T18:30:00Z'))).toBe('2026-12-06');
        // 2026-12-05T16:59:59Z is 2026-12-05 23:59:59 in Asia/Ho_Chi_Minh
        expect(businessToday(new Date('2026-12-05T16:59:59Z'))).toBe('2026-12-05');
    });

    test('shapes schedule, order, material, closingNote, VND formatting, calendarDate, and pagination', () => {
        expect(scheduleInput({title: '  Check  ', intervalDays: '30', nextDueDate: '2026-12-20'})).toEqual({
            title: 'Check',
            intervalDays: 30,
            nextDueDate: '2026-12-20',
        });
        expect(scheduleInput({title: 'Check', intervalDays: '  ', nextDueDate: ''})).toEqual({
            title: 'Check',
            intervalDays: null,
            nextDueDate: null,
        });

        expect(orderInput({title: ' T ', description: ' D ', plannedDate: '', technicianName: ' Tech '})).toEqual({
            title: 'T',
            description: 'D',
            plannedDate: null,
            technicianName: 'Tech',
        });

        expect(materialInput([{name: ' Blade ', unit: ' pcs ', quantity: ' 2 ', unitPrice: ' 50000 '}])).toEqual([
            {name: 'Blade', unit: 'pcs', quantity: '2', unitPrice: '50000'},
        ]);
        expect(closingNote('  All good  ')).toBe('All good');
        expect(positiveId('12')).toBe(12);
        expect(positiveId('')).toBe(0);

        expect(formatVnd('1250000')).toBe('1.250.000 ₫');
        expect(formatVnd('abc')).toBe('Chưa xác định');
        expect(formatVnd('abc', k => `t:${k}`)).toBe('t:opsAssets.maintenance.undetermined');

        expect(calendarDate(null)).toBe('Chưa có');
        expect(calendarDate(null, k => `t:${k}`)).toBe('t:opsAssets.maintenance.none');
        expect(calendarDate('2026-12-05')).toBe('05/12/2026');
        expect(calendarDate('2026-12-05', undefined, 'en-US')).toBe('12/05/2026');
        expect(calendarDate('not-a-date', undefined, 'en-US')).toBe('not-a-date');

        expect(pageAfterRefresh(5, 3)).toBe(2);
        expect(pageAfterRefresh(2, 0)).toBe(0);
    });
});
