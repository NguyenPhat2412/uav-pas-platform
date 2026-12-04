// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {weatherKeys} from '@/hooks/weather-query-keys';
import {
    useForecastAssessment,
    useForecastTimeline,
    useMissionWeather,
    useStationsWeather,
    useUpdateWeatherProvider,
    useWeatherProvider,
} from '@/hooks/useWeather';

const authState = {
    user: {id: 11} as { id: number } | null,
    permissionsReady: true,
    perms: new Set<string>(['STATION_VIEW', 'USER_PERMISSION_MANAGE']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (perm: string) => authState.perms.has(perm),
    }),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function createWrapper(client?: QueryClient) {
    const qc = client ?? new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    function Wrapper({children}: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return {qc, Wrapper};
}

describe('hooks/useWeather', () => {
    beforeEach(() => {
        authState.user = {id: 11};
        authState.permissionsReady = true;
        authState.perms = new Set(['STATION_VIEW', 'USER_PERMISSION_MANAGE']);
    });

    afterEach(cleanup);

    it('fetches forecast, timeline, mission weather, station weather, and provider settings with proper guards', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/missions/7/weather') || url.includes('/weather/missions/7')) return json({verdict: 'GO'});
            if (url.includes('/stations')) return json([{stationId: 1, verdict: 'GO'}]);
            if (url.includes('/provider')) return json({provider: 'OPEN_METEO', cacheTtlSeconds: 300});
            return json({verdict: 'CAUTION', windSpeedMs: 7.2});
        });
        vi.stubGlobal('fetch', fetchMock);

        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            nullForecast: useForecastAssessment(null),
            forecast: useForecastAssessment({lat: 16.05, lng: 108.2}),
            timeline: useForecastTimeline({lat: 16.05, lng: 108.2}, [undefined, '2026-06-01T10:00:00Z']),
            mission: useMissionWeather(7),
            stations: useStationsWeather(),
            provider: useWeatherProvider(),
        }), {wrapper: Wrapper});

        expect(result.current.nullForecast.fetchStatus).toBe('idle');

        await waitFor(() => {
            expect(result.current.forecast.data).toMatchObject({verdict: 'CAUTION'});
            expect(result.current.timeline).toHaveLength(2);
            expect(result.current.timeline[0].data).toMatchObject({verdict: 'CAUTION'});
            expect(result.current.mission.data).toMatchObject({verdict: 'GO'});
            expect(result.current.stations.data).toHaveLength(1);
            expect(result.current.provider.data).toMatchObject({provider: 'OPEN_METEO'});
        });
    });

    it('updates provider cache and invalidates non-provider weather assessments on update', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({provider: 'WEATHERAPI', cacheTtlSeconds: 600})));

        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        const {result} = renderHook(() => useUpdateWeatherProvider(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync({provider: 'WEATHERAPI', cacheTtlSeconds: 600} as never);
        });

        expect(qc.getQueryData(weatherKeys.provider(11))).toEqual({provider: 'WEATHERAPI', cacheTtlSeconds: 600});
        expect(invalidateSpy).toHaveBeenCalledWith(expect.objectContaining({
            queryKey: weatherKeys.all(11),
        }));
    });
});
