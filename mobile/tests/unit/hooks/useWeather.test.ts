import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {weatherService} from '@/api/weather.api';
import {useForecastTimeline, useMissionWeather, usePointForecast} from '@/hooks/useWeather';
import {useAuth} from '@/providers/AuthContext';
import type {WeatherAssessment} from '@/shared/types/weather.types';
import {cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/weather.api', () => ({
    weatherService: {
        forecast: vi.fn(),
        forMission: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

const sampleAssessment = {
    severity: 'SAFE',
    temperatureC: 28,
    windSpeedMs: 4.2,
    precipProbability: 10,
} as unknown as WeatherAssessment;

describe('useWeather hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 7},
            status: 'signed-in',
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useForecastTimeline queries each requested timestamp when signed in with a point', async () => {
        vi.mocked(weatherService.forecast).mockResolvedValue(sampleAssessment);
        const point = {lat: 10.77, lng: 106.7};
        const times = [undefined, '2026-12-05T10:00:00Z'];

        const {result} = await renderHook(() => useForecastTimeline(point, times));

        await waitFor(() => {
            expect(result.current).toHaveLength(2);
            expect(result.current[0]?.isSuccess).toBe(true);
            expect(result.current[1]?.isSuccess).toBe(true);
        });

        expect(weatherService.forecast).toHaveBeenCalledTimes(2);
        expect(weatherService.forecast).toHaveBeenNthCalledWith(1, {lat: 10.77, lng: 106.7, at: undefined}, expect.any(AbortSignal));
        expect(weatherService.forecast).toHaveBeenNthCalledWith(2, {lat: 10.77, lng: 106.7, at: '2026-12-05T10:00:00Z'}, expect.any(AbortSignal));
    });

    test('usePointForecast stays disabled without point or user and fetches with serviceId when ready', async () => {
        vi.mocked(weatherService.forecast).mockResolvedValue(sampleAssessment);

        const disabled = await renderHook(() => usePointForecast(null, '2026-12-05T12:00:00Z', 3));
        expect(disabled.result.current.fetchStatus).toBe('idle');
        expect(weatherService.forecast).not.toHaveBeenCalled();

        const enabled = await renderHook(() => usePointForecast({lat: 21.02, lng: 105.85}, '2026-12-05T12:00:00Z', 3));
        await waitFor(() => {
            expect(enabled.result.current.data).toEqual(sampleAssessment);
        });
        expect(weatherService.forecast).toHaveBeenCalledWith(
            {lat: 21.02, lng: 105.85, at: '2026-12-05T12:00:00Z', serviceId: 3},
            expect.any(AbortSignal),
        );
    });

    test('useMissionWeather gates on enabled flag, user, and missionId', async () => {
        vi.mocked(weatherService.forMission).mockResolvedValue(sampleAssessment);

        const skipped = await renderHook(() => useMissionWeather(undefined));
        expect(skipped.result.current.fetchStatus).toBe('idle');

        const disabledByFlag = await renderHook(() => useMissionWeather(42, false));
        expect(disabledByFlag.result.current.fetchStatus).toBe('idle');

        const active = await renderHook(() => useMissionWeather(42, true));
        await waitFor(() => {
            expect(active.result.current.data).toEqual(sampleAssessment);
        });
        expect(weatherService.forMission).toHaveBeenCalledWith(42, expect.any(AbortSignal));
    });
});
