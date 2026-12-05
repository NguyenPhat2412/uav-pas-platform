import assert from 'node:assert/strict';
import {test} from 'vitest';
import {missionControls} from '@/shared/utils/presentation';

test('missionControls: aligns ownership, status and RBAC for accept, ready, start, complete, fail, forceFail and reject', () => {
    const operatorPerms = new Set(['MISSION_STATUS_UPDATE', 'MISSION_START', 'MISSION_COMPLETE']);
    const commanderPerms = new Set(['MISSION_CONFIRM', 'MISSION_REJECT', 'MISSION_STATUS_UPDATE', 'MISSION_START', 'MISSION_COMPLETE']);
    const asOperator = code => operatorPerms.has(code);
    const asCommander = code => commanderPerms.has(code);

    // Assigned operator (#7) vs unassigned operator (#8) vs commander (#99)
    const confirmedUnaccepted = {status: 'CONFIRMED', operatorId: 7, operatorAccepted: false};
    const cAssignedConfirmed = missionControls(confirmedUnaccepted, 7, asOperator);
    assert.equal(cAssignedConfirmed.accept, true);
    assert.equal(cAssignedConfirmed.conflict, true);
    assert.equal(cAssignedConfirmed.ready, false, 'ready requires RESOURCE_RESERVED + operatorAccepted');
    assert.equal(cAssignedConfirmed.fail, false, 'fail starts at RESOURCE_RESERVED');

    const cUnassignedConfirmed = missionControls(confirmedUnaccepted, 8, asOperator);
    assert.equal(cUnassignedConfirmed.accept, false, 'unassigned operator cannot accept');
    assert.equal(cUnassignedConfirmed.conflict, false, 'unassigned operator cannot report conflict');

    const cCommanderConfirmed = missionControls(confirmedUnaccepted, 99, asCommander);
    assert.equal(cCommanderConfirmed.reject, true, 'commander can reject CONFIRMED as well as PENDING_CONFIRMATION');
    assert.equal(cCommanderConfirmed.accept, false, 'unassigned commander cannot accept on behalf of operator');

    // RESOURCE_RESERVED: ready requires operatorAccepted; assigned gets fail while commander gets forceFail
    const reservedUnaccepted = {status: 'RESOURCE_RESERVED', operatorId: 7, operatorAccepted: false};
    assert.equal(missionControls(reservedUnaccepted, 7, asOperator).ready, false);

    const reservedAccepted = {status: 'RESOURCE_RESERVED', operatorId: 7, operatorAccepted: true};
    const cOperatorReserved = missionControls(reservedAccepted, 7, asOperator);
    assert.equal(cOperatorReserved.ready, true);
    assert.equal(cOperatorReserved.fail, true);
    assert.equal(cOperatorReserved.forceFail, false);

    const cCommanderReserved = missionControls(reservedAccepted, 99, asCommander);
    assert.equal(cCommanderReserved.fail, false, 'unassigned commander does not call operator-only fail');
    assert.equal(cCommanderReserved.forceFail, true, 'commander gets forceFail instead');

    // READY: start requires assigned + operatorAccepted + MISSION_START
    const readyUnaccepted = {status: 'READY', operatorId: 7, operatorAccepted: false};
    assert.equal(missionControls(readyUnaccepted, 7, asOperator).start, false);

    const readyAccepted = {status: 'READY', operatorId: 7, operatorAccepted: true};
    assert.equal(missionControls(readyAccepted, 7, asOperator).start, true);
    assert.equal(missionControls(readyAccepted, 99, asCommander).start, false, 'unassigned commander cannot start flight');
    assert.equal(missionControls(readyAccepted, 99, asCommander).forceFail, true);

    // IN_PROGRESS: complete & fail for assigned operator; forceFail for unassigned commander
    const inProgress = {status: 'IN_PROGRESS', operatorId: 7, operatorAccepted: true};
    assert.equal(missionControls(inProgress, 7, asOperator).complete, true);
    assert.equal(missionControls(inProgress, 7, asOperator).fail, true);
    assert.equal(missionControls(inProgress, 8, asOperator).complete, false);
    assert.equal(missionControls(inProgress, 99, asCommander).complete, false);
    assert.equal(missionControls(inProgress, 99, asCommander).forceFail, true);
});
