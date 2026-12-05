import assert from 'node:assert/strict';
import {test} from 'vitest';
import {failureInput} from '@/utils/mission-workflows';

test('failure payload trims surrounding whitespace, preserves authored content, and handles optional notes', () => {
    assert.deepEqual(failureInput('  Gió lớn, không thể tiếp tục.  ', '\nĐã hạ cánh an toàn.\nCần kiểm tra pin.\n'), {
        failureReason: 'Gió lớn, không thể tiếp tục.',
        notes: 'Đã hạ cánh an toàn.\nCần kiểm tra pin.'
    });
    assert.deepEqual(failureInput('Lỗi cảm biến', '  '), {failureReason: 'Lỗi cảm biến', notes: undefined});
    // Length and required rules are the API's (MissionFailureRequest); nothing is cut or refused here.
    assert.equal(failureInput('x'.repeat(501)).failureReason.length, 501);
});
