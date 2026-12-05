import assert from 'node:assert/strict';
import {test, vi} from 'vitest';
import {maintenanceService} from '@/api/maintenance.api';

// Same fake as before: records every API call and answers {}.
const {requests} = vi.hoisted(() => ({requests: []}));
vi.mock('@/lib/api', async () => {
    const {API_ROUTES} = await import('@/lib/api/routes');
    return {
        API_ROUTES,
        requests,
        apiClient: Object.fromEntries(['get', 'post', 'put'].map(method => [method, async (path, body) => { requests.push({method, path, body}); return {}; }])),
        apiRequest: async () => {},
    };
});

const schedule = {title: ' Kiểm tra pin ', intervalDays: '30', nextDueDate: '2028-02-29'};

test('materials send expected version and decimal strings, never client totals or inventory actions', async () => {
    requests.length = 0;
    const items = [{name: 'Dầu', unit: 'lít', quantity: '0.125', unitPrice: '123456789'}];
    await maintenanceService.materials({id: 17, version: 4}, items);
    assert.deepEqual(requests, [{
        method: 'put',
        path: '/api/v1/maintenance/orders/17/materials',
        body: {expectedVersion: 4, items}
    }]);
});

test('lifecycle mutations preserve expected version, the inspection answer and cancellation reason', async () => {
    requests.length = 0;
    const item = {id: 17, version: 4};
    await maintenanceService.start(item);
    await maintenanceService.complete(item, ' Đạt kiểm tra ', true);
    await maintenanceService.complete(item, 'Chưa kiểm', false);
    await maintenanceService.cancel(item, ' Hoãn do thiếu linh kiện ');
    // The checkbox value is sent as-is; the API requires inspectionPassed = true.
    assert.deepEqual(requests.map(({body}) => body), [{expectedVersion: 4}, {
        expectedVersion: 4,
        inspectionNotes: 'Đạt kiểm tra',
        inspectionPassed: true
    }, {expectedVersion: 4, inspectionNotes: 'Chưa kiểm', inspectionPassed: false}, {expectedVersion: 4, reason: 'Hoãn do thiếu linh kiện'}]);
});

test('filtered later pages stay server paginated and paused schedule writes retain identity/version', async () => {
    requests.length = 0;
    await maintenanceService.schedules(2, '8', 'OVERDUE');
    await maintenanceService.orders(3, '8', 'CANCELLED');
    await maintenanceService.updateSchedule({id: 11, version: 7}, schedule, false);
    assert.deepEqual(requests.slice(0, 2).map(({path}) => path), ['/api/v1/maintenance/schedules?page=2&size=20&uavId=8&dueStatus=OVERDUE', '/api/v1/maintenance/orders?page=3&size=20&uavId=8&status=CANCELLED']);
    assert.deepEqual(requests[2].body, {
        expectedVersion: 7,
        title: 'Kiểm tra pin',
        intervalDays: 30,
        nextDueDate: '2028-02-29',
        active: false
    });
});
