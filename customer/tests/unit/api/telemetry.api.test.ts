// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {fleetMapService, telemetryService} from '@/api/telemetry.api';

describe('fleetMapService and telemetryService', () => {
    it('fetches fleet map, latest telemetry (including 204 undefined), fleet list, mission telemetry, and replay', async () => {
        const paths: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            paths.push(path);
            if (path.endsWith('/telemetry/latest')) return new Response(null, {status: 204});
            return new Response(JSON.stringify({ok: true}), {status: 200, headers: {'content-type': 'application/json'}});
        }));

        await fleetMapService.get();
        expect(await telemetryService.latest(9)).toBeUndefined();
        await telemetryService.fleet();
        expect(await telemetryService.forMission(12)).toBeUndefined();
        await telemetryService.replayForMission(12);

        expect(paths).toEqual([
            '/api/v1/dashboard/fleet-map',
            '/api/v1/uavs/9/telemetry/latest',
            '/api/v1/uavs/telemetry/latest',
            '/api/v1/missions/12/telemetry/latest',
            '/api/v1/missions/12/telemetry/replay',
        ]);
    });
});
