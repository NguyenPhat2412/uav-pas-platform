import {afterEach, describe, expect, it, vi} from 'vitest';
import {TELEMETRY_POLL_MS, fleetMapService, telemetryService} from '@/api/telemetry.api';

describe('api/telemetry.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('fetches fleet map, latest telemetry (handling 204 undefined), fleet telemetry, and mission replay', async () => {
        const calls: Array<{url: string; method: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({url, method: init.method ?? 'GET'});
                if (url.endsWith('/uavs/9/telemetry/latest')) {
                    return new Response(null, {status: 204});
                }
                return Response.json({ok: true});
            }),
        );

        expect(TELEMETRY_POLL_MS).toBe(5000);
        await fleetMapService.get();
        expect(await telemetryService.latest(9)).toBeUndefined();
        await telemetryService.fleet();
        await telemetryService.forMission(12);
        await telemetryService.replayForMission(12);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
            'GET /api/v1/dashboard/fleet-map',
            'GET /api/v1/uavs/9/telemetry/latest',
            'GET /api/v1/uavs/telemetry/latest',
            'GET /api/v1/missions/12/telemetry/latest',
            'GET /api/v1/missions/12/telemetry/replay',
        ]);
    });

    it('propagates 500 error on replay endpoint', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Error'}, {status: 500})));
        await expect(telemetryService.replayForMission(12)).rejects.toMatchObject({status: 500});
    });
});
