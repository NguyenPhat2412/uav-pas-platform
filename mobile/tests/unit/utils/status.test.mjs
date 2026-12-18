import assert from 'node:assert/strict';
import {test} from 'vitest';
import {MISSION_FILTERS, canCancel, progressStep, statusTone} from '@/utils/status';

test('mission status: filters, tones, progress and the web cancel rule', () => {
    assert.deepEqual(MISSION_FILTERS.scheduled, ['CONFIRMED', 'RESOURCE_RESERVED', 'READY']);
    const all = new Set(Object.values(MISSION_FILTERS).flat());
    assert.equal(all.size, 10, 'every status belongs to one filter');
    assert.equal(statusTone('FAILED'), 'danger');
    assert.equal(statusTone('IN_PROGRESS'), 'progress');
    assert.deepEqual(['DRAFT', 'PENDING_CONFIRMATION', 'READY', 'COMPLETED', 'CANCELLED'].map(progressStep), [0, 1, 2, 3, -1]);
    assert.deepEqual(
        ['DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'RESOURCE_RESERVED', 'READY', 'IN_PROGRESS', 'COMPLETED'].map(canCancel),
        [true, true, true, true, true, false, false],
    );
});

test('mission status: covers remaining tone branches (DRAFT, PENDING_CONFIRMATION, COMPLETED)', () => {
    assert.equal(statusTone('DRAFT'), 'neutral');
    assert.equal(statusTone('PENDING_CONFIRMATION'), 'warning');
    assert.equal(statusTone('COMPLETED'), 'success');
    assert.equal(statusTone('CANCELLED'), 'danger');
    assert.equal(statusTone('REJECTED'), 'danger');
});
