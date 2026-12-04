import assert from 'node:assert/strict';
import {test} from 'vitest';
import {
    INITIAL_PREFLIGHT_CHECKLIST,
    PREFLIGHT_CHECKLIST_KEYS,
    canTakeoffMission,
    isPreflightChecklistComplete,
    preflightProgressCount,
    togglePreflightItem,
} from '@/forms/preflight-checklist';

const ALL_CHECKED = PREFLIGHT_CHECKLIST_KEYS.reduce(
    (acc, key) => ({...acc, [key]: true}),
    {...INITIAL_PREFLIGHT_CHECKLIST},
);

test('pre-flight checklist: gates takeoff on READY status, operatorAccepted, airspace, permit verification and all 4 checks', () => {
    assert.deepEqual(preflightProgressCount(INITIAL_PREFLIGHT_CHECKLIST), {checked: 0, total: 4});
    assert.equal(isPreflightChecklistComplete(INITIAL_PREFLIGHT_CHECKLIST), false);

    const toggled = togglePreflightItem(INITIAL_PREFLIGHT_CHECKLIST, 'gnssRtkLocked');
    assert.equal(toggled.gnssRtkLocked, true);
    assert.equal(preflightProgressCount(toggled).checked, 1);
    assert.equal(isPreflightChecklistComplete(ALL_CHECKED), true);

    const baseMission = {
        id: 10,
        status: 'READY',
        operatorAccepted: true,
        permit: {status: 'NOT_REQUIRED'},
        flightPlan: null,
    };

    assert.deepEqual(
        canTakeoffMission({...baseMission, status: 'CONFIRMED'}, ALL_CHECKED, 'CLEAR'),
        {allowed: false, blockerKey: 'mobile.ops.preflight.blockers.notReady'},
    );
    assert.deepEqual(
        canTakeoffMission({...baseMission, operatorAccepted: false}, ALL_CHECKED, 'CLEAR'),
        {allowed: false, blockerKey: 'mobile.ops.preflight.blockers.acceptanceRequired'},
    );
    assert.deepEqual(
        canTakeoffMission(baseMission, ALL_CHECKED, 'BLOCKED'),
        {allowed: false, blockerKey: 'mobile.ops.preflight.blockers.airspaceBlocked'},
    );
    assert.deepEqual(
        canTakeoffMission({...baseMission, permit: {status: 'SUBMITTED'}}, ALL_CHECKED, 'PERMIT_REQUIRED'),
        {allowed: false, blockerKey: 'mobile.ops.preflight.blockers.permitUnverified'},
    );
    assert.deepEqual(
        canTakeoffMission(baseMission, toggled, 'CLEAR'),
        {allowed: false, blockerKey: 'mobile.ops.preflight.blockers.checklistIncomplete'},
    );
    assert.deepEqual(
        canTakeoffMission({...baseMission, permit: {status: 'VERIFIED'}}, ALL_CHECKED, 'PERMIT_REQUIRED'),
        {allowed: true, blockerKey: null},
    );
});
