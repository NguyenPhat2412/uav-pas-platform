// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    apiClient,
    ApiError,
    apiRequest,
    knownSignedOut,
    PERMISSIONS_EVENT,
    probeApiHealth,
    rememberSessionUser,
    request,
    SESSION_STORAGE_KEY,
    sessionOwnerOf,
    setAuthSession,
    TRANSPORT_EVENT,
    uploadPresignedBinary,
} from '@/lib/api';
import {createRealtimeWsManager, resolveRealtimeWsUrl} from '@/lib/realtime-ws';

const jsonRes = (body: unknown, status = 200, statusText = 'OK') =>
    new Response(JSON.stringify(body), {
        status,
        statusText,
        headers: {'content-type': 'application/json'},
    });

function clearCookies() {
    for (const part of document.cookie.split(';')) {
        const name = part.split('=')[0]?.trim();
        if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    }
}

describe('src/lib/api/index.ts branch coverage', () => {
    beforeEach(() => {
        localStorage.clear();
        clearCookies();
        document.documentElement.lang = '';
        setAuthSession(null, {broadcast: false});
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        document.documentElement.lang = '';
        localStorage.clear();
        clearCookies();
    });

    it('covers locale detection (html lang en/ja/jp/vi and localStorage fallback + storage error)', async () => {
        // html lang = en
        document.documentElement.lang = 'en-US';
        vi.stubGlobal('fetch', vi.fn(async () => jsonRes({message: 'Bad'}, 429, 'Too Many Requests')));
        await expect(apiClient.get('/api/v1/x')).rejects.toMatchObject({status: 429, code: 'RATE_LIMITED'});

        // html lang = ja and jp
        document.documentElement.lang = 'ja-JP';
        await expect(apiClient.get('/api/v1/x')).rejects.toMatchObject({status: 429});
        document.documentElement.lang = 'jp';
        await expect(apiClient.get('/api/v1/x')).rejects.toMatchObject({status: 429});

        // localStorage uav_locale = en / ja / jp / vi
        document.documentElement.lang = '';
        localStorage.setItem('uav_locale', 'en');
        await expect(apiClient.get('/api/v1/x')).rejects.toMatchObject({status: 429});
        localStorage.setItem('uav_locale', 'ja');
        await expect(apiClient.get('/api/v1/x')).rejects.toMatchObject({status: 429});
        localStorage.setItem('uav_locale', 'jp');
        await expect(apiClient.get('/api/v1/x')).rejects.toMatchObject({status: 429});

        // localStorage throws -> falls back to vi
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('denied');
        });
        await expect(apiClient.get('/api/v1/x')).rejects.toMatchObject({status: 429});
    });

    it('covers session presence cookie names across localhost ports & non-localhost, storage errors, and sessionOwnerOf', () => {
        expect(sessionOwnerOf(null)).toBeNull();
        expect(sessionOwnerOf(':123')).toBeNull();
        expect(sessionOwnerOf('42:999')).toBe('42');

        const origLocation = window.location;
        const setLoc = (hostname: string, port: string) => {
            Object.defineProperty(window, 'location', {
                configurable: true,
                value: {...origLocation, hostname, port, href: `http://${hostname}:${port}/`},
            });
        };

        try {
            // port 3100
            setLoc('localhost', '3100');
            setAuthSession(null);
            expect(knownSignedOut()).toBe(true);
            document.cookie = 'uav_session_present_customer=1; path=/';
            expect(knownSignedOut()).toBe(false);

            // port 3200
            clearCookies();
            setLoc('127.0.0.1', '3200');
            document.cookie = 'uav_session_present_operations=1; path=/';
            expect(knownSignedOut()).toBe(false);

            // port 3300
            clearCookies();
            setLoc('localhost', '3300');
            document.cookie = 'uav_session_present_admin=1; path=/';
            expect(knownSignedOut()).toBe(false);

            // other localhost port
            clearCookies();
            setLoc('localhost', '4000');
            document.cookie = 'uav_session_present=1; path=/';
            expect(knownSignedOut()).toBe(false);

            // non-localhost hostname
            clearCookies();
            setLoc('uav.example.com', '443');
            rememberSessionUser(99);
            expect(knownSignedOut()).toBe(false);
            // Calling again with same userId hits non-force branch where owner matches
            rememberSessionUser(99);
            expect(localStorage.getItem(SESSION_STORAGE_KEY)).toMatch(/^99:/);
            // Calling with null clears marker
            rememberSessionUser(null);
            expect(knownSignedOut()).toBe(true);
        } finally {
            Object.defineProperty(window, 'location', {configurable: true, value: origLocation});
        }

        // Storage throwing during writeSessionMarker / readStorage / storeSession
        vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
            throw new Error('private');
        });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('private');
        });
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('private');
        });
        expect(() => setAuthSession({user: {id: 1}})).not.toThrow();
        expect(knownSignedOut()).toBe(false);
    });

    it('covers refreshAccess: navigator.locks, network error, AbortError, 429, 500, and sessionStillValid branches', async () => {
        const lockRequest = vi.fn((_name: string, cb: () => Promise<unknown>) => cb());
        Object.defineProperty(navigator, 'locks', {configurable: true, value: {request: lockRequest}});

        try {
            // 1. Refresh network error (non-Error throw and Error throw)
            let calls = 0;
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                const url = String(input);
                if (url.includes('/auth/refresh')) {
                    calls += 1;
                    if (calls === 1) throw new Error('offline');
                    throw 'string-err';
                }
                return jsonRes({message: 'unauth'}, 401, 'Unauthorized');
            }));
            await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 0, code: 'NETWORK_ERROR'});
            await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 0, message: 'Chưa kết nối được tới hệ thống. Bạn thử lại sau 30 giây nha.'});
            expect(lockRequest).toHaveBeenCalled();

            // 2. Refresh AbortError rethrown directly
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                if (String(input).includes('/auth/refresh')) {
                    const abort = new Error('aborted');
                    abort.name = 'AbortError';
                    throw abort;
                }
                return jsonRes({}, 401);
            }));
            await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({name: 'AbortError'});

            // 3. Refresh returns 429
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                if (String(input).includes('/auth/refresh')) return jsonRes({}, 429, 'Too Many Requests');
                return jsonRes({}, 401);
            }));
            await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 429, code: 'RATE_LIMITED'});

            // 4. Refresh returns 500 (with empty statusText fallback)
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                if (String(input).includes('/auth/refresh')) return new Response('', {status: 500, statusText: ''});
                return jsonRes({}, 401);
            }));
            await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 500, error: 'Error'});

            // 5. Refresh returns 401, session marker present, /auth/me returns same user -> retry succeeds
            setAuthSession({user: {id: 55}});
            let protectedCalls = 0;
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                const url = String(input);
                if (url.includes('/auth/refresh')) return jsonRes({}, 401);
                if (url.includes('/auth/me')) return jsonRes({id: 55}, 200);
                protectedCalls += 1;
                if (protectedCalls === 1) return jsonRes({}, 401);
                return jsonRes({ok: true}, 200);
            }));
            await expect(apiClient.get<{ok: boolean}>('/api/v1/protected')).resolves.toEqual({ok: true});

            // 6. Refresh returns 401, /auth/me returns DIFFERENT user -> AbortError
            setAuthSession({user: {id: 55}});
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                const url = String(input);
                if (url.includes('/auth/refresh')) return jsonRes({}, 401);
                if (url.includes('/auth/me')) return jsonRes({id: 999}, 200);
                return jsonRes({}, 401);
            }));
            await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({name: 'AbortError'});

            // 7. Refresh returns 401, /auth/me throws network error -> SESSION_EXPIRED
            setAuthSession({user: {id: 55}});
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                const url = String(input);
                if (url.includes('/auth/refresh')) return jsonRes({}, 401);
                if (url.includes('/auth/me')) throw new Error('me failed');
                return jsonRes({}, 401);
            }));
            await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 401, code: 'SESSION_EXPIRED'});

            // 8. Refresh succeeds with accessToken, retry mutating request with fresh CSRF cookie, retry still 401 clears session
            document.cookie = 'XSRF-TOKEN=fresh-csrf; path=/';
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                if (String(input).includes('/auth/refresh')) return jsonRes({accessToken: 'new-tok'}, 200);
                return jsonRes({message: 'still unauth'}, 401);
            }));
            await expect(apiClient.post('/api/v1/orders', {a: 1})).rejects.toMatchObject({status: 401});

            // 9. Concurrent 401 requests coalesce into a single refreshFlight
            let refreshCount = 0;
            let reqCount = 0;
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                if (String(input).includes('/auth/refresh')) {
                    refreshCount += 1;
                    await Promise.resolve();
                    return jsonRes({accessToken: ''}, 200);
                }
                reqCount += 1;
                if (reqCount <= 2) return jsonRes({}, 401);
                return jsonRes({ok: reqCount}, 200);
            }));
            const [r1, r2] = await Promise.all([
                apiClient.get('/api/v1/items/1'),
                apiClient.get('/api/v1/items/2'),
            ]);
            expect(refreshCount).toBe(1);
            expect(r1).toBeTruthy();
            expect(r2).toBeTruthy();
        } finally {
            Object.defineProperty(navigator, 'locks', {configurable: true, value: undefined});
        }
    });

    it('covers sendRequest errors, transport events, CSRF retry, 403 toast/permissions, apiClient methods, request overloads, probeApiHealth, uploadPresignedBinary', async () => {
        const transportStates: string[] = [];
        const permEvents: Event[] = [];
        const toasts: unknown[] = [];
        const onT = (e: Event) => transportStates.push((e as CustomEvent).detail.state);
        const onP = (e: Event) => permEvents.push(e);
        const onToast = (e: Event) => toasts.push((e as CustomEvent).detail);
        window.addEventListener(TRANSPORT_EVENT, onT);
        window.addEventListener(PERMISSIONS_EVENT, onP);
        window.addEventListener('uav:toast', onToast);

        try {
            // AbortError in sendRequest rethrows without transport unreachable
            const abortErr = new Error('cancelled');
            abortErr.name = 'AbortError';
            vi.stubGlobal('fetch', vi.fn(async () => {
                throw abortErr;
            }));
            await expect(apiClient.get('/api/v1/test')).rejects.toMatchObject({name: 'AbortError'});

            // Non-Error throw in sendRequest
            vi.stubGlobal('fetch', vi.fn(async () => {
                throw 'down';
            }));
            await expect(apiClient.get('/api/v1/test')).rejects.toMatchObject({status: 0, message: 'Chưa kết nối được tới hệ thống. Bạn thử lại sau 30 giây nha.'});
            expect(transportStates).toContain('server_unreachable');

            // 503 maintenance event + non-JSON error body
            vi.stubGlobal('fetch', vi.fn(async () => new Response('down', {status: 503, statusText: 'Service Unavailable'})));
            await expect(apiClient.get('/api/v1/test')).rejects.toMatchObject({status: 503});
            expect(transportStates).toContain('maintenance');

            // CSRF retry: first 403 CSRF_INVALID with old cookie, cookie rotates, second returns 200
            document.cookie = 'XSRF-TOKEN=old-tok; path=/';
            let csrfCalls = 0;
            vi.stubGlobal('fetch', vi.fn(async () => {
                csrfCalls += 1;
                if (csrfCalls === 1) {
                    document.cookie = 'XSRF-TOKEN=new-tok; path=/';
                    return new Response(JSON.stringify({code: 'CSRF_INVALID', message: 'Bad CSRF'}), {status: 403, headers: {'content-type': 'application/json', 'x-xsrf-token': 'new-tok'}});
                }
                return jsonRes({saved: true}, 200);
            }));
            await expect(apiClient.post('/api/v1/save', {x: 1})).resolves.toEqual({saved: true});

            // CSRF retry fails with non-JSON 403 -> does NOT trigger permissions event if CSRF_INVALID or DOES if generic 403
            document.cookie = 'XSRF-TOKEN=old2; path=/';
            let csrfFailCalls = 0;
            vi.stubGlobal('fetch', vi.fn(async () => {
                csrfFailCalls += 1;
                if (csrfFailCalls === 1) {
                    document.cookie = 'XSRF-TOKEN=new2; path=/';
                    return new Response(JSON.stringify({code: 'CSRF_INVALID'}), {status: 403, headers: {'content-type': 'application/json', 'x-xsrf-token': 'new2'}});
                }
                return new Response('still forbidden', {status: 403, statusText: 'Forbidden'});
            }));
            await expect(apiClient.post('/api/v1/save2', {x: 2})).rejects.toMatchObject({status: 403});
            expect(permEvents.length).toBeGreaterThanOrEqual(1);
            expect(toasts.length).toBeGreaterThanOrEqual(1);

            // 403 on /api/v1/permissions/me does not dispatch PERMISSIONS_EVENT
            const prevPerm = permEvents.length;
            vi.stubGlobal('fetch', vi.fn(async () => jsonRes({message: 'Forbidden', fields: {title: 'Required'}}, 403)));
            await expect(apiClient.get('/api/v1/permissions/me')).rejects.toMatchObject({
                status: 403,
                fields: {title: 'Required'},
            });
            expect(permEvents.length).toBe(prevPerm);

            // apiRequest: 204, application/pdf blob, text/plain, and apiClient.getBlob / put / patch / delete / post without body
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                const url = String(input);
                if (url.endsWith('/204')) return new Response(null, {status: 204});
                if (url.endsWith('/pdf')) return new Response('PDFDATA', {status: 200, headers: {'content-type': 'application/pdf'}});
                if (url.endsWith('/txt')) return new Response('hello', {status: 200, headers: {'content-type': 'text/plain'}});
                return jsonRes({ok: true}, 200);
            }));
            expect(await apiRequest('/api/v1/204')).toBeUndefined();
            expect((await apiRequest<Blob>('/api/v1/pdf')).size).toBe(7);
            expect(await apiRequest('/api/v1/txt')).toBe('hello');
            expect((await apiClient.getBlob('/api/v1/pdf')).size).toBe(7);
            expect((await apiClient.getBlob('/api/v1/pdf', {headers: {accept: 'application/pdf'}})).size).toBe(7);
            expect(await apiClient.post('/api/v1/p')).toEqual({ok: true});
            expect(await apiClient.put('/api/v1/u', {a: 1})).toEqual({ok: true});
            expect(await apiClient.put('/api/v1/u')).toEqual({ok: true});
            expect(await apiClient.patch('/api/v1/pa', {a: 1})).toEqual({ok: true});
            expect(await apiClient.patch('/api/v1/pa')).toEqual({ok: true});
            expect(await apiClient.delete('/api/v1/d')).toEqual({ok: true});

            // request() 3-arg overload (with token, with body, without body, with existing content-type)
            expect(await request('http://localhost:8080', '/api/v1/r1', {method: 'POST', token: 't1', body: {a: 1}})).toEqual({ok: true});
            expect(await request('http://localhost:8080', '/api/v1/r2', {method: 'GET'})).toEqual({ok: true});
            expect(await request('http://localhost:8080', '/api/v1/r3', {method: 'POST', headers: {'content-type': 'text/plain'}, body: {a: 1}})).toEqual({ok: true});

            // request() 2-arg overload (object, string, Blob, FormData, token)
            expect(await request('/api/v1/o1', {method: 'POST', token: 't2', body: {x: 1}})).toEqual({ok: true});
            expect(await request('/api/v1/o2', {method: 'POST', body: 'raw'})).toEqual({ok: true});
            expect(await request('/api/v1/o3', {method: 'POST', body: new Blob(['b'])})).toEqual({ok: true});
            expect(await request('/api/v1/o4', {method: 'POST', body: new FormData()})).toEqual({ok: true});

            // Non-API origin request uses credentials: 'omit'
            expect(await apiClient.get('https://external.example.com/data')).toEqual({ok: true});

            // probeApiHealth: 502/503/504 -> maintenance, 200 -> online, throw -> server_unreachable
            vi.stubGlobal('fetch', vi.fn(async () => new Response('', {status: 502})));
            expect(await probeApiHealth()).toBe('maintenance');
            vi.stubGlobal('fetch', vi.fn(async () => new Response('', {status: 200})));
            expect(await probeApiHealth()).toBe('online');
            vi.stubGlobal('fetch', vi.fn(async () => {
                throw new Error('offline');
            }));
            expect(await probeApiHealth()).toBe('server_unreachable');

            // uploadPresignedBinary: ok & error
            vi.stubGlobal('fetch', vi.fn(async () => new Response(null, {status: 200})));
            await expect(uploadPresignedBinary('https://r2.example.com/obj', new Blob(['abc']), 'image/png')).resolves.toBeUndefined();
            vi.stubGlobal('fetch', vi.fn(async () => new Response(null, {status: 403})));
            await expect(uploadPresignedBinary('https://r2.example.com/obj', new Blob(['abc']), 'image/png')).rejects.toThrow('Tải tệp lên kho lưu trữ thất bại');
        } finally {
            window.removeEventListener(TRANSPORT_EVENT, onT);
            window.removeEventListener(PERMISSIONS_EVENT, onP);
            window.removeEventListener('uav:toast', onToast);
        }

        // ApiError shape sanity
        const err = new ApiError(400, 'Bad', 'msg', '/p', 'CODE', {f: 'err'});
        expect(err.name).toBe('ApiError');
        expect(err.path).toBe('/p');
    });
});

