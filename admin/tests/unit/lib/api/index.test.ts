import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    API_ROUTES,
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
    setAuthSession,
    sessionOwnerOf,
    uploadPresignedBinary,
} from '@/lib/api';

function createMemoryStorage() {
    const map = new Map<string, string>();
    return {
        map,
        storage: {
            getItem: (key: string) => map.get(key) ?? null,
            setItem: (key: string, value: string) => {
                map.set(key, value);
            },
            removeItem: (key: string) => {
                map.delete(key);
            },
            clear: () => {
                map.clear();
            },
        },
    };
}

function createFakeWindow(options: {hostname?: string; port?: string} = {}) {
    const target = new EventTarget();
    const {map, storage} = createMemoryStorage();
    const fakeWindow = Object.assign(target, {
        localStorage: storage,
        location: {
            hostname: options.hostname ?? 'localhost',
            port: options.port ?? '3300',
        },
    });
    return {fakeWindow, map, storage};
}

describe('lib/api session markers and cookies', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('sessionOwnerOf extracts userId prefix and rejects empty or malformed values', () => {
        expect(sessionOwnerOf('42:1700000000')).toBe('42');
        expect(sessionOwnerOf('7')).toBe('7');
        expect(sessionOwnerOf(':1700000000')).toBeNull();
        expect(sessionOwnerOf('')).toBeNull();
        expect(sessionOwnerOf(null)).toBeNull();
        expect(sessionOwnerOf(undefined)).toBeNull();
    });

    it('knownSignedOut respects localhost port-scoped presence cookies and signed-out storage marker', () => {
        const {fakeWindow} = createFakeWindow({hostname: 'localhost', port: '3300'});
        vi.stubGlobal('window', fakeWindow);
        vi.stubGlobal('document', {cookie: '', documentElement: {lang: 'vi'}});

        expect(knownSignedOut()).toBe(false);

        setAuthSession(null);
        expect(knownSignedOut()).toBe(true);

        // Sibling localhost portal cookie allows SSO session check on admin portal
        vi.stubGlobal('document', {cookie: 'uav_session_present_customer=1', documentElement: {lang: 'vi'}});
        expect(knownSignedOut()).toBe(false);

        // Admin portal cookie overrides local signed-out flag
        vi.stubGlobal('document', {cookie: 'uav_session_present_admin=1', documentElement: {lang: 'vi'}});
        expect(knownSignedOut()).toBe(false);

        // Port 3100 and 3200 and production hostname use their respective cookie names
        vi.stubGlobal('window', createFakeWindow({hostname: 'localhost', port: '3100'}).fakeWindow);
        setAuthSession(null);
        vi.stubGlobal('document', {cookie: 'uav_session_present_customer=1', documentElement: {lang: 'vi'}});
        expect(knownSignedOut()).toBe(false);

        vi.stubGlobal('window', createFakeWindow({hostname: '127.0.0.1', port: '3200'}).fakeWindow);
        setAuthSession(null);
        vi.stubGlobal('document', {cookie: 'uav_session_present_operations=1', documentElement: {lang: 'vi'}});
        expect(knownSignedOut()).toBe(false);

        vi.stubGlobal('window', createFakeWindow({hostname: 'admin.uav.vn', port: '443'}).fakeWindow);
        setAuthSession(null);
        vi.stubGlobal('document', {cookie: 'uav_session_present=1', documentElement: {lang: 'vi'}});
        expect(knownSignedOut()).toBe(false);
    });

    it('rememberSessionUser writes marker only when owner changes and clears on null', () => {
        const {fakeWindow, map} = createFakeWindow();
        vi.stubGlobal('window', fakeWindow);
        vi.stubGlobal('document', {cookie: '', documentElement: {lang: 'vi'}});

        rememberSessionUser(12);
        const firstMarker = map.get(SESSION_STORAGE_KEY);
        expect(sessionOwnerOf(firstMarker)).toBe('12');

        // Calling again with same user should not rewrite marker
        rememberSessionUser(12);
        expect(map.get(SESSION_STORAGE_KEY)).toBe(firstMarker);

        // Switching user overwrites marker
        rememberSessionUser(99);
        expect(sessionOwnerOf(map.get(SESSION_STORAGE_KEY))).toBe('99');

        // Clearing sets signed-out marker
        rememberSessionUser(null);
        expect(map.get(SESSION_STORAGE_KEY)).toBeUndefined();
        expect(knownSignedOut()).toBe(true);
    });

    it('setAuthSession clears legacy token keys in browser mode and dispatches SESSION_EVENT', () => {
        const {fakeWindow, map} = createFakeWindow();
        map.set('token', 'legacy-jwt');
        map.set('refreshToken', 'legacy-refresh');
        vi.stubGlobal('window', fakeWindow);
        vi.stubGlobal('document', {cookie: '', documentElement: {lang: 'vi'}});

        const events: unknown[] = [];
        fakeWindow.addEventListener(SESSION_EVENT, e => {
            events.push((e as CustomEvent).detail);
        });

        setAuthSession({accessToken: 'a1', refreshToken: 'r1', user: {id: 5}}, {broadcast: false});
        expect(map.has('token')).toBe(false);
        expect(map.has('refreshToken')).toBe(false);
        expect(map.has(SESSION_STORAGE_KEY)).toBe(false);
        expect(events).toHaveLength(1);
    });
});

