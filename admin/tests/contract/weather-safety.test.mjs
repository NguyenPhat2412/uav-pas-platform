import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync, readFileSync, readdirSync} from 'node:fs';

const root = new URL('../../', import.meta.url);
const resolvePortalUrl = p => {
    for (const prefix of ['./', '../customer/', '../operations/']) {
        const u = new URL(`${prefix}${p}`, root);
        if (existsSync(u)) return u;
    }
    return new URL(p, root);
};
const read = path => readFileSync(resolvePortalUrl(path), 'utf8');
const json = path => JSON.parse(read(path));
const weatherFiles = dir => {
    if (dir === 'components') {
        return readdirSync(new URL(`src/${dir}/weather`, root)).map(name => `src/${dir}/weather/${name}`);
    }
    const flatByLayer = {
        api: ['src/api/weather.api.ts'],
        hooks: ['src/hooks/useWeather.ts', 'src/hooks/useWeatherAdmin.ts', 'src/hooks/weather-query-keys.ts'],
        utils: ['src/utils/clearance.ts', 'src/utils/conditions.ts', 'src/utils/flight-window.ts', 'src/utils/sky-theme.ts'],
    };
    return (flatByLayer[dir] ?? []).filter(file => existsSync(resolvePortalUrl(file)));
};

const hasBackend = existsSync(new URL('../../backend/src/main/java/com/uav/platform/config/ApiRoutes.java', root));

test('Weather: routes match the backend ApiRoutes.Weather contract', () => {
    if (hasBackend) {
        const java = read('../backend/src/main/java/com/uav/platform/config/ApiRoutes.java');
        assert.match(java, /BASE = API_V1_PREFIX \+ "\/weather"/);
        assert.match(java, /ADMIN_PROVIDER = API_V1_PREFIX \+ "\/admin\/weather\/provider"/);
    }
});

test('Weather: requests go through the shared API client, never fetch or the retired browser client', () => {
    const api = read('src/api/weather.api.ts');
    assert.match(api, /from '@\/lib\/api'/);
    assert.match(api, /API_ROUTES\.weather\.forecast/);
    for (const file of [...weatherFiles('api'), ...weatherFiles('hooks'), ...weatherFiles('components')]) {
        assert.doesNotMatch(read(file), /\bfetch\s*\(/, file);
    }
    assert.match(read('src/hooks/useSiteWeather.ts'), /useMissionWeather/);
    assert.doesNotMatch(read('src/hooks/useSiteWeather.ts'), /external\/weather/);
});

test('Weather: UI follows the design system (no green, no pill badges)', () => {
    for (const file of [...weatherFiles('components'), ...weatherFiles('utils')]) {
        const source = read(file);
        assert.doesNotMatch(source, /\b(emerald|green|teal)-\d/, file);
        assert.doesNotMatch(source, /rounded-full/, file);
    }
    const tones = read('src/utils/clearance.ts');
    assert.match(tones, /GO: 'bg-sky-50 text-uav-blue border-sky-200'/);
    assert.match(tones, /CAUTION: 'bg-amber-50 text-amber-800 border-amber-200'/);
    assert.match(tones, /NO_GO: 'bg-red-50 text-danger border-red-200'/);
});

test('Weather: every locale carries the same weather, error, label and alert keys', () => {
    const flat = (value, prefix = '') => Object.entries(value).flatMap(([key, child]) =>
        child && typeof child === 'object' ? flat(child, `${prefix}${key}.`) : [`${prefix}${key}`]);
    const keys = locale => ({
        weather: flat(json(`src/messages/${locale}.json`).weather).sort(),
        apiError: json(`src/messages/sections/opsMissions/${locale}.json`).opsMissions.apiErrors.MISSION_WEATHER_UNSAFE,
        alert: json(`src/messages/sections/adminPlatform/${locale}.json`).adminPlatform.alerts.messages.MISSION_WEATHER_HAZARD,
        labels: Object.keys(json(`src/messages/sections/adminPlatform/${locale}.json`).adminPlatform.settings.labels).filter(k => k.startsWith('uav_safety_')).sort(),
    });
    const vi = keys('vi');
    for (const locale of ['en', 'ja']) {
        const other = keys(locale);
        assert.deepEqual(other.weather, vi.weather, `${locale} weather keys`);
        assert.deepEqual(other.labels, vi.labels, `${locale} safety labels`);
        assert.ok(other.apiError && other.alert, locale);
    }
    for (const code of ['WIND_LIMIT_EXCEEDED', 'WIND_GUST_EXCEEDED', 'PRECIPITATION_UNSAFE', 'VISIBILITY_TOO_LOW', 'GEOMAGNETIC_STORM',
        'WIND_NEAR_LIMIT', 'WIND_GUST_HIGH', 'RAIN_PROBABILITY_HIGH', 'VISIBILITY_MODERATE', 'KP_ELEVATED',
        'WEATHER_SOURCE_UNAVAILABLE', 'FORECAST_OUT_OF_RANGE', 'MISSION_LOCATION_MISSING']) {
        assert.ok(vi.weather.includes(`preflight.reasons.${code}`), code);
    }
    for (const level of ['GO', 'CAUTION', 'NO_GO', 'UNAVAILABLE']) assert.ok(vi.weather.includes(`preflight.clearance.${level}`), level);
    assert.deepEqual(vi.labels.filter(k => /gust|visibility|precipitation|kp/.test(k)),
        ['uav_safety_max_kp_index', 'uav_safety_max_precipitation_mm', 'uav_safety_max_wind_gust_limit', 'uav_safety_min_visibility_meters']);
    assert.match(read('src/components/mission/operations/OperationsMissionDetail.tsx'), /'MISSION_WEATHER_UNSAFE'/);
});

test('Weather: the three portals render the shared preflight card', () => {
    assert.match(read('src/components/mission/customer/SiteWeather.tsx'), /PreflightWeatherCard/);
    assert.match(read('src/components/mission/customer/CustomerMissionCreate.tsx'), /MissionWeatherAdvisor/);
    assert.match(read('src/components/mission/customer/CustomerMissionEdit.tsx'), /MissionWeatherAdvisor/);
    assert.match(read('src/components/mission/operations/OperationsMissionDetail.tsx'), /PreflightWeatherCard/);
    assert.match(read('src/components/station/StationPanel.tsx'), /useStationsWeather\(\)/);
    assert.match(read('src/components/settings/AdminSettingsPanel.tsx'), /WeatherProviderSettingsSection/);
    assert.doesNotMatch(read('src/types/weather.types.ts'), /apiKeyCipher/);
});
