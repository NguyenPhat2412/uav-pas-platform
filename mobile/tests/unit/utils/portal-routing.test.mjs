import assert from 'node:assert/strict';
import {test} from 'vitest';
import {
    canAccessOperationsPortal,
    resolveMobilePortal,
    resolveNotificationTarget,
    resolvePortalEntryHref,
} from '@/utils/portal-routing';

test('portal routing: smart role entry and workspace preference resolution', () => {
    assert.equal(canAccessOperationsPortal('ROLE_PILOT'), false);
    assert.equal(canAccessOperationsPortal(null), false);
    assert.equal(canAccessOperationsPortal('ROLE_OPERATOR'), true);
    assert.equal(canAccessOperationsPortal('ROLE_COMMANDER'), true);
    assert.equal(canAccessOperationsPortal('ROLE_ADMIN'), true);

    assert.equal(resolveMobilePortal('ROLE_PILOT', null), 'customer');
    assert.equal(resolveMobilePortal('ROLE_PILOT', 'operations'), 'customer', 'customers never land in operations');

    assert.equal(resolveMobilePortal('ROLE_OPERATOR', null), 'operations', 'staff default to operations');
    assert.equal(resolveMobilePortal('ROLE_COMMANDER', undefined), 'operations');
    assert.equal(resolveMobilePortal('ROLE_ADMIN', 'customer'), 'customer', 'staff honour saved customer workspace');
    assert.equal(resolveMobilePortal('ROLE_OPERATOR', 'operations'), 'operations');

    assert.equal(resolvePortalEntryHref('operations'), '/operations/missions');
    assert.equal(resolvePortalEntryHref('customer'), '/customer/home');
});

test('notification deep-linking: routes INVOICE, SAR, MISSION and PERMIT to the right mobile screen', () => {
    assert.equal(resolveNotificationTarget({type: 'SYSTEM', referenceType: null, referenceId: null}, 'customer'), null);
    assert.deepEqual(
        resolveNotificationTarget({type: 'SYSTEM', referenceType: 'MISSION', referenceId: null}, 'customer'),
        {pathname: '/customer/missions'},
    );

    assert.deepEqual(
        resolveNotificationTarget({type: 'BILLING', referenceType: 'INVOICE', referenceId: 88}, 'operations', 'ROLE_ADMIN'),
        {pathname: '/customer/invoices/[id]', params: {id: '88'}},
    );

    assert.deepEqual(
        resolveNotificationTarget({type: 'SAR_TARGET_FOUND', referenceType: 'SAR', referenceId: 42}, 'operations', 'ROLE_OPERATOR'),
        {pathname: '/operations/sar/[missionId]', params: {missionId: '42'}},
    );
    assert.deepEqual(
        resolveNotificationTarget({type: 'SAR_TARGET_FOUND', referenceType: 'MISSION', referenceId: 42}, 'customer', 'ROLE_COMMANDER'),
        {pathname: '/operations/sar/[missionId]', params: {missionId: '42'}},
    );
    assert.deepEqual(
        resolveNotificationTarget({type: 'SAR_TARGET_FOUND', referenceType: 'SAR', referenceId: 42}, 'customer', 'ROLE_PILOT'),
        null,
    );

    assert.deepEqual(
        resolveNotificationTarget({type: 'PERMIT', referenceType: 'PERMIT', referenceId: 19}, 'operations', 'ROLE_OPERATOR'),
        {pathname: '/operations/mission/[id]', params: {id: '19'}},
    );
    assert.deepEqual(
        resolveNotificationTarget({type: 'PERMIT', referenceType: 'PERMIT', referenceId: 19}, 'customer', 'ROLE_PILOT'),
        {pathname: '/customer/mission/[id]', params: {id: '19'}},
    );

    assert.deepEqual(
        resolveNotificationTarget({type: 'SYSTEM', referenceType: 'SUPPORT', referenceId: 77}, 'operations', 'ROLE_ADMIN'),
        {pathname: '/operations/support', params: {threadId: '77'}},
    );
    assert.deepEqual(
        resolveNotificationTarget({type: 'SYSTEM', referenceType: 'SUPPORT_THREAD', referenceId: 77}, 'customer', 'ROLE_ADMIN'),
        {pathname: '/operations/support', params: {threadId: '77'}},
    );
    assert.deepEqual(
        resolveNotificationTarget({type: 'SYSTEM', referenceType: 'SUPPORT', referenceId: 77}, 'customer', 'ROLE_PILOT'),
        {pathname: '/customer/support'},
    );

    assert.deepEqual(
        resolveNotificationTarget({type: 'SYSTEM', referenceType: 'LISTING', referenceId: 12}, 'customer', 'ROLE_PILOT'),
        {pathname: '/customer/provider/listings'},
    );
    assert.deepEqual(
        resolveNotificationTarget({type: 'PAYMENT', referenceType: 'PAYOUT', referenceId: 15}, 'customer', 'ROLE_PILOT'),
        {pathname: '/customer/provider/wallet'},
    );
    assert.deepEqual(
        resolveNotificationTarget({type: 'SYSTEM', referenceType: 'PROVIDER', referenceId: 5}, 'customer', 'ROLE_PILOT'),
        {pathname: '/customer/provider/onboarding'},
    );
    assert.deepEqual(
        resolveNotificationTarget({type: 'SYSTEM', referenceType: 'provider_document', referenceId: 9}, 'customer', 'ROLE_PILOT'),
        {pathname: '/customer/provider/onboarding'},
    );
    assert.deepEqual(
        resolveNotificationTarget({type: 'SYSTEM', referenceType: 'MAINTENANCE', referenceId: 8}, 'operations', 'ROLE_OPERATOR'),
        {pathname: '/operations/fleet'},
    );
    assert.deepEqual(
        resolveNotificationTarget({type: 'SYSTEM', referenceType: 'AIRSPACE', referenceId: 3}, 'operations', 'ROLE_OPERATOR'),
        {pathname: '/operations/missions'},
    );
});
