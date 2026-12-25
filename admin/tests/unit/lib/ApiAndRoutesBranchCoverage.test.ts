// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    API_ROUTES,
    ApiError,
    apiClient,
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

function jsonRes(body: unknown, status = 200, statusText = 'OK'): Response {
    return new Response(JSON.stringify(body), {
        status,
        statusText,
        headers: {'content-type': 'application/json'},
    });
}

describe('API_ROUTES full path builder coverage', () => {
    it('invokes every dynamic route builder cleanly', () => {
        expect(API_ROUTES.users.status(7)).toBe('/api/v1/users/7/status');
        expect(API_ROUTES.users.effectivePermissions(7)).toBe('/api/v1/users/7/effective-permissions');
        expect(API_ROUTES.users.overrides(7)).toBe('/api/v1/users/7/permission-overrides');
        expect(API_ROUTES.users.removeOverride(7, 'A/B')).toContain('A%2FB');
        expect(API_ROUTES.stations.detail(3)).toBe('/api/v1/stations/3');
        expect(API_ROUTES.stations.status(3)).toBe('/api/v1/stations/3/status');
        expect(API_ROUTES.uavs.telemetry(9)).toBe('/api/v1/uavs/9/telemetry');
        expect(API_ROUTES.simulation.session(9)).toBe('/api/v1/simulation/sessions/9');
        expect(API_ROUTES.simulation.commands(9)).toBe('/api/v1/simulation/sessions/9/commands');
        expect(API_ROUTES.simulation.rehearseMission(5)).toBe('/api/v1/simulation/rehearse-mission/5');
        expect(API_ROUTES.inventory.equipmentById(4)).toBe('/api/v1/inventory/equipment/4');
        expect(API_ROUTES.inventory.equipmentStockIn(4)).toBe('/api/v1/inventory/equipment/4/stock-in');
        expect(API_ROUTES.inventory.equipmentReserve(4)).toBe('/api/v1/inventory/equipment/4/reserve');
        expect(API_ROUTES.inventory.equipmentRelease(4)).toBe('/api/v1/inventory/equipment/4/release');
        expect(API_ROUTES.inventory.equipmentMove(4, 'transfer', 8)).toBe('/api/v1/inventory/equipment/4/transfer/8');
        expect(API_ROUTES.inventory.equipmentMove(4, 'checkout')).toBe('/api/v1/inventory/equipment/4/checkout');
        expect(API_ROUTES.inventory.itemById(4)).toBe('/api/v1/inventory/items/4');
        expect(API_ROUTES.inventory.approveRequest(4)).toBe('/api/v1/inventory/requests/4/approve');
        expect(API_ROUTES.inventory.rejectRequest(4)).toBe('/api/v1/inventory/requests/4/reject');
        expect(API_ROUTES.inventory.returnRequest(4)).toBe('/api/v1/inventory/requests/4/return');

        expect(API_ROUTES.missions.confirm(1)).toBe('/api/v1/missions/1/confirm');
        expect(API_ROUTES.missions.reject(1)).toBe('/api/v1/missions/1/reject');
        expect(API_ROUTES.missions.ready(1)).toBe('/api/v1/missions/1/ready');
        expect(API_ROUTES.missions.start(1)).toBe('/api/v1/missions/1/start');
        expect(API_ROUTES.missions.complete(1)).toBe('/api/v1/missions/1/complete');
        expect(API_ROUTES.missions.fail(1)).toBe('/api/v1/missions/1/fail');
        expect(API_ROUTES.missions.forceFail(1)).toBe('/api/v1/missions/1/force-fail');
        expect(API_ROUTES.missions.accept(1)).toBe('/api/v1/missions/1/accept');
        expect(API_ROUTES.missions.reportConflict(1)).toBe('/api/v1/missions/1/report-conflict');
        expect(API_ROUTES.missions.assignUav(1)).toBe('/api/v1/missions/1/assign-uav');
        expect(API_ROUTES.missions.assignOperator(1)).toBe('/api/v1/missions/1/assign-operator');
        expect(API_ROUTES.missions.assignStation(1)).toBe('/api/v1/missions/1/assign-station');

        expect(API_ROUTES.media.detail(2)).toBe('/api/v1/media/2');
        expect(API_ROUTES.media.uploadUrl(2)).toBe('/api/v1/media/2/upload-url');
        expect(API_ROUTES.media.confirm(2)).toBe('/api/v1/media/2/confirm');
        expect(API_ROUTES.media.confirmUpload(2)).toBe('/api/v1/media/2/confirm-upload');
        expect(API_ROUTES.media.completeUpload(2)).toBe('/api/v1/media/2/complete');

        expect(API_ROUTES.billing.invoiceCancel(6)).toBe('/api/v1/billing/invoices/6/cancel');
        expect(API_ROUTES.billing.payInvoice(6)).toBe('/api/v1/billing/invoices/6/pay');
        expect(API_ROUTES.adminMarketplace.providerDocuments(12)).toBe('/api/v1/admin/marketplace/providers/12/documents');
    });
});

