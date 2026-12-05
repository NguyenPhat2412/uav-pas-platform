import {afterEach, describe, expect, it, vi} from 'vitest';
import {airspaceService} from '@/api/airspace.api';

describe('api/airspace.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('sends listZones activeOnly flag, airspace check payload, and CRUD endpoints', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return new Response(JSON.stringify({id: 1}), {
                    status: 200,
                    headers: {'content-type': 'application/json'},
                });
            }),
        );

        const zonePayload = {
            code: 'NFZ-NB',
            name: 'Noi Bai',
            zoneType: 'PROHIBITED' as const,
            geometryType: 'CIRCLE' as const,
            centerLat: 21.2212,
            centerLng: 105.8072,
            radiusMeters: 5000,
            maxAltitudeMeters: 0,
            active: true,
        };

        await airspaceService.listZones();
        await airspaceService.listZones(false);
        await airspaceService.check({latitude: 21.02, longitude: 105.85, maxAltitudeMeters: 120});
        await airspaceService.createZone(zonePayload);
        await airspaceService.updateZone(7, zonePayload);
        await airspaceService.deleteZone(7);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/airspace/zones?activeOnly=true',
            'GET /api/v1/airspace/zones?activeOnly=false',
            'POST /api/v1/airspace/check',
            'POST /api/v1/airspace/zones',
            'PUT /api/v1/airspace/zones/7',
            'DELETE /api/v1/airspace/zones/7',
        ]);
        expect(JSON.parse(calls[2].body!)).toEqual({latitude: 21.02, longitude: 105.85, maxAltitudeMeters: 120});
        expect(JSON.parse(calls[3].body!)).toMatchObject({code: 'NFZ-NB', radiusMeters: 5000});
    });

    it('localizes AIRSPACE_ZONE_CODE_EXISTS on 409 conflict', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => Response.json({message: 'AIRSPACE_ZONE_CODE_EXISTS'}, {status: 409})),
        );

        await expect(
            airspaceService.createZone({
                code: 'NFZ-NB',
                name: 'Dup',
                zoneType: 'PROHIBITED',
                geometryType: 'CIRCLE',
                active: true,
            }),
        ).rejects.toMatchObject({
            status: 409,
            code: 'AIRSPACE_ZONE_CODE_EXISTS',
        });
    });
});
