import assert from 'node:assert/strict';
import {test} from 'vitest';
import {
    buildCompletionPayload,
    buildFailurePayload,
    buildMaintenanceCompletionPayload,
    buildReasonQueryValue,
    buildRescueDispatchPayload,
    canSubmitCompletion,
    canSubmitFailure,
    canSubmitMaintenanceCompletion,
    canSubmitReasonNote,
} from '@/forms/field-report-form';

test('field report, maintenance completion and SAR dispatch forms validate backend constraints', () => {
    assert.equal(canSubmitCompletion('All ortho tiles captured', ''), false, 'equipmentCondition is @NotBlank on backend');
    assert.equal(canSubmitCompletion('', 'Nominal'), false);
    assert.equal(canSubmitCompletion('   Ortho tiles captured ', ' Battery 62%, props clean '), true);
    assert.deepEqual(buildCompletionPayload('  Ortho tiles captured ', ' Nominal '), {
        completionNote: 'Ortho tiles captured',
        equipmentCondition: 'Nominal',
    });

    assert.equal(canSubmitFailure('   ', 'wind gust'), false);
    assert.equal(canSubmitFailure('High wind gust > 14 m/s', ''), true);
    assert.deepEqual(buildFailurePayload(' High wind ', '   '), {failureReason: 'High wind'});
    assert.deepEqual(buildFailurePayload(' High wind ', ' RTH triggered '), {
        failureReason: 'High wind',
        notes: 'RTH triggered',
    });

    assert.equal(canSubmitReasonNote('   '), false);
    assert.equal(buildReasonQueryValue('  Airspace NOTAM active '), 'Airspace NOTAM active');

    assert.equal(canSubmitMaintenanceCompletion('Motors balanced and hover tested', false), false);
    assert.equal(canSubmitMaintenanceCompletion('   ', true), false);
    assert.equal(canSubmitMaintenanceCompletion('Motors balanced and hover tested', true), true);
    assert.deepEqual(buildMaintenanceCompletionPayload(3, '  Hover test 10 min OK ', true), {
        expectedVersion: 3,
        inspectionNotes: 'Hover test 10 min OK',
        inspectionPassed: true,
    });

    assert.deepEqual(
        buildRescueDispatchPayload({coordinatorNote: '  Bring stretcher ', detectionId: 7, latitude: 21.02, longitude: 105.85}),
        {coordinatorNote: 'Bring stretcher', detectionId: 7, latitude: 21.02, longitude: 105.85},
    );
});
