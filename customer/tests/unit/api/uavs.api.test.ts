// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {uavsService} from '@/api/uavs.api';

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('uavsService', () => {
    it('wires UAV list/detail/history/health, create, assign, and encoded maintenance transitions', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({method: init.method ?? 'GET', path: u.pathname + u.search});
            return json({});
        }));

        await uavsService.listUavs(1, 50);
        await uavsService.uav(8);
        await uavsService.uavHistory(8, 2);
        await uavsService.healthAnalytics();
        await uavsService.createUav({model: 'M30T', serialNumber: 'SN-8', manufacturer: 'DJI'});
        await uavsService.maintenanceUav({id: 8, reason: '  Pin & cánh  ', expectedStatus: 'AVAILABLE'});
        await uavsService.completeUavMaintenance({id: 8, reason: '  Đạt chuẩn  ', expectedStatus: 'MAINTENANCE'});
        await uavsService.assignUav(8, 3);

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/uavs?page=1&size=50'},
            {method: 'GET', path: '/api/v1/uavs/8'},
            {method: 'GET', path: '/api/v1/uavs/8/history?page=2&size=20'},
            {method: 'GET', path: '/api/v1/uavs/health-analytics'},
            {method: 'POST', path: '/api/v1/uavs'},
            {method: 'POST', path: '/api/v1/uavs/8/maintenance?reason=Pin+%26+c%C3%A1nh&expectedStatus=AVAILABLE'},
            {method: 'PUT', path: '/api/v1/uavs/8/status?status=AVAILABLE&reason=%C4%90%E1%BA%A1t+chu%E1%BA%A9n&expectedStatus=MAINTENANCE'},
            {method: 'PUT', path: '/api/v1/uavs/8/station/3'},
        ]);
    });
});
