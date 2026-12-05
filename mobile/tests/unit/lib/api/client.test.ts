import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {
    apiClient,
    apiImageSource,
    fetchApiBase64DataUri,
    onTransportStatus,
    readLocalBlob,
    uploadToSignedUrl,
    type TransportSignal,
} from '@/lib/api/client';
import {sessionStore} from '@/lib/api/session';
import {getApiBaseUrl} from '@/config/env';
import {setPresentationLocale} from '@/shared/lib/presentation';

const platformMock = vi.hoisted(() => ({OS: 'ios'}));

vi.mock('react-native', () => ({Platform: platformMock}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));


function jsonResponse(status: number, body: unknown) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {'content-type': 'application/json'},
    });
}

describe('mobile apiClient wrapper', () => {
    beforeEach(async () => {
        platformMock.OS = 'ios';
        setPresentationLocale('vi');
        await sessionStore.clear('signed-out');
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        delete (globalThis as {__uavNetworkStore?: unknown}).__uavNetworkStore;
    });

    test('emits transport signals (online, maintenance on 502/503/504, server on network error) and ignores aborted errors', async () => {
        const signals: TransportSignal[] = [];
        const unsub = onTransportStatus(signal => signals.push(signal));

        const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()
            .mockResolvedValueOnce(jsonResponse(200, {ok: true}))
            .mockResolvedValueOnce(jsonResponse(503, {message: 'maintenance'}))
            .mockRejectedValueOnce(new TypeError('Failed to fetch'))
            .mockImplementationOnce(async (_url: string, init?: RequestInit) => {
                expect(init?.signal?.aborted).toBe(true);
                throw new DOMException('Aborted', 'AbortError');
            });
        vi.stubGlobal('fetch', fetchMock);

        await expect(apiClient.get('/api/v1/health')).resolves.toEqual({ok: true});
        await expect(apiClient.get('/api/v1/health')).rejects.toMatchObject({status: 503});
        await expect(apiClient.get('/api/v1/health')).rejects.toMatchObject({code: 'NETWORK_ERROR'});

        const controller = new AbortController();
        controller.abort();
        await expect(apiClient.get('/api/v1/health', {signal: controller.signal})).rejects.toBeDefined();

        expect(signals).toEqual(['online', 'maintenance', 'server']);
        unsub();
    });

    test('sets x-client header per Platform.OS and accept-language from presentation locale', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse(200, {ok: true}));
        vi.stubGlobal('fetch', fetchMock);

        platformMock.OS = 'android';
        setPresentationLocale('en');
        await apiClient.get('/api/v1/ping');

        const firstInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
        expect(firstInit.headers).toMatchObject({'x-client': 'android', 'accept-language': 'en'});

        platformMock.OS = 'ios';
        setPresentationLocale('vi');
        await apiClient.get('/api/v1/ping');
        const secondInit = fetchMock.mock.calls[1]?.[1] as RequestInit;
        expect(secondInit.headers).toMatchObject({'x-client': 'ios', 'accept-language': 'vi'});
    });

    test('localizes known backend error messages and attaches error code', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(401, {message: 'Invalid username/email or password'})));
        setPresentationLocale('vi');

        let caught: unknown;
        try {
            await apiClient.post('/api/v1/auth/login', {usernameOrEmail: 'u', password: 'p'});
        } catch (err) {
            caught = err;
        }
        expect(caught).toMatchObject({status: 401, code: 'INVALID_CREDENTIALS'});
        expect((caught as Error).message).toBe('Tên đăng nhập, email hoặc mật khẩu không đúng.');
    });

    test('readLocalBlob and uploadToSignedUrl PUT to signed URL without Bearer token and with If-None-Match', async () => {
        await sessionStore.save({accessToken: 'secret-jwt', refreshToken: 'secret-ref'});
        const fileBlob = new Blob([new Uint8Array([1, 2, 3, 4])], {type: 'image/jpeg'});

        const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
            if (url.startsWith('file://')) {
                return {blob: async () => fileBlob} as unknown as Response;
            }
            return new Response(null, {status: 200});
        });
        vi.stubGlobal('fetch', fetchMock);

        const loaded = await readLocalBlob('file:///tmp/photo.jpg');
        expect(loaded.size).toBe(4);

        const signedUrl = 'https://storage.r2.example/bucket/obj?X-Amz-Signature=deadbeef';
        await uploadToSignedUrl(signedUrl, 'file:///tmp/photo.jpg', 'image/jpeg');

        const putCall = fetchMock.mock.calls.find(call => call[0] === signedUrl);
        expect(putCall).toBeDefined();
        const putInit = putCall?.[1] as RequestInit;
        expect(putInit.method).toBe('PUT');
        expect(putInit.body).toBe(fileBlob);
        expect(putInit.headers).toEqual({'If-None-Match': '*', 'Content-Type': 'image/jpeg'});
        expect((putInit.headers as Record<string, string>).authorization).toBeUndefined();

        // Also supports passing a pre-fetched Blob directly without calling fetch(fileUri) again
        fetchMock.mockClear();
        await uploadToSignedUrl(signedUrl, fileBlob, 'application/pdf');
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect((fetchMock.mock.calls[0]?.[1] as RequestInit).headers).toEqual({
            'If-None-Match': '*',
            'Content-Type': 'application/pdf',
        });
    });

    test('apiImageSource resolves relative /api/ paths with Bearer header and leaves external URLs untouched', async () => {
        expect(apiImageSource(null)).toBeUndefined();
        expect(apiImageSource('')).toBeUndefined();
        expect(apiImageSource('https://cdn.example.com/a.png')).toEqual({uri: 'https://cdn.example.com/a.png'});

        expect(apiImageSource('/api/v1/users/5/avatar?v=1')).toEqual({
            uri: `${getApiBaseUrl()}/api/v1/users/5/avatar?v=1`,
            headers: undefined,
        });

        await sessionStore.save({accessToken: 'tok-img', refreshToken: 'ref-img'});
        expect(apiImageSource('/api/v1/users/5/avatar?v=2')).toEqual({
            uri: `${getApiBaseUrl()}/api/v1/users/5/avatar?v=2`,
            headers: {Authorization: 'Bearer tok-img'},
        });
    });

    test('fetchApiBase64DataUri downloads binary payload with Accept header and encodes data URI', async () => {
        const bytes = new Uint8Array([37, 80, 68, 70]); // "%PDF"
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(bytes, {status: 200, headers: {'content-type': 'application/pdf'}}));
        vi.stubGlobal('fetch', fetchMock);

        const dataUri = await fetchApiBase64DataUri('/api/v1/billing/invoices/9/receipt');
        expect(dataUri).toBe('data:application/pdf;base64,JVBERg==');
        const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
        expect(init.headers).toMatchObject({Accept: 'application/pdf'});
    });

    test('blocks API calls with Offline error in __DEV__ when __uavNetworkStore.netDisconnected is true', async () => {
        vi.stubGlobal('__DEV__', true);
        (globalThis as {__uavNetworkStore?: {netDisconnected: boolean}}).__uavNetworkStore = {netDisconnected: true};
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);

        await expect(apiClient.get('/api/v1/me')).rejects.toMatchObject({code: 'NETWORK_ERROR'});
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
