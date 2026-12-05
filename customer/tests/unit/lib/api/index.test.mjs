import assert from 'node:assert/strict';
import {beforeEach, test, vi} from 'vitest';
import * as api from '@/lib/api';

const user = {id: 1, username: 'alpha', email: 'alpha@example.test', status: 'ACTIVE'};
const response = (body, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json'}
});
const deferred = () => {
    let resolve;
    const promise = new Promise(r => {
        resolve = r;
    });
    return {promise, resolve};
};

const setSession = session => {
    if (api.setAuthSession) return api.setAuthSession(session);
    for (const [key, value] of [['token', session?.accessToken], ['refreshToken', session?.refreshToken]]) {
        if (value) localStorage.setItem(key, value); else localStorage.removeItem(key);
    }
};

beforeEach(() => {
    const data = new Map();
    globalThis.localStorage = {
        getItem: k => data.get(k) ?? null,
        setItem: (k, v) => data.set(k, v),
        removeItem: k => data.delete(k)
    };
    globalThis.window = Object.assign(new EventTarget(), {localStorage: globalThis.localStorage});
    setSession({accessToken: 'old', refreshToken: 'refresh-old', user});
});

test('concurrent expired requests share one refresh and retry with the new token', async () => {
    let refreshes = 0;
    globalThis.fetch = async (url, options) => {
        if (url.endsWith('/auth/refresh')) {
            refreshes++;
            return response({accessToken: 'new', refreshToken: 'refresh-new', user});
        }
        return new Headers(options.headers).get('authorization') === 'Bearer new' ? response({private: 'alpha'}) : response({message: 'expired'}, 401);
    };
    const values = await Promise.all([api.apiClient.get('/one'), api.apiClient.get('/two')]);
    assert.equal(refreshes, 1);
    assert.deepEqual(values, [{private: 'alpha'}, {private: 'alpha'}]);
});

test('logout during refresh cannot restore the previous session', async () => {
    const pending = deferred();
    const started = deferred();
    globalThis.fetch = async url => {
        if (url.endsWith('/auth/refresh')) {
            started.resolve();
            return pending.promise;
        }
        return response({}, 401);
    };
    const request = api.apiClient.get('/private');
    await started.promise;
    setSession(null);
    pending.resolve(response({accessToken: 'stale', refreshToken: 'stale', user}));
    await assert.rejects(request);
    assert.equal(localStorage.getItem('token'), null);
});

test('late response from previous account is rejected after an account change', async () => {
    const pending = deferred();
    globalThis.fetch = () => pending.promise;
    const request = api.apiClient.get('/private');
    setSession({accessToken: 'beta', user: {...user, id: 2, username: 'beta'}});
    pending.resolve(response({private: 'alpha'}));
    await assert.rejects(request, error => error.name === 'AbortError');
});

test('failed refresh clears credentials and tells the UI that the session ended', async () => {
    let ended = false;
    window.addEventListener('uav:session', event => {
        if (!event.detail) ended = true;
    });
    globalThis.fetch = async () => response({message: 'revoked'}, 401);
    await assert.rejects(api.apiClient.get('/private'), error => error.status === 401);
    assert.equal(localStorage.getItem('token'), null);
    assert.equal(localStorage.getItem('refreshToken'), null);
    assert.equal(ended, true);
});

test('a forbidden retry reports 403 rather than the original expired-token error', async () => {
    globalThis.fetch = async (url, options) => {
        if (url.endsWith('/auth/refresh')) return response({accessToken: 'new', user});
        return new Headers(options.headers).get('authorization') === 'Bearer new' ? response({message: 'permission revoked'}, 403) : response({}, 401);
    };
    await assert.rejects(api.apiClient.get('/private'), error => error.status === 403 && error.message === 'permission revoked');
});

test('rate limiting (429) reads as a plain retry-later message, not a generic failure', async () => {
    globalThis.fetch = async () => response({message: 'Too Many Requests'}, 429);
    await assert.rejects(api.apiClient.post('/api/v1/auth/login', {}), error =>
        error.status === 429 && error.code === 'RATE_LIMITED' && error.message === 'Bạn thử quá nhiều lần, vui lòng đợi vài phút.');
});

test('a refused refresh keeps the session when another tab already refreshed it', async () => {
    let ended = false;
    window.addEventListener('uav:session', event => {
        if (!event.detail) ended = true;
    });
    let refreshed = false;
    globalThis.fetch = async url => {
        if (url.endsWith('/auth/refresh')) {
            refreshed = true;
            return response({message: 'refresh token already rotated'}, 401);
        }
        if (url.endsWith('/auth/me')) return response(user);
        // The other tab's new cookies authenticate the retry.
        return refreshed ? response({private: 'alpha'}) : response({}, 401);
    };
    assert.deepEqual(await api.apiClient.get('/private'), {private: 'alpha'});
    assert.equal(ended, false);
});

test('signing in and out tells other tabs through uav_session', () => {
    setSession({accessToken: 'a', user: {...user, id: 7}});
    assert.match(localStorage.getItem('uav_session'), /^7:\d+$/);
    setSession(null);
    assert.equal(localStorage.getItem('uav_session'), null);
});

