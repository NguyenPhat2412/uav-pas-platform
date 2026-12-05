// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {stationsService} from '@/api/stations.api';

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('stationsService', () => {
    it('wires station CRUD, status PATCH, and delete endpoints', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname + u.search,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({});
        }));

        await stationsService.listStations(1, 25);
        await stationsService.station(3);
        await stationsService.createStation({code: 'HN-1', name: 'Hòa Lạc', latitude: 21, longitude: 105});
        await stationsService.updateStation(3, {code: 'HN-1', name: 'Hòa Lạc 2', latitude: 21, longitude: 105});
        await stationsService.updateStationStatus(3, 'INACTIVE');
        await stationsService.deleteStation(3);

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/stations?page=1&size=25', body: undefined},
            {method: 'GET', path: '/api/v1/stations/3', body: undefined},
            {method: 'POST', path: '/api/v1/stations', body: {code: 'HN-1', name: 'Hòa Lạc', latitude: 21, longitude: 105}},
            {method: 'PUT', path: '/api/v1/stations/3', body: {code: 'HN-1', name: 'Hòa Lạc 2', latitude: 21, longitude: 105}},
            {method: 'PATCH', path: '/api/v1/stations/3/status', body: {status: 'INACTIVE'}},
            {method: 'DELETE', path: '/api/v1/stations/3', body: undefined},
        ]);
    });
});
