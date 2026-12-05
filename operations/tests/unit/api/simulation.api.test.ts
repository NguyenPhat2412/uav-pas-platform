import {describe, expect, it, vi} from 'vitest';
import {SIMULATION_POLL_MS, simulationService} from '@/api/simulation.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/simulation.api', () => {
    it('routes sessions, runs, start, rehearseMission query params, command, stop, and surveyPlan', async () => {
        expect(SIMULATION_POLL_MS).toBe(1000);

        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return init.method === 'DELETE' ? new Response(null, {status: 204}) : json({ok: true});
        }));

        await simulationService.list();
        await simulationService.runs();
        await simulationService.runs({uavId: 4, missionId: 12});
        await simulationService.start({uavId: 4, missionId: 12} as never);
        await simulationService.rehearseMission({missionId: 12});
        await simulationService.rehearseMission({missionId: 12, windSpeedMs: 8.5, windDirectionDeg: 180, timeScale: 4});
        await simulationService.command({uavId: 4, command: 'RTH' as never});
        await simulationService.stop(4);
        await simulationService.surveyPlan({vertices: []} as never);

        expect(calls).toEqual([
            {url: 'http://localhost:8080/api/v1/simulation/sessions', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/simulation/runs', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/simulation/runs?uavId=4&missionId=12', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/simulation/sessions', method: 'POST', body: {uavId: 4, missionId: 12}},
            {url: 'http://localhost:8080/api/v1/simulation/rehearse-mission/12', method: 'POST', body: undefined},
            {
                url: 'http://localhost:8080/api/v1/simulation/rehearse-mission/12?windSpeedMs=8.5&windDirectionDeg=180&timeScale=4',
                method: 'POST',
                body: undefined,
            },
            {url: 'http://localhost:8080/api/v1/simulation/sessions/4/commands', method: 'POST', body: {command: 'RTH'}},
            {url: 'http://localhost:8080/api/v1/simulation/sessions/4', method: 'DELETE', body: undefined},
            {url: 'http://localhost:8080/api/v1/simulation/survey-plan', method: 'POST', body: {vertices: []}},
        ]);
    });

    it('propagates 409/500 simulator errors', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Already running'}, 409)));
        await expect(simulationService.start({uavId: 4} as never)).rejects.toMatchObject({status: 409});
    });
});