describe('lib/api requests, headers, error localization, and refresh flow', () => {
    beforeEach(() => {
        const {fakeWindow} = createFakeWindow();
        vi.stubGlobal('window', fakeWindow);
        vi.stubGlobal('document', undefined);
        setAuthSession({accessToken: 'tok-1', refreshToken: 'ref-1', user: {id: 10}});
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('sends CSRF token on mutating browser requests and omits credentials/auth for external presigned URLs', async () => {
        vi.stubGlobal('document', {cookie: 'XSRF-TOKEN=csrf%20abc', documentElement: {lang: 'en'}});
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
            calls.push({url, init});
            return new Response(null, {status: 204});
        }));

        await apiClient.post('/api/v1/settings/test', {value: '1'});
        const apiHeaders = new Headers(calls[0].init.headers);
        expect(calls[0].init.credentials).toBe('include');
        expect(apiHeaders.get('x-xsrf-token')).toBe('csrf abc');
        expect(apiHeaders.get('content-type')).toBe('application/json');

        // External signed URL must omit credentials and not leak CSRF or Authorization
        await apiClient.put('https://r2.example.com/signed-upload?sig=xyz', {hello: 1});
        const extHeaders = new Headers(calls[1].init.headers);
        expect(calls[1].init.credentials).toBe('omit');
        expect(extHeaders.get('x-xsrf-token')).toBeNull();
        expect(extHeaders.get('authorization')).toBeNull();
    });

    it('handles JSON, PDF blob, plain text, and 204 responses via apiClient methods', async () => {
        const calls: Array<{url: string; method?: string; body?: BodyInit | null}> = [];
        vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
            calls.push({url, method: init.method, body: init.body});
            if (url.endsWith('/json')) return Response.json({ok: true});
            if (url.endsWith('/pdf')) return new Response('%PDF-1.7', {status: 200, headers: {'content-type': 'application/pdf'}});
            if (url.endsWith('/text')) return new Response('csv,row', {status: 200, headers: {'content-type': 'text/plain'}});
            return new Response(null, {status: 204});
        }));

        expect(await apiClient.get('/json')).toEqual({ok: true});
        const pdf = await apiClient.get<Blob>('/pdf');
        expect(await pdf.text()).toBe('%PDF-1.7');
        expect(await apiClient.get<string>('/text')).toBe('csv,row');
        expect(await apiClient.patch('/patch-ep', {a: 1})).toBeUndefined();
        expect(await apiClient.delete('/del-ep')).toBeUndefined();

        expect(calls.map(c => c.method)).toEqual(['GET', 'GET', 'GET', 'PATCH', 'DELETE']);
        expect(calls[3].body).toBe(JSON.stringify({a: 1}));
    });

    it('dispatches PERMISSIONS_EVENT and localized error toast on 403 except for /api/v1/permissions/me', async () => {
        const {fakeWindow} = createFakeWindow();
        vi.stubGlobal('window', fakeWindow);
        vi.stubGlobal('document', {cookie: '', documentElement: {lang: 'en'}});

        let permissionEvents = 0;
        const toasts: Array<{title: string; message: string}> = [];
        fakeWindow.addEventListener(PERMISSIONS_EVENT, () => {
            permissionEvents += 1;
        });
        fakeWindow.addEventListener('uav:toast', e => {
            toasts.push((e as CustomEvent).detail);
        });

        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));

        await expect(apiClient.get('/api/v1/users')).rejects.toMatchObject({status: 403});
        expect(permissionEvents).toBe(1);
        expect(toasts).toHaveLength(1);
        expect(toasts[0].title).toBe('Access denied');

        await expect(apiClient.get(API_ROUTES.permissions.me)).rejects.toMatchObject({status: 403});
        expect(permissionEvents).toBe(1);
        expect(toasts).toHaveLength(1);
    });

    it('localizes known backend messages, field errors, rate-limit 429, and emits transport status on 503/network error', async () => {
        const {fakeWindow} = createFakeWindow();
        vi.stubGlobal('window', fakeWindow);
        vi.stubGlobal('document', {cookie: '', documentElement: {lang: 'vi'}});

        const transports: Array<{state: string; status: number}> = [];
        fakeWindow.addEventListener(TRANSPORT_EVENT, e => {
            transports.push((e as CustomEvent).detail);
        });

        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce(Response.json(
                {
                    message: 'Invalid username/email or password',
                    fields: {polygon: 'AIRSPACE_POLYGON_TOO_SMALL'},
                },
                {status: 400},
            ))
            .mockResolvedValueOnce(Response.json({message: 'Too fast'}, {status: 429}))
            .mockResolvedValueOnce(new Response('Maintenance', {status: 503, statusText: 'Service Unavailable'}))
            .mockRejectedValueOnce(new TypeError('Failed to fetch')),
        );

        await expect(apiClient.post(API_ROUTES.auth.login, {usernameOrEmail: 'a', password: 'b'})).rejects.toMatchObject({
            status: 400,
            code: 'INVALID_CREDENTIALS',
            message: 'Tên đăng nhập, email hoặc mật khẩu không đúng.',
            fields: {polygon: 'Diện tích đa giác không phận quá nhỏ hoặc các đỉnh thẳng hàng.'},
        });

        await expect(apiClient.post(API_ROUTES.auth.login, {})).rejects.toMatchObject({
            status: 429,
            code: 'RATE_LIMITED',
        });

        await expect(apiClient.get('/api/v1/users')).rejects.toBeInstanceOf(ApiError);
        await expect(apiClient.get('/api/v1/users')).rejects.toMatchObject({
            status: 0,
            code: 'NETWORK_ERROR',
        });

        expect(transports).toEqual([
            {state: 'online', status: 400},
            {state: 'online', status: 429},
            {state: 'maintenance', status: 503},
            {state: 'server_unreachable', status: 0},
        ]);
    });

    it('deduplicates concurrent 401 refresh calls and retries both requests with the new token', async () => {
        let refreshCalls = 0;
        vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
            if (url.endsWith('/api/v1/auth/refresh')) {
                refreshCalls += 1;
                return Response.json({accessToken: 'tok-fresh', refreshToken: 'ref-2', user: {id: 10}});
            }
            const auth = new Headers(init.headers).get('authorization');
            if (auth !== 'Bearer tok-fresh') {
                return Response.json({message: 'Expired'}, {status: 401});
            }
            return Response.json({url});
        }));

        const [a, b] = await Promise.all([
            apiClient.get<{url: string}>('/api/v1/a'),
            apiClient.get<{url: string}>('/api/v1/b'),
        ]);

        expect(refreshCalls).toBe(1);
        expect(a.url).toContain('/api/v1/a');
        expect(b.url).toContain('/api/v1/b');
    });

    it('clears auth session with SESSION_EXPIRED when refresh fails with 401 and /auth/me also fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.endsWith('/api/v1/auth/refresh')) {
                return Response.json({message: 'Invalid refresh'}, {status: 401});
            }
            if (url.endsWith('/api/v1/auth/me')) {
                return Response.json({message: 'Unauthorized'}, {status: 401});
            }
            return Response.json({message: 'Expired'}, {status: 401});
        }));

        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({
            status: 401,
            code: 'SESSION_EXPIRED',
        });
        expect(knownSignedOut()).toBe(true);
    });

    it('recovers when refresh fails with 401 because another tab rotated cookies and /auth/me confirms same user', async () => {
        let attempts = 0;
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.endsWith('/api/v1/auth/refresh')) {
                return Response.json({message: 'Rotated'}, {status: 401});
            }
            if (url.endsWith('/api/v1/auth/me')) {
                return Response.json({id: 10});
            }
            attempts += 1;
            if (attempts === 1) return Response.json({message: 'Stale'}, {status: 401});
            return Response.json({recovered: true});
        }));

        expect(await apiClient.get('/api/v1/protected')).toEqual({recovered: true});
    });

    it('aborts with AbortError when /auth/me reports a different user id after refresh conflict', async () => {
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.endsWith('/api/v1/auth/refresh')) {
                return Response.json({message: 'Rotated'}, {status: 401});
            }
            if (url.endsWith('/api/v1/auth/me')) {
                return Response.json({id: 999});
            }
            return Response.json({message: 'Stale'}, {status: 401});
        }));

        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({name: 'AbortError'});
    });

    it('handles refresh 429, refresh 500, and refresh network errors without wiping the session', async () => {
        // 429 on refresh
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.endsWith('/api/v1/auth/refresh')) return Response.json({}, {status: 429});
            return Response.json({}, {status: 401});
        }));
        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 429, code: 'RATE_LIMITED'});
        expect(knownSignedOut()).toBe(false);

        // 500 on refresh
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.endsWith('/api/v1/auth/refresh')) return new Response('err', {status: 500});
            return Response.json({}, {status: 401});
        }));
        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 500});
        expect(knownSignedOut()).toBe(false);

        // Network failure on refresh
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.endsWith('/api/v1/auth/refresh')) throw new TypeError('offline');
            return Response.json({}, {status: 401});
        }));
        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 0, code: 'NETWORK_ERROR'});
        expect(knownSignedOut()).toBe(false);
    });

    it('supports request() two-arg and three-arg overloads including FormData and custom bearer token', async () => {
        const calls: Array<{url: string; headers: Headers; body: BodyInit | null | undefined}> = [];
        vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
            calls.push({url, headers: new Headers(init.headers), body: init.body});
            return Response.json({ok: true});
        }));

        await request('http://localhost:8080', '/api/v1/demo', {method: 'POST', token: 'explicit-tok', body: {x: 1}});
        expect(calls[0].url).toBe('http://localhost:8080/api/v1/demo');
        expect(calls[0].headers.get('authorization')).toBe('Bearer explicit-tok');
        expect(calls[0].headers.get('content-type')).toBe('application/json');

        const form = new FormData();
        form.append('k', 'v');
        await request('/api/v1/upload', {method: 'POST', token: 'tok-2', body: form});
        expect(calls[1].headers.get('authorization')).toBe('Bearer tok-2');
        expect(calls[1].body).toBe(form);

        await apiRequest('/api/v1/raw', {method: 'GET'});
        expect(calls[2].url).toBe('http://localhost:8080/api/v1/raw');
    });

    it('probeApiHealth returns online, maintenance, and server_unreachable states', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce(Response.json({ok: true}, {status: 200}))
            .mockResolvedValueOnce(new Response('', {status: 502}))
            .mockRejectedValueOnce(new Error('ECONNREFUSED')),
        );

        expect(await probeApiHealth()).toBe('online');
        expect(await probeApiHealth()).toBe('maintenance');
        expect(await probeApiHealth()).toBe('server_unreachable');
    });

    it('uploadPresignedBinary PUTs file with omit credentials and throws on non-OK HTTP status', async () => {
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
            calls.push({url, init});
            return new Response(null, {status: calls.length === 1 ? 200 : 403});
        }));

        const blob = new Blob(['binary'], {type: 'image/png'});
        await uploadPresignedBinary('https://r2.example.com/obj?sig=1', blob, 'image/png');
        expect(calls[0].init.method).toBe('PUT');
        expect(calls[0].init.credentials).toBe('omit');
        expect((calls[0].init.headers as Record<string, string>)['If-None-Match']).toBe('*');
        expect((calls[0].init.headers as Record<string, string>)['Content-Type']).toBe('image/png');

        await expect(uploadPresignedBinary('https://r2.example.com/obj?sig=2', blob, 'image/png')).rejects.toThrow('Tải tệp lên kho lưu trữ thất bại');
    });

    it('retries once on 403 CSRF_INVALID when Set-Cookie updates XSRF-TOKEN without calling /auth/refresh or wiping session', async () => {
        const fakeDoc = {cookie: 'XSRF-TOKEN=stale-csrf', documentElement: {lang: 'vi'}};
        vi.stubGlobal('document', fakeDoc);

        let refreshCalls = 0;
        let postCalls = 0;
        let permissionEvents = 0;
        window.addEventListener(PERMISSIONS_EVENT, () => {
            permissionEvents += 1;
        });

        vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
            if (url.endsWith('/api/v1/auth/refresh')) {
                refreshCalls += 1;
                return Response.json({accessToken: 'unexpected'});
            }
            postCalls += 1;
            const sentCsrf = new Headers(init.headers).get('x-xsrf-token');
            if (sentCsrf !== 'fresh-csrf') {
                fakeDoc.cookie = 'XSRF-TOKEN=fresh-csrf';
                // The backend rotates the token and echoes it in X-XSRF-TOKEN on CSRF_INVALID.
                return Response.json({status: 403, code: 'CSRF_INVALID', message: 'CSRF_INVALID'}, {status: 403, headers: {'x-xsrf-token': 'fresh-csrf'}});
            }
            return Response.json({ok: true});
        }));

        expect(await apiClient.post('/api/v1/admin/support/threads/1/read', {})).toEqual({ok: true});
        expect(postCalls).toBe(2);
        expect(refreshCalls).toBe(0);
        expect(permissionEvents).toBe(0);
        expect(knownSignedOut()).toBe(false);

        // When CSRF cookie cannot update (e.g. blocked cookie), surfaces 403 CSRF_INVALID without refresh or sign-out
        vi.stubGlobal('fetch', vi.fn(async () =>
            Response.json({status: 403, code: 'CSRF_INVALID', message: 'CSRF_INVALID'}, {status: 403}),
        ));
        await expect(apiClient.post('/api/v1/admin/support/threads/1/read', {})).rejects.toMatchObject({
            status: 403,
            code: 'CSRF_INVALID',
        });
        expect(refreshCalls).toBe(0);
        expect(permissionEvents).toBe(0);
        expect(knownSignedOut()).toBe(false);
    });
});
