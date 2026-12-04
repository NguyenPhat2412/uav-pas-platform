import {describe, expect, it, vi} from 'vitest';
import {TELEMETRY_POLL_MS, fleetMapService, telemetryService} from '@/api/telemetry.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/telemetry.api', () => {
    it('fetches fleet map, latest UAV telemetry (including 204 -> undefined), fleet telemetry, mission telemetry, and replay', async () => {
        expect(TELEMETRY_POLL_MS).toBe(5000);

        const urls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            urls.push(url);
            if (url.endsWith('/uavs/9/telemetry/latest')) return new Response(null, {status: 204});
            return json({ok: true});
        }));

        await fleetMapService.get();
        expect(await telemetryService.latest(9)).toBeUndefined();
        await telemetryService.fleet();
        await telemetryService.forMission(42);
        await telemetryService.replayForMission(42);

        expect(urls).toEqual([
            'http://localhost:8080/api/v1/dashboard/fleet-map',
            'http://localhost:8080/api/v1/uavs/9/telemetry/latest',
            'http://localhost:8080/api/v1/uavs/telemetry/latest',
            'http://localhost:8080/api/v1/missions/42/telemetry/latest',
            'http://localhost:8080/api/v1/missions/42/telemetry/replay',
        ]);
    });

    it('propagates 500 telemetry errors', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Error'}, 500)));
        await expect(telemetryService.fleet()).rejects.toMatchObject({status: 500});
    });
});
