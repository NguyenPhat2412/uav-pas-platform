import assert from 'node:assert/strict';
import {test} from 'vitest';
import {
    businessToday,
    closingNote,
    formatVnd,
    materialInput,
    orderControls,
    orderInput,
    pageAfterRefresh,
    positiveId,
    scheduleInput,
} from '@/utils/maintenance-workflows';

const schedule = {title: ' Kiểm tra pin ', intervalDays: '30', nextDueDate: '2028-02-29'};
const order = {
    title: ' Kiểm tra pin ',
    description: ' Ghi nhận tình trạng ',
    technicianName: ' Nguyễn Văn A ',
    plannedDate: '2028-02-29'
};

test('maintenance calendar uses Vietnam business date at UTC day boundary', () => {
    assert.equal(businessToday(new Date('2026-10-15T16:59:59Z')), '2026-10-15');
    assert.equal(businessToday(new Date('2026-10-15T17:00:00Z')), '2026-10-16');
});

test('schedule payload is trimmed and typed; interval, date and title rules are the API\'s', () => {
    assert.deepEqual(scheduleInput(schedule), {title: 'Kiểm tra pin', intervalDays: 30, nextDueDate: '2028-02-29'});
    // Out-of-range values are sent as authored so the server reports them on the right field.
    assert.equal(scheduleInput({...schedule, intervalDays: '3651'}).intervalDays, 3651);
    assert.equal(scheduleInput({...schedule, intervalDays: ''}).intervalDays, null);
    assert.equal(scheduleInput({...schedule, nextDueDate: ''}).nextDueDate, null);
    assert.equal(scheduleInput({...schedule, title: 'x'.repeat(161)}).title.length, 161);
});

test('order and closing payloads are trimmed; required content and size limits are the API\'s', () => {
    assert.deepEqual(orderInput(order), {
        title: 'Kiểm tra pin',
        description: 'Ghi nhận tình trạng',
        technicianName: 'Nguyễn Văn A',
        plannedDate: '2028-02-29'
    });
    assert.equal(orderInput({...order, description: ''}).description, '');
    assert.equal(orderInput({...order, technicianName: ' '}).technicianName, '');
    assert.equal(closingNote('  Đã kiểm tra\nCánh quạt tốt  '), 'Đã kiểm tra\nCánh quạt tốt');
    assert.equal(closingNote(' '), '');
});

test('material ledger keeps decimal strings exactly; quantity and price limits are the API\'s', () => {
    const row = {name: ' Dầu bôi trơn ', unit: ' Lít ', quantity: '0.125', unitPrice: '123456789'};
    assert.deepEqual(materialInput([row]), [{
        name: 'Dầu bôi trơn',
        unit: 'Lít',
        quantity: '0.125',
        unitPrice: '123456789'
    }]);
    assert.deepEqual(materialInput([]), []);
    // Never rounded, clamped or dropped in the browser.
    assert.equal(materialInput([{...row, quantity: '10000.001'}])[0].quantity, '10000.001');
    assert.equal(materialInput(Array.from({length: 101}, () => row)).length, 101);
});

test('closed orders remain immutable and all maintenance actions require manage authority', () => {
    for (const status of ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']) {
        const controls = orderControls(status, true);
        assert.equal(controls.edit, ['OPEN', 'IN_PROGRESS'].includes(status));
        assert.equal(controls.start, status === 'OPEN');
        assert.equal(controls.complete, status === 'IN_PROGRESS');
        assert.equal(controls.cancel, ['OPEN', 'IN_PROGRESS'].includes(status));
        assert.ok(Object.values(orderControls(status, false)).every(value => !value));
    }
});

test('VND display retains server integer precision; identifiers are passed to the API to judge', () => {
    assert.equal(formatVnd('1000000000000000'), '1.000.000.000.000.000 ₫');
    assert.equal(formatVnd('0'), '0 ₫');
    assert.equal(formatVnd('not-a-number'), 'Chưa xác định');
    assert.equal(positiveId('12'), 12);
    assert.equal(positiveId(''), 0);
});

test('removing the last filtered row returns to a real page without losing an empty-first-page state', () => {
    assert.equal(pageAfterRefresh(1, 1), 0);
    assert.equal(pageAfterRefresh(5, 3), 2);
    assert.equal(pageAfterRefresh(0, 0), 0);
    assert.equal(pageAfterRefresh(1, 3), 1);
});
