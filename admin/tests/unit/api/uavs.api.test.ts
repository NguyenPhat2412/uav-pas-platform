import {afterEach, describe, expect, it, vi} from 'vitest';
import {uavsService} from '@/api/uavs.api';

describe('api/uavs.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('lists, queries history/analytics, creates, transitions maintenance with normalized reason, and assigns station', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({id: 1});
            }),
        );

        await uavsService.listUavs();
        await uavsService.listUavs(2, 50);
        await uavsService.uav(7);
        await uavsService.uavHistory(7, 1);
        await uavsService.healthAnalytics();
        await uavsService.createUav({model: 'M350 RTK', serialNumber: 'SN-01', manufacturer: 'DJI'});
        await uavsService.maintenanceUav({id: 7, reason: '  Motor vibration  ', expectedStatus: 'AVAILABLE'});
        await uavsService.completeUavMaintenance({id: 7, reason: '  Replaced ESC  ', expectedStatus: 'MAINTENANCE'});
        await uavsService.assignUav(7, 3);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/uavs?page=0&size=100',
            'GET /api/v1/uavs?page=2&size=50',
            'GET /api/v1/uavs/7',
            'GET /api/v1/uavs/7/history?page=1&size=20',
            'GET /api/v1/uavs/health-analytics',
            'POST /api/v1/uavs',
            'POST /api/v1/uavs/7/maintenance?reason=Motor+vibration&expectedStatus=AVAILABLE',
            'PUT /api/v1/uavs/7/status?status=AVAILABLE&reason=Replaced+ESC&expectedStatus=MAINTENANCE',
            'PUT /api/v1/uavs/7/station/3',
        ]);
        expect(JSON.parse(calls[5].body!)).toEqual({model: 'M350 RTK', serialNumber: 'SN-01', manufacturer: 'DJI'});
    });

    it('localizes duplicate serial number 409 conflict', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'UAV serial number already exists'}, {status: 409})));
        await expect(
            uavsService.createUav({model: 'M350', serialNumber: 'DUP', manufacturer: 'DJI'}),
        ).rejects.toMatchObject({
            status: 409,
            message: 'Số serial UAV này đã tồn tại.',
        });
    });
});
