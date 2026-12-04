import {describe, expect, it, vi} from 'vitest';
import {uavsService} from '@/api/uavs.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/uavs.api (real apiClient)', () => {
    it('routes listUavs, uav detail, uavHistory, healthAnalytics, createUav, and assignUav', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({ok: true});
        }));

        await uavsService.listUavs(1, 50);
        await uavsService.uav(8);
        await uavsService.uavHistory(8, 2);
        await uavsService.healthAnalytics();
        await uavsService.createUav({model: 'M350', serialNumber: 'SN-1', manufacturer: 'DJI'});
        await uavsService.assignUav(8, 3);

        expect(calls).toEqual([
            {url: 'http://localhost:8080/api/v1/uavs?page=1&size=50', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/uavs/8', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/uavs/8/history?page=2&size=20', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/uavs/health-analytics', method: 'GET', body: undefined},
            {
                url: 'http://localhost:8080/api/v1/uavs',
                method: 'POST',
                body: {model: 'M350', serialNumber: 'SN-1', manufacturer: 'DJI'},
            },
            {url: 'http://localhost:8080/api/v1/uavs/8/station/3', method: 'PUT', body: undefined},
        ]);
    });

    it('propagates 409 stale status errors during UAV maintenance transitions', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({code: 'MAINTENANCE_UAV_STATE_CHANGED', message: 'Stale'}, 409)));
        await expect(uavsService.maintenanceUav({id: 8, reason: 'Pin', expectedStatus: 'AVAILABLE'})).rejects.toMatchObject({
            status: 409,
            code: 'MAINTENANCE_UAV_STATE_CHANGED',
        });
    });
});
