import {describe, expect, it, vi} from 'vitest';
import {sarService} from '@/api/sar.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/sar.api', () => {
    it('routes missions, detections, tasks, verify, dispatchRescue, returnToHome, and flightPlan with defaults', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({ok: true});
        }));

        await sarService.missions();
        await sarService.missions(true);
        await sarService.detections(10);
        await sarService.tasks(10);
        await sarService.verify(55, true);
        await sarService.dispatchRescue(10, {uavId: 3, lat: 21.0, lng: 105.8});
        await sarService.returnToHome(10);
        await sarService.flightPlan(10, 21.0, 105.8);

        expect(calls).toEqual([
            {url: 'http://localhost:8080/api/v1/sar/missions?includeClosed=false', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/sar/missions?includeClosed=true', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/ai/missions/10/detections', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/ai/missions/10/tasks', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/ai/detections/55/verify', method: 'PATCH', body: {verified: true}},
            {url: 'http://localhost:8080/api/v1/sar/missions/10/dispatch-rescue', method: 'POST', body: {uavId: 3, lat: 21.0, lng: 105.8}},
            {url: 'http://localhost:8080/api/v1/sar/missions/10/return-to-home', method: 'POST', body: undefined},
            {
                url: 'http://localhost:8080/api/v1/sar/flight-plan',
                method: 'POST',
                body: {missionId: 10, lkpLat: 21.0, lkpLng: 105.8, sweepWidthMeters: 60, maxLegs: 12},
            },
        ]);
    });

    it('propagates 403/500 SAR errors', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Forbidden'}, 403)));
        await expect(sarService.returnToHome(10)).rejects.toMatchObject({status: 403});
    });
});