describe('lib/api/index branch coverage', () => {
    beforeEach(() => {
        localStorage.clear();
        document.documentElement.lang = '';
        document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        document.cookie = 'uav_session_present=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        setAuthSession({user: {id: 1}});
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        document.documentElement.lang = '';
    });

    it('resolves locale from document lang (ja/jp/en) and localStorage (en/ja/jp) and handles storage errors', async () => {
        const fetchMock = vi.fn().mockImplementation(async () => jsonRes({message: 'Unauthorized'}, 403));
        vi.stubGlobal('fetch', fetchMock);

        document.documentElement.lang = 'ja-JP';
        await expect(apiClient.get('/api/v1/check')).rejects.toBeInstanceOf(ApiError);

        document.documentElement.lang = 'jp';
        await expect(apiClient.get('/api/v1/check')).rejects.toBeInstanceOf(ApiError);

        document.documentElement.lang = '';
        localStorage.setItem('uav_locale', 'en');
        await expect(apiClient.get('/api/v1/check')).rejects.toBeInstanceOf(ApiError);

        localStorage.setItem('uav_locale', 'jp');
        await expect(apiClient.get('/api/v1/check')).rejects.toBeInstanceOf(ApiError);

        // Storage throwing inside readStorage / currentLocale
        const origGetItem = Storage.prototype.getItem;
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('denied');
        });
        expect(knownSignedOut()).toBe(false);
        await expect(apiClient.get('/api/v1/check')).rejects.toBeInstanceOf(ApiError);
        Storage.prototype.getItem = origGetItem;
    });

    it('covers sessionOwnerOf, rememberSessionUser, and knownSignedOut cookie/storage branches', () => {
        expect(sessionOwnerOf(null)).toBeNull();
        expect(sessionOwnerOf('')).toBeNull();
        expect(sessionOwnerOf('42:12345')).toBe('42');

        setAuthSession(null);
        expect(knownSignedOut()).toBe(true);
        document.cookie = 'uav_session_present=1; path=/';
        expect(knownSignedOut()).toBe(false);

        rememberSessionUser(9);
        expect(localStorage.getItem(SESSION_STORAGE_KEY)).toMatch(/^9:/);
        rememberSessionUser(9); // same user, no overwrite
    });

    it('covers refreshAccess: navigator.locks, network AbortError, non-Error throw, 500, sessionStillValid non-Abort error, and empty accessToken', async () => {
        // 1. navigator.locks present + refresh succeeds with no accessToken
        const locksReq = vi.fn((_name: string, fn: () => Promise<unknown>) => fn());
        Object.defineProperty(navigator, 'locks', {value: {request: locksReq}, configurable: true});

        let calls = 0;
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            calls += 1;
            if (url.includes('/auth/refresh')) return jsonRes({});
            if (calls === 1) return jsonRes({}, 401);
            return jsonRes({ok: true}, 200);
        }));
        const res = await apiClient.post('/api/v1/protected', {a: 1});
        expect(res).toEqual({ok: true});
        expect(locksReq).toHaveBeenCalled();

        // 2. Refresh throws AbortError -> rethrown directly
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.includes('/auth/refresh')) {
                const err = new Error('aborted');
                err.name = 'AbortError';
                throw err;
            }
            return jsonRes({}, 401);
        }));
        await expect(apiClient.get('/api/v1/protected')).rejects.toThrow('aborted');

        // 3. Refresh throws non-Error -> NetworkError fallback message
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.includes('/auth/refresh')) throw 'offline-string';
            return jsonRes({}, 401);
        }));
        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({code: 'NETWORK_ERROR', message: 'Chưa kết nối được tới hệ thống. Bạn thử lại sau 30 giây nha.'});

        // 4. Refresh fails with 401, sessionMarkerPresent=true, /auth/me throws non-Abort error -> sessionStillValid returns false -> SESSION_EXPIRED
        setAuthSession({user: {id: 5}});
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.includes('/auth/refresh')) return jsonRes({}, 401);
            if (url.includes('/auth/me')) throw new Error('me-boom');
            return jsonRes({}, 401);
        }));
        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({code: 'SESSION_EXPIRED'});

        // 5. Refresh fails with 401, sessionMarkerPresent=true, /auth/me succeeds with same user -> retries request!
        setAuthSession({user: {id: 5}});
        let attempt = 0;
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.includes('/auth/refresh')) return jsonRes({}, 401);
            if (url.includes('/auth/me')) return jsonRes({id: 5}, 200);
            attempt += 1;
            return attempt === 1 ? jsonRes({}, 401) : jsonRes({ok: 2}, 200);
        }));
        expect(await apiClient.get('/api/v1/protected')).toEqual({ok: 2});

        // 6. Refresh fails with 500 -> server error without clearing session
        setAuthSession({user: {id: 5}});
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.includes('/auth/refresh')) return new Response('', {status: 503, statusText: ''});
            return jsonRes({}, 401);
        }));
        await expect(apiClient.get('/api/v1/protected')).rejects.toMatchObject({status: 503, error: 'Error'});

        // Cleanup navigator.locks
        Object.defineProperty(navigator, 'locks', {value: undefined, configurable: true});
    });

    it('covers sendRequest AbortError, non-Error network failure, CSRF retry success + failure, apiClient methods without body, request() variants, and uploadPresignedBinary', async () => {
        // 1. sendRequest fetch throws AbortError
        vi.stubGlobal('fetch', vi.fn(async () => {
            const err = new Error('user-abort');
            err.name = 'AbortError';
            throw err;
        }));
        await expect(apiClient.get('/api/v1/abort')).rejects.toThrow('user-abort');

        // 2. sendRequest fetch throws non-Error with aborted signal
        const ac = new AbortController();
        ac.abort();
        vi.stubGlobal('fetch', vi.fn(async () => {
            throw 'raw-net-fail';
        }));
        await expect(apiClient.get('/api/v1/net', {signal: ac.signal})).rejects.toMatchObject({code: 'NETWORK_ERROR', message: 'Chưa kết nối được tới hệ thống. Bạn thử lại sau 30 giây nha.'});

        // 3. CSRF_INVALID retry succeeds when XSRF cookie changes
        document.cookie = 'XSRF-TOKEN=old-token; path=/';
        let csrfCalls = 0;
        vi.stubGlobal('fetch', vi.fn(async () => {
            csrfCalls += 1;
            if (csrfCalls === 1) {
                document.cookie = 'XSRF-TOKEN=new-token; path=/';
                return new Response(JSON.stringify({code: 'CSRF_INVALID'}), {status: 403, headers: {'content-type': 'application/json', 'x-xsrf-token': 'new-token'}});
            }
            return jsonRes({retried: true}, 200);
        }));
        expect(await apiClient.post('/api/v1/csrf-ok')).toEqual({retried: true});

        // 4. CSRF_INVALID retry still fails with non-JSON body + fields localization
        document.cookie = 'XSRF-TOKEN=tok-a; path=/';
        let csrfFail = 0;
        vi.stubGlobal('fetch', vi.fn(async () => {
            csrfFail += 1;
            if (csrfFail === 1) {
                document.cookie = 'XSRF-TOKEN=tok-b; path=/';
                return new Response(JSON.stringify({code: 'CSRF_INVALID'}), {status: 403, headers: {'content-type': 'application/json', 'x-xsrf-token': 'tok-b'}});
            }
            return new Response('plain error', {status: 403, statusText: 'Forbidden'});
        }));
        await expect(apiClient.put('/api/v1/csrf-fail')).rejects.toMatchObject({status: 403});

        // 5. apiClient post/put/patch without body and with body, plus delete and getBlob with custom accept header
        vi.stubGlobal('fetch', vi.fn(async () => jsonRes({ok: true})));
        await apiClient.post('/api/v1/x');
        await apiClient.put('/api/v1/x');
        await apiClient.patch('/api/v1/x');
        await apiClient.patch('/api/v1/x', {k: 1});
        await apiClient.delete('/api/v1/x');
        const blob = await apiClient.getBlob('/api/v1/doc', {headers: {accept: 'application/pdf'}});
        expect(blob.size).toBeGreaterThan(0);

        // 6. request() with (url, path, options) and (url, options) with FormData/Blob/string/object
        await request('http://localhost:8080', '/api/v1/r1', {token: 'abc', body: {a: 1}});
        await request('http://localhost:8080', '/api/v1/r2', {headers: {'content-type': 'text/plain'}});
        await request('/api/v1/r3', {token: 'xyz', body: 'raw'});
        await request('/api/v1/r4', {body: new FormData()});
        await request('/api/v1/r5', {body: {json: true}});

        // 7. 400 error with detail.fields localized and missing code/message
        vi.stubGlobal('fetch', vi.fn(async () => jsonRes({fields: {name: 'INVALID_NAME'}}, 400)));
        await expect(apiRequest('/api/v1/fields')).rejects.toMatchObject({
            status: 400,
            fields: {name: 'INVALID_NAME'},
        });

        // 8. probeApiHealth maintenance, online, unreachable
        vi.stubGlobal('fetch', vi.fn(async () => new Response('', {status: 502})));
        expect(await probeApiHealth()).toBe('maintenance');
        vi.stubGlobal('fetch', vi.fn(async () => new Response('', {status: 200})));
        expect(await probeApiHealth()).toBe('online');
        vi.stubGlobal('fetch', vi.fn(async () => {
            throw new Error('down');
        }));
        expect(await probeApiHealth()).toBe('server_unreachable');

        // 9. uploadPresignedBinary ok + fail
        vi.stubGlobal('fetch', vi.fn(async () => new Response('', {status: 200})));
        await expect(uploadPresignedBinary('https://r2.example/put', new Blob(['a']), 'image/png')).resolves.toBeUndefined();
        vi.stubGlobal('fetch', vi.fn(async () => new Response('', {status: 500})));
        await expect(uploadPresignedBinary('https://r2.example/put', new Blob(['a']), 'image/png')).rejects.toThrow('Tải tệp lên kho lưu trữ thất bại');
    });

    it('covers session generation change mid-request (requireCurrent throws AbortError) and 401 retry with fresh XSRF cookie', async () => {
        document.cookie = 'XSRF-TOKEN=xsrf-1; path=/';
        let first = true;
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.includes('/auth/refresh')) {
                document.cookie = 'XSRF-TOKEN=xsrf-2; path=/';
                return jsonRes({accessToken: 'new-jwt'});
            }
            if (first) {
                first = false;
                return jsonRes({}, 401);
            }
            return jsonRes({ok: true});
        }));
        expect(await apiClient.post('/api/v1/mutate-401', {x: 1})).toEqual({ok: true});

        // Generation changed while fetch in flight
        vi.stubGlobal('fetch', vi.fn(async () => {
            setAuthSession({user: {id: 99}});
            return jsonRes({stale: true});
        }));
        await expect(apiClient.get('/api/v1/stale')).rejects.toThrow('Session changed');
    });
});