describe('src/lib/realtime-ws.ts branch coverage', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        localStorage.clear();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        localStorage.clear();
    });

    it('resolves all WebSocket URL formats (http, https, ws, wss, relative path, fallback, with/without token)', () => {
        expect(resolveRealtimeWsUrl(' tok 1 ', 'https://api.uav.vn/api/v1/')).toBe('wss://api.uav.vn/api/v1/ws/realtime?visitorToken=tok%201');
        expect(resolveRealtimeWsUrl(null, 'http://api.uav.vn/api/v1/ws/realtime')).toBe('ws://api.uav.vn/api/v1/ws/realtime');
        expect(resolveRealtimeWsUrl('', 'wss://ws.uav.vn/')).toBe('wss://ws.uav.vn/api/v1/ws/realtime');
        expect(resolveRealtimeWsUrl(undefined, 'ws://ws.uav.vn')).toBe('ws://ws.uav.vn/api/v1/ws/realtime');
        expect(resolveRealtimeWsUrl(null, '')).toBe('ws://localhost:8080/api/v1/ws/realtime');

        const origLoc = window.location;
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: {...origLoc, protocol: 'https:', host: 'app.uav.vn'},
        });
        expect(resolveRealtimeWsUrl('abc', '/api')).toBe('wss://app.uav.vn/api/v1/ws/realtime?visitorToken=abc');
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: {...origLoc, protocol: 'http:', host: 'app.uav.vn'},
        });
        expect(resolveRealtimeWsUrl(null, '/api')).toBe('ws://app.uav.vn/api/v1/ws/realtime');
        Object.defineProperty(window, 'location', {configurable: true, value: origLoc});
    });

    it('covers non-browser mode, socket errors, sendFrame errors, session events, online reconnect, upgrades, and teardown', () => {
        // Non-browser mode returns no-ops
        const ssr = createRealtimeWsManager({isBrowser: () => false});
        expect(ssr.getStatus()).toBe('disconnected');
        expect(ssr.sendFrame({type: 'PING'})).toBe(false);
        expect(ssr.sendVisitorTyping('  ', true)).toBe(false);
        ssr.acquire({authenticated: true})();
        ssr.subscribeStatus(() => {})();
        ssr.subscribeEvents(() => {})();

        // Fake socket factory
        class FakeSocket {
            readyState = 0;
            sent: string[] = [];
            onopen: (() => void) | null = null;
            onmessage: ((e: MessageEvent) => void) | null = null;
            onerror: (() => void) | null = null;
            onclose: (() => void) | null = null;
            throwOnSend = false;
            throwOnClose = false;
            constructor(public url: string) {}
            send(data: string) {
                if (this.throwOnSend) throw new Error('send fail');
                this.sent.push(data);
            }
            close() {
                if (this.throwOnClose) throw new Error('close fail');
                this.readyState = 3;
            }
        }

        const sockets: FakeSocket[] = [];
        let shouldThrowCreate = true;
        localStorage.setItem('uav_session', 'not-a-number:123');

        const mgr = createRealtimeWsManager({
            isBrowser: () => true,
            createSocket: (url) => {
                if (shouldThrowCreate) {
                    shouldThrowCreate = false;
                    throw new Error('ws ctor fail');
                }
                const s = new FakeSocket(url);
                sockets.push(s);
                return s as unknown as WebSocket;
            },
            heartbeatMs: 100,
            idleGraceMs: 50,
            backoffStepsMs: [20, 40],
        });

        const statuses: string[] = [];
        const frames: unknown[] = [];
        const unsubStatus = mgr.subscribeStatus((st) => statuses.push(st));
        const unsubEvents = mgr.subscribeEvents((fr) => frames.push(fr));

        // Acquire with neither auth nor token -> noop
        mgr.acquire({})();

        // Acquire with visitorToken when createSocket throws -> schedules reconnect
        const rel1 = mgr.acquire({visitorToken: 'v1'});
        expect(mgr.getStatus()).toBe('disconnected');

        // Advance past backoff -> creates socket 0
        localStorage.setItem('uav_session', '42:1000');
        vi.advanceTimersByTime(25);
        expect(sockets).toHaveLength(1);
        const s0 = sockets[0];

        // Open socket 0 -> heartbeat + status connected
        s0.readyState = 1;
        s0.onopen?.();
        expect(mgr.getStatus()).toBe('connected');
        vi.advanceTimersByTime(110);
        expect(s0.sent.some((m) => m.includes('PING'))).toBe(true);

        // Messages: non-string, invalid JSON, non-object, CONNECTED (authenticated: false), ORDER_UPDATED
        s0.onmessage?.({data: 123} as unknown as MessageEvent);
        s0.onmessage?.({data: '{bad'} as MessageEvent);
        s0.onmessage?.({data: 'null'} as MessageEvent);
        s0.onmessage?.({data: JSON.stringify({type: 'CONNECTED', timestamp: 't', authenticated: false, adminSupport: false})} as MessageEvent);
        s0.onmessage?.({data: JSON.stringify({type: 'ORDER_UPDATED', missionId: 1, status: 'READY'})} as MessageEvent);
        expect(frames).toHaveLength(2);

        // sendVisitorTyping blank & valid & sendFrame throwing
        expect(mgr.sendVisitorTyping('   ', true)).toBe(false);
        expect(mgr.sendVisitorTyping('v1', true)).toBe(true);
        s0.throwOnSend = true;
        expect(mgr.sendFrame({type: 'PING'})).toBe(false);
        s0.throwOnSend = false;

        // Second visitor token on open socket subscribes immediately
        const rel2 = mgr.acquire({visitorToken: 'v2'});
        expect(s0.sent.some((m) => m.includes('SUBSCRIBE_VISITOR') && m.includes('v2'))).toBe(true);

        // Acquiring authenticated consumer while serverAuthenticated === false forces reconnectNow -> socket 1
        s0.throwOnClose = true;
        const relAuth = mgr.acquire({authenticated: true});
        expect(sockets).toHaveLength(2);
        const s1 = sockets[1];
        s1.readyState = 1;
        s1.onopen?.();

        // onSessionEvent: same user id (42) does NOT reconnect
        window.dispatchEvent(new CustomEvent('uav:session', {detail: {user: {id: 42}}}));
        expect(sockets).toHaveLength(2);

        // onSessionEvent: detail without user.id keeps connectedUserId (42) -> no reconnect
        window.dispatchEvent(new CustomEvent('uav:session', {detail: {}}));
        expect(sockets).toHaveLength(2);

        // onSessionEvent: different user id (99) reconnects -> socket 2
        window.dispatchEvent(new CustomEvent('uav:session', {detail: {user: {id: 99}}}));
        expect(sockets).toHaveLength(3);
        const s2 = sockets[2];
        s2.readyState = 1;
        s2.onopen?.();

        // onSessionEvent: null detail (signed out) reconnects -> socket 3
        window.dispatchEvent(new CustomEvent('uav:session', {detail: null}));
        expect(sockets).toHaveLength(4);
        const s3 = sockets[3];

        // onSessionEvent: plain Event (no detail) reconnects -> socket 4
        window.dispatchEvent(new Event('uav:session'));
        expect(sockets).toHaveLength(5);
        const s4 = sockets[4];
        s4.onerror?.();
        s4.onclose?.();
        expect(mgr.getStatus()).toBe('disconnected');

        // Browser 'online' event reconnects immediately -> socket 5
        window.dispatchEvent(new Event('online'));
        expect(sockets).toHaveLength(6);

        // Stale socket callbacks are ignored
        s0.onopen?.();
        s0.onmessage?.({data: JSON.stringify({type: 'PONG', timestamp: 't'})} as MessageEvent);
        s0.onclose?.();

        // Double release + ref decrementing + idle teardown
        const rel2b = mgr.acquire({visitorToken: 'v2'});
        rel2b();
        rel2b(); // double release no-op
        rel2();
        rel1();
        relAuth();
        vi.advanceTimersByTime(60);
        expect(mgr.getStatus()).toBe('disconnected');

        // Session event when no consumers is ignored
        window.dispatchEvent(new CustomEvent('uav:session', {detail: {user: {id: 1}}}));
        mgr.disconnectAll();
        unsubStatus();
        unsubEvents();
    });

    it('covers readStoredSessionUserId when localStorage throws', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        const mgr = createRealtimeWsManager({
            isBrowser: () => true,
            createSocket: () => ({readyState: 1, send: vi.fn(), close: vi.fn()} as unknown as WebSocket),
        });
        const rel = mgr.acquire({authenticated: true});
        rel();
        mgr.disconnectAll();
    });
});
