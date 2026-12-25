// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    ApiError,
    PERMISSIONS_EVENT,
    SESSION_EVENT,
    SESSION_STORAGE_KEY,
    TRANSPORT_EVENT,
    apiClient,
    apiRequest,
    knownSignedOut,
    probeApiHealth,
    rememberSessionUser,
    request,
    sessionOwnerOf,
    setAuthSession,
    uploadPresignedBinary,
} from '@/lib/api';

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {'content-type': 'application/json', ...extraHeaders},
    });
}

function clearCookies() {
    for (const cookie of document.cookie.split(';')) {
        const eq = cookie.indexOf('=');
        const name = (eq > -1 ? cookie.slice(0, eq) : cookie).trim();
        if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    }
}

describe('lib/api session markers and locale helpers', () => {
    beforeEach(() => {
        localStorage.clear();
        clearCookies();
        document.documentElement.lang = 'vi';
    });

    it('extracts user id owner from uav_session marker or returns null when malformed', () => {
        expect(sessionOwnerOf('42:1700000000000')).toBe('42');
        expect(sessionOwnerOf(':123')).toBeNull();
        expect(sessionOwnerOf('')).toBeNull();
        expect(sessionOwnerOf(null)).toBeNull();
        expect(sessionOwnerOf(undefined)).toBeNull();
    });

    it('tracks knownSignedOut across localStorage and presence cookie', () => {
        expect(knownSignedOut()).toBe(false);

        setAuthSession(null);
        expect(knownSignedOut()).toBe(true);
        expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();

        // Presence cookie from sibling portal overrides local signed-out flag
        document.cookie = 'uav_session_present=1; path=/';
        expect(knownSignedOut()).toBe(false);

        clearCookies();
        rememberSessionUser(77);
        expect(knownSignedOut()).toBe(false);
        expect(sessionOwnerOf(localStorage.getItem(SESSION_STORAGE_KEY))).toBe('77');

        // Calling rememberSessionUser again for same user does not overwrite existing timestamp unnecessarily
        const markerBefore = localStorage.getItem(SESSION_STORAGE_KEY);
        rememberSessionUser(77);
        expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBe(markerBefore);
    });

    it('emits SESSION_EVENT and scrubs legacy token keys in browser mode', () => {
        localStorage.setItem('token', 'legacy-access');
        localStorage.setItem('refreshToken', 'legacy-refresh');
        const received: unknown[] = [];
        const onSession = (e: Event) => received.push((e as CustomEvent).detail);
        window.addEventListener(SESSION_EVENT, onSession);
        try {
            setAuthSession({user: {id: 9}, accessToken: 'a', refreshToken: 'r'});
            expect(localStorage.getItem('token')).toBeNull();
            expect(localStorage.getItem('refreshToken')).toBeNull();
            expect(received).toEqual([{user: {id: 9}, accessToken: 'a', refreshToken: 'r'}]);
        } finally {
            window.removeEventListener(SESSION_EVENT, onSession);
        }
    });
});

