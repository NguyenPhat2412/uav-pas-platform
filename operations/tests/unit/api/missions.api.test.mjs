import assert from 'node:assert/strict';
import {test, vi} from 'vitest';
import {missionEventNote, reservationQuantity} from '@/utils/mission-workflows';
import {missionService} from '@/api/missions.api';

// Same fake as before: records every API call and answers {id: 42, status: 'FAILED'}.
const {requests} = vi.hoisted(() => ({requests: []}));
vi.mock('@/lib/api', async () => {
    const {API_ROUTES} = await import('@/lib/api/routes');
    return {
        API_ROUTES,
        requests,
        apiClient: Object.fromEntries(['get', 'post', 'put', 'patch', 'delete'].map(method => [method, async (path, body) => { requests.push({method, path, body}); return {id: 42, status: 'FAILED'}; }])),
        apiRequest: async () => {},
    };
});

test('failure form goes to the API as authored, which judges it; endpoint contract is unchanged', async () => {
    requests.length = 0;
    await missionService.fail(42, '  Lỗi cảm biến  ', '  Đã thu hồi thiết bị  ');
    await missionService.fail(42, '  ', 'Chi tiết');
    assert.deepEqual(requests, [{
        method: 'post',
        path: '/api/v1/missions/42/fail',
        body: {failureReason: 'Lỗi cảm biến', notes: 'Đã thu hồi thiết bị'}
    }, {
        method: 'post',
        path: '/api/v1/missions/42/fail',
        body: {failureReason: '', notes: 'Chi tiết'}
    }]);
});

test('completion sends equipment condition without converting it into an inventory action', async () => {
    requests.length = 0;
    await missionService.complete(42, 'Đã bàn giao ảnh', 'Cần kiểm tra pin');
    assert.deepEqual(requests, [{
        method: 'post',
        path: '/api/v1/missions/42/complete',
        body: {completionNote: 'Đã bàn giao ảnh', equipmentCondition: 'Cần kiểm tra pin'}
    }]);
});

test('accept sends the version the operator reviewed; the API rejects invalid revisions', async () => {
    requests.length = 0;
    await missionService.accept(42, 8);
    assert.deepEqual(requests, [{method: 'post', path: '/api/v1/missions/42/accept', body: {expectedVersion: 8}}]);
});

test('completion sends what the operator wrote; missing notes or condition are refused by the API', async () => {
    requests.length = 0;
    await missionService.complete(42, '  Done  ', undefined);
    assert.deepEqual(requests[0].body, {completionNote: 'Done', equipmentCondition: ''});
});

test('timeline notes are trimmed and always reach the API, which enforces the 500-character limit', async () => {
    assert.equal(missionEventNote('  ' + 'x'.repeat(500) + '  ').length, 500);
    const operations = [
        note => missionService.reject(42, note),
        note => missionService.reportConflict(42, note),
        note => missionService.complete(42, note, 'Thiết bị tốt'),
    ];
    for (const operation of operations) {
        requests.length = 0;
        await operation('x'.repeat(501));
        assert.equal(requests.length, 1);
    }
});

test('reservation quantity is converted, not judged: the API checks it against availability', async () => {
    assert.equal(reservationQuantity('3'), 3);
    assert.equal(reservationQuantity('11'), 11);
    requests.length = 0;
    await missionService.reserveEquipment(42, 9, reservationQuantity('3'));
    assert.deepEqual(requests[0].body, {resourceId: 9, quantity: 3});
});

test('redispatch sends expected-current UAV with authored reason; the API checks ids and reasons', async () => {
    requests.length = 0;
    await missionService.replaceUav(42, 8, 9, '  Thay pin\nKiểm tra trước khi bay.  ');
    await missionService.unassignUav(42, 9, '  Cần bảo trì  ');
    assert.deepEqual(requests, [
        {
            method: 'post',
            path: '/api/v1/missions/42/replace-uav',
            body: {expectedCurrentUavId: 8, replacementUavId: 9, reason: 'Thay pin\nKiểm tra trước khi bay.'}
        },
        {
            method: 'post',
            path: '/api/v1/missions/42/unassign-uav',
            body: {expectedCurrentUavId: 9, reason: 'Cần bảo trì'}
        },
    ]);
});

test('resource redispatch sends the viewed revision and explicit null for removal', async () => {
    requests.length = 0;
    await missionService.redispatchResource(42, 'operator', 9, 8, ' Đổi ca ');
    await missionService.redispatchResource(42, 'station', 10, null, ' Gỡ trạm ');
    await missionService.redispatchEquipment(42, 11, 17, 18, 3, ' Đổi thiết bị ');
    await missionService.redispatchEquipment(42, 12, 19, null, null, ' Hoàn trả ');
    assert.deepEqual(requests.map(r => r.body), [
        {expectedVersion: 9, replacementId: 8, reason: 'Đổi ca'},
        {expectedVersion: 10, replacementId: null, reason: 'Gỡ trạm'},
        {expectedVersion: 11, reservationId: 17, replacementId: 18, quantity: 3, reason: 'Đổi thiết bị'},
        {expectedVersion: 12, reservationId: 19, replacementId: null, quantity: null, reason: 'Hoàn trả'},
    ]);
});

test('mission upload registers the file as described; the API applies the type and size policy', async () => {
    requests.length = 0;
    await missionService.requestMediaUpload(42, {name: 'report.pdf', type: 'application/pdf', size: 100_000_000});
    await missionService.requestMediaUpload(42, {name: 'file.txt', type: 'text/plain', size: 5});
    assert.deepEqual(requests.map(r => r.body.contentType), ['application/pdf', 'text/plain']);
    assert.deepEqual(requests[0], {
        method: 'post',
        path: '/api/v1/missions/42/media/upload-url',
        body: {originalName: 'report.pdf', contentType: 'application/pdf', size: 100_000_000, type: 'DOCUMENT'}
    });
});
