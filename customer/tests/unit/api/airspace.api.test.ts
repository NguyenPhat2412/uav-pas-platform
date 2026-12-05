// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {airspaceService} from '@/api/airspace.api';

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('airspaceService', () => {
    it('wires listZones activeOnly flag, check, createZone, updateZone, and deleteZone', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({method: init.method ?? 'GET', path: u.pathname + u.search});
            return json({});
        }));

        await airspaceService.listZones();
        await airspaceService.listZones(false);
        await airspaceService.check({areaType: 'POINT', takeoffLatitude: 21, takeoffLongitude: 105, altitudeAglMeters: 80});
        await airspaceService.createZone({code: 'Z1'} as never);
        await airspaceService.updateZone(7, {code: 'Z1'} as never);
        await airspaceService.deleteZone(7);

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/airspace/zones?activeOnly=true'},
            {method: 'GET', path: '/api/v1/airspace/zones?activeOnly=false'},
            {method: 'POST', path: '/api/v1/airspace/check'},
            {method: 'POST', path: '/api/v1/airspace/zones'},
            {method: 'PUT', path: '/api/v1/airspace/zones/7'},
            {method: 'DELETE', path: '/api/v1/airspace/zones/7'},
        ]);
    });
});
