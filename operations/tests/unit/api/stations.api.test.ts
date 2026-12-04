import {describe, expect, it, vi} from 'vitest';
import {stationsService} from '@/api/stations.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/stations.api', () => {
    it('routes list, detail, create, update, status patch, and delete (204 and deactivated 200)', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return init.method === 'DELETE' ? new Response(null, {status: 204}) : json({id: 3});
        }));

        await stationsService.listStations(1, 50);
        await stationsService.station(3);
        await stationsService.createStation({code: 'ST-01', name: 'Trạm HN'});
        await stationsService.updateStation(3, {code: 'ST-01', name: 'Trạm HN v2'});
        await stationsService.updateStationStatus(3, 'INACTIVE');
        expect(await stationsService.deleteStation(3)).toBeUndefined();

        expect(calls).toEqual([
            {url: 'http://localhost:8080/api/v1/stations?page=1&size=50', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/stations/3', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/stations', method: 'POST', body: {code: 'ST-01', name: 'Trạm HN'}},
            {url: 'http://localhost:8080/api/v1/stations/3', method: 'PUT', body: {code: 'ST-01', name: 'Trạm HN v2'}},
            {url: 'http://localhost:8080/api/v1/stations/3/status', method: 'PATCH', body: {status: 'INACTIVE'}},
            {url: 'http://localhost:8080/api/v1/stations/3', method: 'DELETE', body: undefined},
        ]);
    });

    it('propagates 409 duplicate station code errors', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Station code already exists'}, 409)));
        await expect(stationsService.createStation({code: 'ST-01', name: 'Dup'})).rejects.toMatchObject({status: 409});
    });
});
