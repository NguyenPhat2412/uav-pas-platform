import http from 'k6/http';
import {check, sleep} from 'k6';
import {Rate, Trend} from 'k6/metrics';

/**
 * UAV PAS Load Baseline Script (k6)
 *
 * Run via Docker (do NOT add k6 to project dependencies):
 *   docker run --rm -i \
 *     -e BASE_URL=http://host.docker.internal:18082 \
 *     -e LOAD_USERNAME=k6_load_tester \
 *     -e LOAD_PASSWORD='...' \
 *     grafana/k6 run - < deploy/load/smoke.js
 *
 * Safety:
 *   - Refuses to run against production domain (uav.all1.vn without a staging prefix).
 *   - Never invokes OTP or email-sending endpoints.
 */

const BASE_URL = (__ENV.BASE_URL || 'http://host.docker.internal:8080').trim().replace(/\/+$/, '');
const STAGE_DURATION = (__ENV.STAGE_DURATION || '2m').trim();
const LOAD_USERNAME = (__ENV.LOAD_USERNAME || '').trim();
const LOAD_PASSWORD = (__ENV.LOAD_PASSWORD || '').trim();

function assertNonProductionUrl(rawUrl) {
    const match = /^https?:\/\/([^/:?#]+)/i.exec(rawUrl);
    if (!match) {
        throw new Error(`Invalid BASE_URL "${rawUrl}": expected http:// or https:// URL.`);
    }
    const host = match[1].toLowerCase();
    const isProdDomain = host === 'uav.all1.vn' || host.endsWith('.uav.all1.vn');
    const hasStagingPrefix = /^staging[.-]/.test(host) || host.includes('-staging.');
    if (isProdDomain && !hasStagingPrefix) {
        throw new Error(
            `REFUSED: BASE_URL "${rawUrl}" targets production (${host}). ` +
                'Load tests may only run against local or staging environments.',
        );
    }
}

assertNonProductionUrl(BASE_URL);

const tier10Duration = new Trend('tier_10_http_req_duration', true);
const tier50Duration = new Trend('tier_50_http_req_duration', true);
const tier100Duration = new Trend('tier_100_http_req_duration', true);
const tier10Failed = new Rate('tier_10_http_req_failed');
const tier50Failed = new Rate('tier_50_http_req_failed');
const tier100Failed = new Rate('tier_100_http_req_failed');

function durationToSeconds(spec) {
    const m = /^(\d+)(s|m)$/i.exec(spec);
    if (!m) return 120;
    const n = parseInt(m[1], 10);
    return m[2].toLowerCase() === 'm' ? n * 60 : n;
}

const stageSec = durationToSeconds(STAGE_DURATION);

export const options = {
    scenarios: {
        tier_10_vus: {
            executor: 'constant-vus',
            vus: 10,
            duration: STAGE_DURATION,
            startTime: '0s',
            exec: 'runTier10',
            tags: {tier: '10'},
        },
        tier_50_vus: {
            executor: 'constant-vus',
            vus: 50,
            duration: STAGE_DURATION,
            startTime: `${stageSec}s`,
            exec: 'runTier50',
            tags: {tier: '50'},
        },
        tier_100_vus: {
            executor: 'constant-vus',
            vus: 100,
            duration: STAGE_DURATION,
            startTime: `${stageSec * 2}s`,
            exec: 'runTier100',
            tags: {tier: '100'},
        },
    },
    thresholds: {
        http_req_duration: ['p(95)<800'],
        http_req_failed: ['rate<0.01'],
    },
};

export function setup() {
    if (!LOAD_USERNAME || !LOAD_PASSWORD) {
        throw new Error(
            'LOAD_USERNAME and LOAD_PASSWORD must be provided to test authenticated mission listing.',
        );
    }
    const loginRes = http.post(
        `${BASE_URL}/api/v1/auth/login`,
        JSON.stringify({usernameOrEmail: LOAD_USERNAME, password: LOAD_PASSWORD}),
        {
            headers: {'Content-Type': 'application/json', Accept: 'application/json'},
            tags: {endpoint: 'auth_login'},
        },
    );
    const ok = check(loginRes, {
        'setup login HTTP 200': r => r.status === 200,
    });
    if (!ok) {
        throw new Error(`Setup login failed (HTTP ${loginRes.status}): ${loginRes.body}`);
    }
    const body = loginRes.json();
    const accessToken = body && body.accessToken;
    if (!accessToken) {
        throw new Error('Setup login succeeded but response did not include accessToken.');
    }
    return {accessToken};
}

function record(res, trend, failRate) {
    trend.add(res.timings.duration);
    failRate.add(res.status < 200 || res.status >= 400);
}

function executeIteration(data, trend, failRate) {
    const publicHeaders = {Accept: 'application/json'};
    const authHeaders = {
        Accept: 'application/json',
        Authorization: `Bearer ${data.accessToken}`,
    };

    const listingsRes = http.get(`${BASE_URL}/api/v1/public/marketplace/listings?page=0&size=12`, {
        headers: publicHeaders,
        tags: {endpoint: 'public_marketplace'},
    });
    check(listingsRes, {'marketplace public 200': r => r.status === 200});
    record(listingsRes, trend, failRate);

    const i18nRes = http.get(`${BASE_URL}/api/v1/public/i18n/vi`, {
        headers: publicHeaders,
        tags: {endpoint: 'public_i18n'},
    });
    check(i18nRes, {'i18n vi 200': r => r.status === 200});
    record(i18nRes, trend, failRate);

    const siteInfoRes = http.get(`${BASE_URL}/api/v1/public/site-info`, {
        headers: publicHeaders,
        tags: {endpoint: 'public_site_info'},
    });
    check(siteInfoRes, {'site-info 200': r => r.status === 200});
    record(siteInfoRes, trend, failRate);

    const missionsRes = http.get(`${BASE_URL}/api/v1/missions?page=0&size=10`, {
        headers: authHeaders,
        tags: {endpoint: 'missions_list'},
    });
    check(missionsRes, {'missions list 200': r => r.status === 200});
    record(missionsRes, trend, failRate);

    sleep(0.5);
}

export function runTier10(data) {
    executeIteration(data, tier10Duration, tier10Failed);
}

export function runTier50(data) {
    executeIteration(data, tier50Duration, tier50Failed);
}

export function runTier100(data) {
    executeIteration(data, tier100Duration, tier100Failed);
}
