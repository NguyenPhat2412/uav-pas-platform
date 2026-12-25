// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    apiClient,
    ApiError,
    apiRequest,
    knownSignedOut,
    probeApiHealth,
    rememberSessionUser,
    request,
    SESSION_STORAGE_KEY,
    sessionOwnerOf,
    setAuthSession,
    uploadPresignedBinary,
} from '@/lib/api';

function jsonRes(body: unknown, status = 200, statusText = 'OK') {
    return new Response(JSON.stringify(body), {
        status,
        statusText,
        headers: {'content-type': 'application/json'},
    });
}

describe('lib/api/index branch coverage', () => {
    const originalFetch = globalThis.fetch;

    beforeEach(() => {
        vi.restoreAllMocks();
        window.localStorage.clear();
        document.cookie = 'uav_session_present=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        document.cookie = 'uav_session_present_customer=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        document.cookie = 'uav_session_present_operations=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        document.cookie = 'uav_session_present_admin=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        document.documentElement.lang = '';
        setAuthSession(null, {broadcast: false});
    });

    afterEach(() => {
        globalThis.fetch = originalFetch;
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('covers locale detection (ja/jp via html lang and localStorage en/ja/jp and error), sessionOwnerOf, and storage failure in readStorage', async () => {
        expect(sessionOwnerOf(null)).toBeNull();
        expect(sessionOwnerOf('')).toBeNull();
        expect(sessionOwnerOf('42:12345')).toBe('42');

        // 1. ja via documentElement.lang
        document.documentElement.lang = 'ja-JP';
        globalThis.fetch = vi.fn().mockResolvedValue(jsonRes({message: 'Access denied'}, 403));
        await expect(apiClient.get('/api/v1/test-ja')).rejects.toBeInstanceOf(ApiError);

        // 2. jp via documentElement.lang
        document.documentElement.lang = 'jp';
        globalThis.fetch = vi.fn().mockResolvedValue(jsonRes({}, 429));
        await expect(apiClient.get('/api/v1/test-jp')).rejects.toMatchObject({status: 429, code: 'RATE_LIMITED'});

        // 3. localStorage en & ja & jp when documentElement.lang is empty
        document.documentElement.lang = '';
        window.localStorage.setItem('uav_locale', 'en');
        globalThis.fetch = vi.fn().mockResolvedValue(jsonRes({}, 429));
        await expect(apiClient.get('/api/v1/test-en')).rejects.toMatchObject({status: 429});

        window.localStorage.setItem('uav_locale', 'ja');
        globalThis.fetch = vi.fn().mockResolvedValue(jsonRes({}, 429));
        await expect(apiClient.get('/api/v1/test-ls-ja')).rejects.toMatchObject({status: 429});

        window.localStorage.setItem('uav_locale', 'jp');
        globalThis.fetch = vi.fn().mockResolvedValue(jsonRes({}, 429));
        await expect(apiClient.get('/api/v1/test-ls-jp')).rejects.toMatchObject({status: 429});

        // 4. readStorage catch branch when localStorage.getItem throws
        const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        expect(knownSignedOut()).toBe(false);
        getSpy.mockRestore();
    });

    it('covers sessionPresenceCookieName across ports 3100, 3200, 3300, other localhost port, and non-localhost host', () => {
        const origLocation = window.location;
        const setLoc = (hostname: string, port: string) => {
            Object.defineProperty(window, 'location', {
                configurable: true,
                value: {...origLocation, hostname, port},
            });
        };
        try {
            window.localStorage.setItem('uav_signed_out', '1');
            window.localStorage.removeItem(SESSION_STORAGE_KEY);

            setLoc('localhost', '3100');
            document.cookie = 'uav_session_present_customer=1; path=/';
            expect(knownSignedOut()).toBe(false);

            setLoc('localhost', '3200');
            document.cookie = 'uav_session_present_operations=1; path=/';
            expect(knownSignedOut()).toBe(false);

            setLoc('127.0.0.1', '3300');
            document.cookie = 'uav_session_present_admin=1; path=/';
            expect(knownSignedOut()).toBe(false);

            setLoc('localhost', '3999');
            expect(knownSignedOut()).toBe(true);

            setLoc('ops.uav.vn', '443');
            expect(knownSignedOut()).toBe(true);
        } finally {
            Object.defineProperty(window, 'location', {configurable: true, value: origLocation});
        }
    });

    it('covers non-browser storeSession/currentToken (typeof document === undefined) and rememberSessionUser', async () => {
        rememberSessionUser(55);
        expect(window.localStorage.getItem(SESSION_STORAGE_KEY)).toMatch(/^55:/);
        // Calling again with same user should not overwrite unnecessarily
        rememberSessionUser(55);

        const origDoc = globalThis.document;
        vi.stubGlobal('document', undefined);
        try {
            setAuthSession({accessToken: 'tok-123', refreshToken: 'ref-456', user: {id: 55}});
            expect(window.localStorage.getItem('token')).toBe('tok-123');
            expect(window.localStorage.getItem('refreshToken')).toBe('ref-456');

            const fetchMock = vi.fn().mockResolvedValue(jsonRes({ok: true}));
            globalThis.fetch = fetchMock;
            await apiClient.get('/api/v1/items');
            const sentHeaders = fetchMock.mock.calls[0][1].headers as Headers;
            expect(sentHeaders.get('authorization')).toBe('Bearer tok-123');

            // Clear tokens when session has no tokens
            setAuthSession(null);
            expect(window.localStorage.getItem('token')).toBeNull();
        } finally {
            vi.stubGlobal('document', origDoc);
        }
    });

    it('covers refreshAccess: AbortError, network error (non-Error), 5xx status, sessionStillValid network catch, navigator.locks, concurrent refreshFlight dedupe', async () => {
        // 1. AbortError during refresh rethrows AbortError
        const abortErr = Object.assign(new Error('Aborted'), {name: 'AbortError'});
        globalThis.fetch = vi.fn()
            .mockResolvedValueOnce(jsonRes({}, 401))
            .mockRejectedValueOnce(abortErr);
        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({name: 'AbortError'});

        // 2. Non-Error thrown during refresh -> ApiError NETWORK_ERROR
        globalThis.fetch = vi.fn()
            .mockResolvedValueOnce(jsonRes({}, 401))
            .mockRejectedValueOnce('socket-reset');
        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({code: 'NETWORK_ERROR', message: 'Chưa kết nối được tới hệ thống. Bạn thử lại sau 30 giây nha.'});

        // 3. Refresh returns 500 with empty statusText
        globalThis.fetch = vi.fn()
            .mockResolvedValueOnce(jsonRes({}, 401))
            .mockResolvedValueOnce(new Response('err', {status: 500, statusText: ''}));
        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 500, error: 'Error'});

        // 4. Refresh returns 401 while sessionMarkerPresent() is true and /auth/me throws network error -> falls through to 401 SESSION_EXPIRED
        rememberSessionUser(7);
        globalThis.fetch = vi.fn()
            .mockResolvedValueOnce(jsonRes({}, 401))
            .mockResolvedValueOnce(jsonRes({}, 401))
            .mockRejectedValueOnce(new Error('me failed'));
        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 401, code: 'SESSION_EXPIRED'});

        // 5. Refresh returns 401 while sessionMarkerPresent() is true and /auth/me succeeds for same user -> retries request with CSRF
        rememberSessionUser(7);
        document.cookie = 'XSRF-TOKEN=csrf-fresh; path=/';
        const locksReq = vi.fn((_name: string, fn: () => Promise<unknown>) => fn());
        Object.defineProperty(navigator, 'locks', {configurable: true, value: {request: locksReq}});
        globalThis.fetch = vi.fn()
            .mockResolvedValueOnce(jsonRes({}, 401))
            .mockResolvedValueOnce(jsonRes({}, 401))
            .mockResolvedValueOnce(jsonRes({id: 7}, 200))
            .mockResolvedValueOnce(jsonRes({saved: true}, 200));
        const res = await apiClient.post<{saved: boolean}>('/api/v1/save', {a: 1});
        expect(res.saved).toBe(true);
        expect(locksReq).toHaveBeenCalled();

        // 6. Concurrent 401 requests share refreshFlight promise & refresh returns empty accessToken
        let resolveRefresh!: (r: Response) => void;
        const refreshPromise = new Promise<Response>(r => { resolveRefresh = r; });
        const fetchMock = vi.fn((url: string) => {
            if (url.includes('/auth/refresh')) return refreshPromise;
            if (fetchMock.mock.calls.filter(c => c[0] === url).length === 1) {
                return Promise.resolve(jsonRes({}, 401));
            }
            return Promise.resolve(jsonRes({ok: true}, 200));
        });
        globalThis.fetch = fetchMock;
        const p1 = apiClient.get('/api/v1/a');
        const p2 = apiClient.get('/api/v1/b');
        await new Promise(r => setTimeout(r, 10));
        resolveRefresh(jsonRes({}, 200));
        await expect(Promise.all([p1, p2])).resolves.toEqual([{ok: true}, {ok: true}]);
        Object.defineProperty(navigator, 'locks', {configurable: true, value: undefined});
    });

    it('covers sendRequest AbortError, non-Error network error, CSRF retry failure with non-JSON, fields localization, apiClient methods without body, request() variants, probeApiHealth, and uploadPresignedBinary', async () => {
        // 1. sendRequest AbortError
        const sendAbortErr = Object.assign(new Error('aborted'), {name: 'AbortError'});
        globalThis.fetch = vi.fn().mockRejectedValueOnce(sendAbortErr);
        await expect(apiClient.get('/api/v1/x')).rejects.toMatchObject({name: 'AbortError'});

        // 2. sendRequest non-Error thrown
        globalThis.fetch = vi.fn().mockRejectedValueOnce('offline-string');
        await expect(apiClient.get('/api/v1/x')).rejects.toMatchObject({code: 'NETWORK_ERROR', message: 'Chưa kết nối được tới hệ thống. Bạn thử lại sau 30 giây nha.'});

        // 3. CSRF_INVALID retry that still fails with non-JSON response + 403 error with fields
        document.cookie = 'XSRF-TOKEN=old-tok; path=/';
        let call = 0;
        globalThis.fetch = vi.fn().mockImplementation(() => {
            call += 1;
            if (call === 1) {
                document.cookie = 'XSRF-TOKEN=new-tok; path=/';
                return Promise.resolve(jsonRes({code: 'CSRF_INVALID', message: 'bad csrf'}, 403));
            }
            return Promise.resolve(new Response('forbidden text', {status: 403, statusText: 'Forbidden'}));
        });
        await expect(apiClient.post('/api/v1/mutate')).rejects.toMatchObject({status: 403});

        // 4. Error with fields mapping
        globalThis.fetch = vi.fn().mockResolvedValueOnce(
            jsonRes({error: 'Bad Request', message: 'Invalid', fields: {area: 'UNKNOWN_FIELD_ERR'}}, 400),
        );
        await expect(apiClient.put('/api/v1/put-empty')).rejects.toMatchObject({
            status: 400,
            fields: {area: 'UNKNOWN_FIELD_ERR'},
        });

        // 5. apiClient patch/put/post with and without body, getBlob with custom accept, pdf response, text response, 204 response
        globalThis.fetch = vi.fn()
            .mockResolvedValueOnce(jsonRes({p: 1}))
            .mockResolvedValueOnce(jsonRes({p: 2}))
            .mockResolvedValueOnce(new Response('pdf-bytes', {status: 200, headers: {'content-type': 'application/pdf'}}))
            .mockResolvedValueOnce(new Response('plain', {status: 200, headers: {'content-type': 'text/plain'}}))
            .mockResolvedValueOnce(new Response(null, {status: 204}))
            .mockResolvedValueOnce(new Response('bin', {status: 200}));
        await apiClient.patch('/api/v1/patch-empty');
        await apiClient.patch('/api/v1/patch-body', {k: 1});
        await apiRequest('/api/v1/pdf');
        expect(await apiRequest<string>('/api/v1/txt')).toBe('plain');
        expect(await apiRequest('/api/v1/empty')).toBeUndefined();
        await apiClient.getBlob('/api/v1/blob', {headers: {accept: 'image/png'}});

        // 6. request() both overloads (with/without token, body types)
        globalThis.fetch = vi.fn().mockImplementation(() => Promise.resolve(jsonRes({ok: true})));
        await request('http://localhost:8080', '/api/v1/r1', {method: 'POST', token: 't1', body: {a: 1}});
        await request('http://localhost:8080', '/api/v1/r2');
        await request('http://localhost:8080/api/v1/r3', {method: 'POST', token: 't2', body: new FormData()});
        await request('http://localhost:8080/api/v1/r4', {method: 'POST', body: 'raw-str'});
        await request('http://localhost:8080/api/v1/r5', {method: 'POST', body: {x: 1}});

        // 7. probeApiHealth: maintenance (502/503/504), online, server_unreachable
        globalThis.fetch = vi.fn()
            .mockResolvedValueOnce(new Response('', {status: 503}))
            .mockResolvedValueOnce(new Response('', {status: 200}))
            .mockRejectedValueOnce(new Error('down'));
        expect(await probeApiHealth()).toBe('maintenance');
        expect(await probeApiHealth()).toBe('online');
        expect(await probeApiHealth()).toBe('server_unreachable');

        // 8. uploadPresignedBinary ok & error
        globalThis.fetch = vi.fn()
            .mockResolvedValueOnce(new Response('', {status: 200}))
            .mockResolvedValueOnce(new Response('', {status: 403}));
        await uploadPresignedBinary('https://r2.example.com/u', new Blob(['a']), 'image/png');
        await expect(uploadPresignedBinary('https://r2.example.com/u', new Blob(['a']), 'image/png')).rejects.toThrow('Tải tệp lên kho lưu trữ thất bại');
    });
});
