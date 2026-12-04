import {describe, expect, it} from 'vitest';
import {
    WEATHER_PROVIDERS,
    canSubmitWeatherProvider,
    toWeatherProviderPayload,
    weatherProviderDraftFromSettings,
    weatherProviderFieldErrors,
} from '@/forms/weather-provider-form';

describe('forms/weather-provider-form', () => {
    it('hydrates draft without exposing stored apiKey, validates TTL, and supports removeKey', () => {
        expect(WEATHER_PROVIDERS).toEqual(['OPEN_METEO', 'OPENWEATHERMAP']);
        const draft = weatherProviderDraftFromSettings({
            provider: 'OPENWEATHERMAP',
            cacheTtlMinutes: 20,
            enforcePreflightBlock: true,
        } as never);

        expect(draft).toEqual({
            provider: 'OPENWEATHERMAP',
            apiKey: '',
            cacheTtlMinutes: '20',
            enforcePreflightBlock: true,
        });
        expect(canSubmitWeatherProvider(draft)).toBe(true);
        expect(canSubmitWeatherProvider({...draft, cacheTtlMinutes: '   '})).toBe(false);
        expect(canSubmitWeatherProvider({...draft, cacheTtlMinutes: 'abc'})).toBe(false);

        expect(toWeatherProviderPayload({...draft, apiKey: '  owm-key  ', cacheTtlMinutes: '30.9'})).toEqual({
            provider: 'OPENWEATHERMAP',
            apiKey: 'owm-key',
            cacheTtlMinutes: 30,
            enforcePreflightBlock: true,
        });
        expect(toWeatherProviderPayload({...draft, apiKey: '   '}).apiKey).toBeUndefined();
        expect(toWeatherProviderPayload(draft, {removeKey: true, fallbackTtl: 10})).toMatchObject({
            apiKey: '',
            cacheTtlMinutes: 20,
        });
        expect(
            toWeatherProviderPayload({...draft, cacheTtlMinutes: 'bad'}, {fallbackTtl: 12}).cacheTtlMinutes,
        ).toBe(12);

        expect(weatherProviderFieldErrors({fields: {cacheTtlMinutes: '1..120'}})).toEqual({
            cacheTtlMinutes: '1..120',
        });
        expect(weatherProviderFieldErrors({})).toBeNull();
    });
});
