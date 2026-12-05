import {describe, expect, it, vi} from 'vitest';
import {airspaceService} from '@/api/airspace.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/airspace.api', () => {
    it('routes listZones, check, createZone, updateZone, and deleteZone with expected HTTP methods and payloads', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return init.method === 'DELETE' ? new Response(null, {status: 204}) : json({ok: true});
        }));

        await airspaceService.listZones();
        await airspaceService.listZones(false);
        await airspaceService.check({latitude: 21.02, longitude: 105.83, altitudeAglMeters: 120} as never);
        await airspaceService.createZone({code: 'NFZ-1', name: 'Nội Bài'} as never);
        await airspaceService.updateZone(7, {code: 'NFZ-1', name: 'Nội Bài v2'} as never);
        await airspaceService.deleteZone(7);

        expect(calls).toEqual([
            {url: 'http://localhost:8080/api/v1/airspace/zones?activeOnly=true', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/airspace/zones?activeOnly=false', method: 'GET', body: undefined},
            {
                url: 'http://localhost:8080/api/v1/airspace/check',
                method: 'POST',
                body: {latitude: 21.02, longitude: 105.83, altitudeAglMeters: 120},
            },
            {url: 'http://localhost:8080/api/v1/airspace/zones', method: 'POST', body: {code: 'NFZ-1', name: 'Nội Bài'}},
            {url: 'http://localhost:8080/api/v1/airspace/zones/7', method: 'PUT', body: {code: 'NFZ-1', name: 'Nội Bài v2'}},
            {url: 'http://localhost:8080/api/v1/airspace/zones/7', method: 'DELETE', body: undefined},
        ]);
    });

    it('propagates 409 zone conflict with localized airspace error code', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'AIRSPACE_ZONE_CODE_EXISTS'}, 409)));
        await expect(airspaceService.createZone({code: 'DUP'} as never)).rejects.toMatchObject({
            status: 409,
            code: 'AIRSPACE_ZONE_CODE_EXISTS',
        });
    });
});
