import {describe, expect, it, vi} from 'vitest';
import {weatherService} from '@/api/weather.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/weather.api', () => {
    it('routes forecast query, mission weather, station weather, and admin weather provider settings', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({ok: true});
        }));

        await weatherService.forecast({lat: 21.02, lng: 105.83, at: '2026-06-01T09:00', serviceId: 2});
        await weatherService.forMission(42);
        await weatherService.stations();
        await weatherService.providerSettings();
        await weatherService.updateProvider({provider: 'OPEN_METEO'} as never);

        expect(calls).toEqual([
            {
                url: 'http://localhost:8080/api/v1/weather/forecast?lat=21.02&lng=105.83&at=2026-06-01T09%3A00&serviceId=2',
                method: 'GET',
                body: undefined,
            },
            {url: 'http://localhost:8080/api/v1/weather/missions/42', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/weather/stations', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/admin/weather/provider', method: 'GET', body: undefined},
            {url: 'http://localhost:8080/api/v1/admin/weather/provider', method: 'PUT', body: {provider: 'OPEN_METEO'}},
        ]);
    });

    it('propagates 503 upstream weather provider errors', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Weather unavailable'}, 503)));
        await expect(weatherService.forMission(42)).rejects.toMatchObject({status: 503});
    });
});
