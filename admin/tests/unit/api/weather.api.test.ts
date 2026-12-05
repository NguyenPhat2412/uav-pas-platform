import {afterEach, describe, expect, it, vi} from 'vitest';
import {weatherService} from '@/api/weather.api';

describe('api/weather.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('queries forecast coordinates, mission weather, station summaries, and admin provider config', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({ok: true});
            }),
        );

        await weatherService.forecast({lat: 21.0285, lng: 105.8542, at: '2026-12-05T08:00:00Z', serviceId: 3});
        await weatherService.forMission(44);
        await weatherService.stations();
        await weatherService.providerSettings();
        await weatherService.updateProvider({provider: 'OPEN_METEO', cacheTtlSeconds: 600} as never);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/weather/forecast?lat=21.0285&lng=105.8542&at=2026-12-05T08%3A00%3A00Z&serviceId=3',
            'GET /api/v1/weather/missions/44',
            'GET /api/v1/weather/stations',
            'GET /api/v1/admin/weather/provider',
            'PUT /api/v1/admin/weather/provider',
        ]);
        expect(JSON.parse(calls[4].body!)).toEqual({provider: 'OPEN_METEO', cacheTtlSeconds: 600});
    });

    it('propagates 503 when upstream weather provider fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response('Unavailable', {status: 503})));
        await expect(weatherService.stations()).rejects.toMatchObject({status: 503});
    });
});
