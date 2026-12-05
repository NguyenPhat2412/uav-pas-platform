import assert from 'node:assert/strict';
import {test, vi} from 'vitest';
import {uavsService} from '@/api/uavs.api';
import {uavChangeReason} from '@/utils/uav-workflows';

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

test('maintenance reason boundaries and encoded stale-state contract are preserved', async () => {
    assert.equal(uavChangeReason('  Đã kiểm tra cánh quạt  '), 'Đã kiểm tra cánh quạt');
    // Empty or over-255 reasons are refused by the API on the reason field, not here.
    assert.equal(uavChangeReason('x'.repeat(256)).length, 256);
    requests.length = 0;
    await uavsService.maintenanceUav({id: 8, reason: ' Cánh & pin? kiểm tra ', expectedStatus: 'AVAILABLE'});
    await uavsService.completeUavMaintenance({id: 8, reason: ' Đạt yêu cầu ', expectedStatus: 'MAINTENANCE'});
    assert.deepEqual(requests.map(request => request.method), ['post', 'put']);
    const [entry, recovery] = requests.map(request => new URL(request.path, 'http://test.invalid'));
    assert.equal(entry.pathname, '/api/v1/uavs/8/maintenance');
    assert.deepEqual(Object.fromEntries(entry.searchParams), {
        reason: 'Cánh & pin? kiểm tra',
        expectedStatus: 'AVAILABLE'
    });
    assert.equal(recovery.pathname, '/api/v1/uavs/8/status');
    assert.deepEqual(Object.fromEntries(recovery.searchParams), {
        status: 'AVAILABLE',
        reason: 'Đạt yêu cầu',
        expectedStatus: 'MAINTENANCE'
    });
});