describe('lib/api requests, CSRF, credentials isolation, and error handling', () => {
    beforeEach(() => {
        localStorage.clear();
        clearCookies();
        document.documentElement.lang = 'vi';
        setAuthSession({user: {id: 1}});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('sends X-XSRF-TOKEN and include credentials on mutating API calls, omits CSRF on GET and external URLs', async () => {
        document.cookie = 'XSRF-TOKEN=csrf%2Btoken%3D1; path=/';
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), init});
            return json({ok: true});
        }));

        await apiClient.get('/api/v1/uavs');
        await apiClient.post('/api/v1/uavs', {model: 'M350'});
        await apiClient.put('/api/v1/uavs/1', {model: 'M350'});
        await apiClient.patch('/api/v1/uavs/1', {status: 'AVAILABLE'});
        await apiClient.delete('/api/v1/uavs/1');
        await apiRequest('https://external.example.com/resource', {method: 'POST', body: 'hi'});

        expect(calls[0].init.credentials).toBe('include');
        expect(new Headers(calls[0].init.headers).get('x-xsrf-token')).toBeNull();

        for (const idx of [1, 2, 3, 4]) {
            expect(calls[idx].init.credentials).toBe('include');
            expect(new Headers(calls[idx].init.headers).get('x-xsrf-token')).toBe('csrf+token=1');
        }

        // Cross-origin URL must omit credentials and CSRF header
        expect(calls[5].init.credentials).toBe('omit');
        expect(new Headers(calls[5].init.headers).get('x-xsrf-token')).toBeNull();
    });

    it('handles 204 No Content, plain text, PDF blob, and getBlob responses', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce(new Response(null, {status: 204}))
            .mockResolvedValueOnce(new Response('plain-ok', {status: 200, headers: {'content-type': 'text/plain'}}))
            .mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), {status: 200, headers: {'content-type': 'application/pdf'}}))
            .mockResolvedValueOnce(new Response(new Uint8Array([4, 5]), {status: 200, headers: {'content-type': 'application/octet-stream'}})));

        expect(await apiClient.delete('/api/v1/uavs/1')).toBeUndefined();
        expect(await apiClient.get<string>('/api/v1/reports/export-csv')).toBe('plain-ok');
        const pdf = await apiClient.get<Blob>('/api/v1/missions/1/inspection-report');
        expect(pdf.size).toBe(3);
        expect(pdf.type).toBe('application/pdf');
        const raw = await apiClient.getBlob('/api/v1/media/9');
        expect(raw.size).toBe(2);
        expect(raw.type).toBe('application/octet-stream');
    });

    it('refreshes session on 401 and retries original request once; logs out if retry still 401', async () => {
        const calls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            calls.push(url);
            if (url.endsWith('/api/v1/auth/refresh')) {
                return json({accessToken: 'fresh-jwt', user: {id: 1}});
            }
            if (calls.filter(u => u.endsWith('/api/v1/missions')).length === 1) {
                return json({message: 'Unauthorized'}, 401);
            }
            return json({items: [1]});
        }));

        const data = await apiClient.get<{items: number[]}>('/api/v1/missions');
        expect(data).toEqual({items: [1]});
        expect(calls).toEqual([
            'http://localhost:8080/api/v1/missions',
            'http://localhost:8080/api/v1/auth/refresh',
            'http://localhost:8080/api/v1/missions',
        ]);
    });

    it('clears session and throws SESSION_EXPIRED when refresh returns 401 and /auth/me also fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/api/v1/auth/refresh')) return json({message: 'Expired'}, 401);
            if (url.endsWith('/api/v1/auth/me')) return json({message: 'Unauthorized'}, 401);
            return json({message: 'Unauthorized'}, 401);
        }));

        await expect(apiClient.get('/api/v1/missions')).rejects.toMatchObject({
            name: 'ApiError',
            status: 401,
            code: 'SESSION_EXPIRED',
        });
        expect(knownSignedOut()).toBe(true);
    });

    it('recovers when refresh fails with 401 but another tab already rotated cookies (/auth/me succeeds for same user)', async () => {
        let missionAttempt = 0;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/api/v1/auth/refresh')) return json({}, 401);
            if (url.endsWith('/api/v1/auth/me')) return json({id: 1});
            missionAttempt += 1;
            return missionAttempt === 1 ? json({}, 401) : json({ok: true});
        }));

        await expect(apiClient.get('/api/v1/missions')).resolves.toEqual({ok: true});
        expect(knownSignedOut()).toBe(false);
    });

    it('aborts with AbortError if /auth/me shows another tab switched to a different user', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/api/v1/auth/refresh')) return json({}, 401);
            if (url.endsWith('/api/v1/auth/me')) return json({id: 999});
            return json({}, 401);
        }));

        await expect(apiClient.get('/api/v1/missions')).rejects.toMatchObject({name: 'AbortError'});
    });

    it('propagates 429 rate limit and 500 refresh errors without signing out the user', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/api/v1/auth/refresh')) return json({}, 429);
            return json({}, 401);
        }));

        await expect(apiClient.get('/api/v1/missions')).rejects.toMatchObject({status: 429, code: 'RATE_LIMITED'});
        expect(knownSignedOut()).toBe(false);

        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/api/v1/auth/refresh')) return new Response('err', {status: 503, statusText: 'Unavailable'});
            return json({}, 401);
        }));
        await expect(apiClient.get('/api/v1/missions')).rejects.toMatchObject({status: 503});
        expect(knownSignedOut()).toBe(false);
    });

    it('does not trigger refresh loop on /auth/login 401 and localizes error message + code + fields', async () => {
        document.documentElement.lang = 'en';
        const fetchMock = vi.fn(async () => json({
            error: 'Bad Request',
            message: 'Invalid username/email or password',
            fields: {polygon: 'AIRSPACE_POLYGON_TOO_SMALL'},
        }, 401));
        vi.stubGlobal('fetch', fetchMock);

        try {
            await apiClient.post('/api/v1/auth/login', {username: 'x', password: 'y'});
            expect.fail('Expected ApiError');
        } catch (err) {
            expect(err).toBeInstanceOf(ApiError);
            const apiErr = err as ApiError;
            expect(apiErr.status).toBe(401);
            expect(apiErr.code).toBe('INVALID_CREDENTIALS');
            expect(apiErr.message).toBe('Incorrect username, email or password.');
            expect(apiErr.fields?.polygon).toBe('Polygon area is too small or its vertices are collinear.');
        }
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('emits PERMISSIONS_EVENT and uav:toast on 403 (except /api/v1/permissions/me)', async () => {
        const permSpy = vi.fn();
        const toastSpy = vi.fn();
        window.addEventListener(PERMISSIONS_EVENT, permSpy);
        window.addEventListener('uav:toast', toastSpy);
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Forbidden'}, 403)));

        try {
            await expect(apiClient.get('/api/v1/missions')).rejects.toMatchObject({status: 403});
            expect(permSpy).toHaveBeenCalledTimes(1);
            expect(toastSpy).toHaveBeenCalledTimes(1);

            await expect(apiClient.get('/api/v1/permissions/me')).rejects.toMatchObject({status: 403});
            // Still 1 — /permissions/me suppresses extra toast/event loop
            expect(permSpy).toHaveBeenCalledTimes(1);
        } finally {
            window.removeEventListener(PERMISSIONS_EVENT, permSpy);
            window.removeEventListener('uav:toast', toastSpy);
        }
    });

    it('emits transport events on 502/503/504, online 200, and network failure', async () => {
        const events: Array<{state: string; status: number}> = [];
        const onTransport = (e: Event) => events.push((e as CustomEvent).detail);
        window.addEventListener(TRANSPORT_EVENT, onTransport);

        try {
            vi.stubGlobal('fetch', vi.fn()
                .mockResolvedValueOnce(new Response('bad gateway', {status: 502}))
                .mockResolvedValueOnce(json({ok: true}, 200))
                .mockRejectedValueOnce(new TypeError('Failed to fetch')));

            await expect(apiClient.get('/api/v1/uavs')).rejects.toMatchObject({status: 502});
            await apiClient.get('/api/v1/uavs');
            await expect(apiClient.get('/api/v1/uavs')).rejects.toMatchObject({status: 0, code: 'NETWORK_ERROR'});

            expect(events).toEqual([
                {state: 'maintenance', status: 502},
                {state: 'online', status: 200},
                {state: 'server_unreachable', status: 0},
            ]);
        } finally {
            window.removeEventListener(TRANSPORT_EVENT, onTransport);
        }
    });

    it('discards in-flight responses if session changes before completion', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => {
            setAuthSession({user: {id: 2}});
            return json({stale: true});
        }));

        await expect(apiClient.get('/api/v1/uavs')).rejects.toMatchObject({name: 'AbortError'});
    });

    it('supports overloaded request() helper with base+path and options-only forms', async () => {
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), init});
            return json({ok: true});
        }));

        await request('http://localhost:8080', '/api/v1/test', {method: 'POST', token: 'tok-1', body: {a: 1}});
        await request('/api/v1/raw', {method: 'POST', token: 'tok-2', body: 'raw-text'});

        expect(calls[0].url).toBe('http://localhost:8080/api/v1/test');
        expect(new Headers(calls[0].init.headers).get('authorization')).toBe('Bearer tok-1');
        expect(calls[0].init.body).toBe('{"a":1}');

        expect(calls[1].url).toBe('http://localhost:8080/api/v1/raw');
        expect(new Headers(calls[1].init.headers).get('authorization')).toBe('Bearer tok-2');
        expect(calls[1].init.body).toBe('raw-text');
    });

    it('probes API health and maps 200 -> online, 503 -> maintenance, network error -> server_unreachable', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce(json({name: 'UAV'}, 200))
            .mockResolvedValueOnce(new Response('maint', {status: 503}))
            .mockRejectedValueOnce(new Error('ECONNREFUSED')));

        expect(await probeApiHealth()).toBe('online');
        expect(await probeApiHealth()).toBe('maintenance');
        expect(await probeApiHealth()).toBe('server_unreachable');
    });

    it('uploads presigned binary with PUT, credentials: omit, If-None-Match: *, and throws on failure', async () => {
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), init});
            return calls.length === 1 ? new Response(null, {status: 200}) : new Response('denied', {status: 403});
        }));

        const blob = new Blob(['data'], {type: 'image/png'});
        await uploadPresignedBinary('https://r2.example.test/obj?sig=1', blob, 'image/png');
        expect(calls[0].init.method).toBe('PUT');
        expect(calls[0].init.credentials).toBe('omit');
        expect(new Headers(calls[0].init.headers).get('If-None-Match')).toBe('*');
        expect(new Headers(calls[0].init.headers).get('Content-Type')).toBe('image/png');

        await expect(uploadPresignedBinary('https://r2.example.test/obj?sig=bad', blob, 'image/png')).rejects.toThrow('Tải tệp lên kho lưu trữ thất bại');
    });

    it('retries once with rotated XSRF-TOKEN on 403 CSRF_INVALID without refreshing JWT or clearing session', async () => {
        const fakeDoc = {cookie: 'XSRF-TOKEN=old-token', documentElement: {lang: 'vi'}};
        vi.stubGlobal('document', fakeDoc);

        let refreshCalls = 0;
        let attempts = 0;
        vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
            if (url.endsWith('/api/v1/auth/refresh')) {
                refreshCalls += 1;
                return Response.json({});
            }
            attempts += 1;
            if (new Headers(init.headers).get('x-xsrf-token') !== 'rotated-token') {
                fakeDoc.cookie = 'XSRF-TOKEN=rotated-token';
                return Response.json({status: 403, code: 'CSRF_INVALID', message: 'CSRF_INVALID'}, {status: 403});
            }
            return Response.json({saved: true});
        }));

        expect(await apiClient.post('/api/v1/missions', {title: 'Test'})).toEqual({saved: true});
        expect(attempts).toBe(2);
        expect(refreshCalls).toBe(0);
        expect(knownSignedOut()).toBe(false);
    });
});
