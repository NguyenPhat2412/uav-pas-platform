import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as permitForm from '../../../../customer/src/forms/permit-form';

test('permit-form normalizes Spring LocalDateTime strings, validates drafts, and checks permissions', () => {
    assert.equal(permitForm.normalizePermitDateTime('2026-11-10T08:30'), '2026-11-10T08:30:00');
    assert.equal(permitForm.normalizePermitDateTime('2026-11-10T08:30:45'), '2026-11-10T08:30:45');
    assert.equal(permitForm.normalizePermitDateTime('2026-11-10T08:30:00.000Z'), '2026-11-10T08:30:00');
    assert.equal(permitForm.toDateTimeLocalValue('2026-11-10T08:30:00'), '2026-11-10T08:30');

    const draft = permitForm.permitDraftFromMission(null, {
        startTime: '2026-11-10T08:00:00',
        expectedEndTime: '2026-11-10T10:30:00',
        altitudeAglMeters: 110,
    });
    assert.equal(permitForm.canSubmitPermitDraft(draft), false);

    draft.permitNumber = '  GPB-2026-901  ';
    draft.permitAuthority = '  Cục Hàng không dân dụng  ';
    draft.permitMediaId = '77';
    draft.note = '  Áp dụng ban ngày  ';
    assert.equal(permitForm.canSubmitPermitDraft(draft), true);

    const payload = permitForm.toPermitUpsertPayload(draft);
    assert.deepEqual(payload, {
        permitNumber: 'GPB-2026-901',
        permitAuthority: 'Cục Hàng không dân dụng',
        validFrom: '2026-11-10T08:00:00',
        validUntil: '2026-11-10T10:30:00',
        maxAltitudeMeters: 110,
        permitMediaId: 77,
        note: 'Áp dụng ban ngày',
    });

    assert.equal(
        permitForm.canSubmitPermitDraft({
            ...draft,
            validFrom: '2026-11-10T11:00',
            validUntil: '2026-11-10T10:30',
        }),
        false,
    );

    assert.deepEqual(permitForm.toPermitVerifyPayload(true, '  Hợp lệ  '), {
        approved: true,
        note: 'Hợp lệ',
    });
    assert.deepEqual(permitForm.toPermitVerifyPayload(false, '   '), {
        approved: false,
        note: null,
    });

    assert.equal(
        permitForm.canEditMissionPermit({status: 'CONFIRMED', customerId: 5, operatorId: 9}, 5, false, false),
        true,
    );
    assert.equal(
        permitForm.canEditMissionPermit({status: 'IN_PROGRESS', customerId: 5, operatorId: 9}, 5, true, true),
        false,
    );
    assert.equal(
        permitForm.canEditMissionPermit({status: 'COMPLETED', customerId: 5, operatorId: 9}, 5, true, true),
        false,
    );
    assert.equal(
        permitForm.canVerifyMissionPermit(
            {status: 'CONFIRMED', permit: {status: 'SUBMITTED', permitNumber: 'GPB-01'}},
            true,
        ),
        true,
    );
    assert.equal(
        permitForm.canVerifyMissionPermit(
            {status: 'IN_PROGRESS', permit: {status: 'SUBMITTED', permitNumber: 'GPB-01'}},
            true,
        ),
        false,
    );
    assert.equal(
        permitForm.canVerifyMissionPermit(
            {status: 'CONFIRMED', permit: {status: 'VERIFIED', permitNumber: 'GPB-01'}},
            true,
        ),
        false,
    );
});