test('a known sign-out is remembered until any sign-in, so page loads can skip the auth round-trips', () => {
    setSession(null);
    assert.equal(api.knownSignedOut(), true);
    setSession({accessToken: 'a', user: {...user, id: 9}});
    assert.equal(api.knownSignedOut(), false);
    assert.equal(localStorage.getItem('uav_signed_out'), null);
    // Another tab signing in sets uav_session, which overrides a stale signed-out flag.
    localStorage.setItem('uav_signed_out', '1');
    assert.equal(api.knownSignedOut(), false);
});

test('without a session anywhere a refused refresh does not ask /auth/me a second time', async () => {
    setSession(null);
    const asked = [];
    globalThis.fetch = async url => {
        asked.push(new URL(url).pathname);
        return url.endsWith('/auth/refresh') ? response({message: 'no refresh token'}, 400) : response({}, 401);
    };
    await assert.rejects(api.apiClient.get('/api/v1/auth/me'), error => error.status === 401);
    assert.deepEqual(asked, ['/api/v1/auth/me', '/api/v1/auth/refresh']);
    assert.equal(api.knownSignedOut(), true);
});

async function loadApiWithOrigin(origin) {
    const prevUrl = process.env.NEXT_PUBLIC_API_URL;
    process.env.NEXT_PUBLIC_API_URL = origin;
    vi.resetModules();
    try {
        return await import('@/lib/api');
    } finally {
        if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
        else process.env.NEXT_PUBLIC_API_URL = prevUrl;
    }
}

test('application: credentials and session recovery stay on the configured API origin', async () => {
    const api = await loadApiWithOrigin('http://localhost:18080');
    const original = {fetch: globalThis.fetch, window: globalThis.window, localStorage: globalThis.localStorage};
    const data = new Map();
    globalThis.localStorage = {
        getItem: k => data.get(k) ?? null,
        setItem: (k, v) => data.set(k, v),
        removeItem: k => data.delete(k)
    };
    globalThis.window = Object.assign(new EventTarget(), {localStorage});
    let permissionEvents = 0;
    window.addEventListener('uav:permissions', () => permissionEvents++);
    api.setAuthSession({accessToken: 'synthetic-access', refreshToken: 'synthetic-refresh'});
    try {
        const calls = [];
        let status = 200;
        globalThis.fetch = async (url, options) => {
            calls.push({url, headers: new Headers(options.headers)});
            return new Response('', {status});
        };
        for (const endpoint of ['/api/v1/missions', 'http://localhost:18080/api/v1/missions']) {
            await api.apiRequest(endpoint);
            assert.equal(calls.at(-1).headers.get('authorization'), 'Bearer synthetic-access');
        }
        for (const url of ['http://localhost:9014/bucket/synthetic', 'https://localhost:18080/bucket/synthetic', 'http://localhost.evil.test:18080/bucket/synthetic']) {
            await api.apiRequest(url, {
                method: 'PUT',
                body: 'synthetic media',
                headers: {'Content-Type': 'text/plain'}
            });
            assert.equal(calls.at(-1).headers.get('authorization'), null);
            assert.equal(calls.at(-1).headers.get('content-type'), 'text/plain');
        }
        for (status of [401, 403]) {
            const before = calls.length;
            await assert.rejects(api.apiRequest('http://localhost:9014/bucket/synthetic'), e => e.status === status);
            assert.equal(calls.length, before + 1, 'storage errors must not trigger an API refresh/retry');
            assert.equal(calls.at(-1).headers.get('authorization'), null);
        }
        assert.equal(permissionEvents, 0, 'storage errors do not invalidate API permissions');
        assert.equal(localStorage.getItem('token'), 'synthetic-access');
        assert.equal(localStorage.getItem('refreshToken'), 'synthetic-refresh');
        let refreshes = 0;
        globalThis.fetch = async (url, options) => {
            if (url.endsWith('/auth/refresh')) {
                refreshes++;
                return Response.json({accessToken: 'synthetic-new', refreshToken: 'synthetic-new-refresh'});
            }
            return new Headers(options.headers).get('authorization') === 'Bearer synthetic-new'
                ? Response.json({ok: true}) : Response.json({}, {status: 401});
        };
        assert.deepEqual(await api.apiClient.get('/api/v1/missions'), {ok: true});
        assert.equal(refreshes, 1, 'API requests still refresh and retry');
    } finally {
        Object.assign(globalThis, original);
    }
});

test('application:browser upload never sends API cookies or CSRF tokens to storage', async () => {
    const api = await loadApiWithOrigin('http://localhost:18080');
    const original = {fetch: globalThis.fetch, window: globalThis.window, document: globalThis.document};
    globalThis.window = Object.assign(new EventTarget(), {
        localStorage: {
            getItem: () => null, removeItem() {
            }
        }
    });
    globalThis.document = {cookie: 'XSRF-TOKEN=synthetic-csrf'};
    const calls = [];
    globalThis.fetch = async (url, options) => {
        calls.push({url, options});
        return new Response('', {status: 200});
    };
    try {
        await api.apiClient.post('/api/v1/missions/42/accept', {expectedVersion: 1});
        assert.equal(calls[0].options.credentials, 'include');
        assert.equal(new Headers(calls[0].options.headers).get('x-xsrf-token'), 'synthetic-csrf');
        await api.apiRequest('http://localhost:9014/bucket/synthetic', {method: 'PUT', body: 'content'});
        assert.equal(calls[1].options.credentials, 'omit');
        assert.equal(new Headers(calls[1].options.headers).get('x-xsrf-token'), null);
    } finally {
        Object.assign(globalThis, original);
    }
});
