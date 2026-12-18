import assert from 'node:assert/strict';
import {test} from 'vitest';
import {terminalStatuses} from '@/lib/presentation';
import {missionControls} from '@/utils/presentation';

test('failure requires assignment, status-update permission, and a permitted nonterminal state', () => {
    const statuses = ['DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'RESOURCE_RESERVED', 'READY', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REJECTED', 'FAILED'];
    for (const status of statuses) {
        const mission = {id: 42, status, operatorId: 7, operatorAccepted: false};
        assert.equal(missionControls(mission, 7, code => code === 'MISSION_STATUS_UPDATE').fail, ['RESOURCE_RESERVED', 'READY', 'IN_PROGRESS'].includes(status), status);
        assert.equal(missionControls(mission, 8, () => true).fail, false, `other operator at ${status}`);
        assert.equal(missionControls(mission, undefined, () => true).fail, false);
        assert.equal(missionControls(mission, 7, code => code === 'MISSION_COMPLETE').fail, false);
    }
});

test('all terminal mission controls stay closed with every permission', () => {
    for (const status of ['COMPLETED', 'FAILED', 'CANCELLED', 'REJECTED']) {
        assert.ok(Object.values(missionControls({
            status,
            operatorId: 7
        }, 7, () => true)).every(value => value === false), status);
    }
});

test('ready and start require current operator acceptance in addition to permissions', () => {
    for (const operatorAccepted of [false, true]) {
        assert.equal(missionControls({
            status: 'RESOURCE_RESERVED',
            operatorId: 7,
            operatorAccepted
        }, 7, () => true).ready, operatorAccepted);
        assert.equal(missionControls({
            status: 'READY',
            operatorId: 7,
            operatorAccepted
        }, 7, () => true).start, operatorAccepted);
    }
});

test('redispatch requires existing UAV, preflight state, existing assignment and read permissions', () => {
    for (const status of ['DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'RESOURCE_RESERVED', 'READY', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'REJECTED', 'CANCELLED']) {
        const mission = {status, uavId: 8};
        const allowed = ['CONFIRMED', 'RESOURCE_RESERVED', 'READY'].includes(status);
        const controls = missionControls(mission, 7, () => true);
        assert.equal(controls.replaceUav, allowed, status);
        assert.equal(controls.unassignUav, allowed, status);
        assert.equal(missionControls({status}, 7, () => true).replaceUav, false);
        assert.equal(missionControls(mission, 7, code => code !== 'UAV_VIEW').replaceUav, false);
        assert.equal(missionControls(mission, 7, code => code !== 'MISSION_ASSIGN_UAV').unassignUav, false);
    }
});

test('resource redispatch is preflight only and uses the existing granular permissions', () => {
    for (const status of ['DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'RESOURCE_RESERVED', 'READY', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED', 'REJECTED']) {
        const mission = {status, operatorId: 7, stationId: 2};
        const expected = ['CONFIRMED', 'RESOURCE_RESERVED', 'READY'].includes(status);
        const controls = missionControls(mission, 7, () => true);
        assert.equal(controls.redispatchOperator, expected);
        assert.equal(controls.redispatchStation, expected);
        assert.equal(controls.redispatchEquipment, expected);
        assert.equal(missionControls(mission, 7, code => code !== 'MISSION_ASSIGN_OPERATOR').redispatchOperator, false);
        assert.equal(missionControls(mission, 7, code => code !== 'MISSION_ASSIGN_STATION').redispatchStation, false);
        assert.equal(missionControls(mission, 7, code => code !== 'MISSION_RESERVE_EQUIPMENT').redispatchEquipment, false);
        assert.equal(controls.station, false, 'Existing station must use redispatch');
    }
});

const mission = {id: 1, operatorId: 10, status: 'READY', operatorAccepted: false};
const all = () => true;

test('closed missions offer no mutation controls, even with all permissions', () => {
    for (const status of terminalStatuses) assert.ok(Object.values(missionControls({
        ...mission,
        status
    }, 10, all)).every(v => v === false), status);
});

test('execution belongs to the assigned operator and the matching lifecycle stage', () => {
    assert.equal(missionControls(mission, 10, all).start, false);
    assert.equal(missionControls({...mission, operatorAccepted: true}, 10, all).start, true);
    assert.equal(missionControls(mission, 11, all).start, false);
    assert.equal(missionControls(mission, 11, all, true).accept, true);
    assert.equal(missionControls({...mission, operatorAccepted: true}, 11, all, true).start, true);
    assert.equal(missionControls({...mission, status: 'IN_PROGRESS'}, 11, all, true).complete, true);
    assert.equal(missionControls({...mission, status: 'IN_PROGRESS'}, 10, all).complete, true);
    assert.equal(missionControls({...mission, status: 'IN_PROGRESS'}, 10, all).start, false);
    assert.equal(missionControls({...mission, status: 'IN_PROGRESS'}, 10, all).conflict, false);
    assert.equal(missionControls({...mission, operatorAccepted: true}, 10, all).accept, false);
});

test('permissions gate every action; assignment stops after resources are ready', () => {
    for (const status of ['DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'RESOURCE_RESERVED', 'READY', 'IN_PROGRESS']) assert.ok(Object.values(missionControls({
        ...mission,
        status
    }, 10, () => false)).every(v => v === false));
    const allowed = code => ['MISSION_ASSIGN_OPERATOR', 'USER_VIEW'].includes(code);
    assert.equal(missionControls({...mission, status: 'CONFIRMED', operatorId: undefined}, 10, allowed).operator, true);
    assert.equal(missionControls({...mission, status: 'CONFIRMED'}, 10, allowed).operator, false);
    assert.equal(missionControls({...mission, status: 'READY', operatorId: undefined}, 10, allowed).operator, false);
    assert.equal(missionControls({
        ...mission,
        status: 'CONFIRMED',
        operatorId: undefined
    }, 10, c => c === 'MISSION_ASSIGN_OPERATOR').operator, false);
});
