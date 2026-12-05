import assert from 'node:assert/strict';
import {test, vi} from 'vitest';
import {inventoryService} from '@/api/inventory.api';
import {operatorsService} from '@/api/operators.api';
import {uavsService} from '@/api/uavs.api';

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

test('later operator and history pages keep their server pagination parameters', async () => {
    requests.length = 0;
    await operatorsService.listOperators(2);
    await inventoryService.inventoryHistory(1);
    await uavsService.uavHistory(42, 3);
    assert.deepEqual(requests.map(request => request.path), [
        '/api/v1/users?role=ROLE_OPERATOR&page=2&size=100',
        '/api/v1/inventory/equipment/history?page=1&size=20',
        '/api/v1/uavs/42/history?page=3&size=20',
    ]);
});
