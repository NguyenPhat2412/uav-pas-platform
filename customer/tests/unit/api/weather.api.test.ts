// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {weatherService} from '@/api/weather.api';

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('weatherService', () => {
    it('wires forecast query params, mission weather, stations weather, and admin provider settings', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname + u.search,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({});
        }));

        await weatherService.forecast({lat: 21.0285, lng: 105.8542, at: '2026-07-01T08:00', serviceId: 3});
        await weatherService.forMission(42);
        await weatherService.stations();
        await weatherService.providerSettings();
        await weatherService.updateProvider({provider: 'OPEN_METEO', cacheTtlMinutes: 30, enforcePreflightBlock: true});

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/weather/forecast?lat=21.0285&lng=105.8542&at=2026-07-01T08%3A00&serviceId=3', body: undefined},
            {method: 'GET', path: '/api/v1/weather/missions/42', body: undefined},
            {method: 'GET', path: '/api/v1/weather/stations', body: undefined},
            {method: 'GET', path: '/api/v1/admin/weather/provider', body: undefined},
            {
                method: 'PUT',
                path: '/api/v1/admin/weather/provider',
                body: {provider: 'OPEN_METEO', cacheTtlMinutes: 30, enforcePreflightBlock: true},
            },
        ]);
    });
});
