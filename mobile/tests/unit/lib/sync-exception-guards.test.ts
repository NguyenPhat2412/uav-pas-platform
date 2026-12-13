import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {QueryClient} from '@tanstack/react-query';
import {ApiError, createApiClient, uploadProviderDocumentAsset, type SessionStore, type TokenPair} from '@/lib/api/core';
import {createRealtimeWsClient, type RealtimeSocketLike} from '@/lib/realtime/realtime-ws';
import {restoreQueryCache, shouldPersistQuery} from '@/lib/storage/query-cache';
import {resolveNotificationTarget} from '@/utils/portal-routing';
import {readSavedQueryCache, saveQueryCache} from '@/lib/storage/preferences';

vi.mock('@/config/env', () => ({
    getApiBaseUrl: () => 'https://api.example.com',
}));

vi.mock('@/lib/storage/secure-tokens', () => ({
    readTokens: vi.fn(async () => null),
    readSupportVisitorToken: vi.fn(async () => null),
}));

vi.mock('@/lib/storage/preferences', () => ({
    readSavedQueryCache: vi.fn(async () => null),
    saveQueryCache: vi.fn(async () => undefined),
}));

function makeMemorySession(initial: TokenPair | null) {
    let tokens = initial;
    let generation = 0;
    const store: SessionStore = {
        read: () => tokens,
        getGeneration: () => generation,
        save: vi.fn(async next => {
            generation += 1;
            tokens = next;
        }),
        clear: vi.fn(async () => {
            generation += 1;
            tokens = null;
        }),
    };
    return store;
}

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: {'Content-Type': 'application/json'},
    });
}

class FakeSocket implements RealtimeSocketLike {
    static instances: FakeSocket[] = [];
    readyState = 0;
    onopen: (() => void) | null = null;
    onmessage: ((event: { data?: unknown }) => void) | null = null;
    onerror: (() => void) | null = null;
    onclose: ((event?: { code?: number; reason?: string }) => void) | null = null;
    sent: string[] = [];
    closed = false;

    constructor(public readonly url: string) {
        FakeSocket.instances.push(this);
    }

    send(data: string): void {
        this.sent.push(data);
    }

    close(): void {
        this.closed = true;
        this.readyState = 3;
    }

    open(): void {
        this.readyState = 1;
        this.onopen?.();
    }

    emitFrame(frame: unknown): void {
        this.onmessage?.({data: JSON.stringify(frame)});
    }

    emitClose(code: number, reason = ''): void {
        this.readyState = 3;
        this.onclose?.({code, reason});
    }
}

describe('Mobile sync & exception guards', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        FakeSocket.instances = [];
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('createApiClient: logout during in-flight refresh does not resurrect cleared session', async () => {
        const session = makeMemorySession({accessToken: 'old-access', refreshToken: 'old-refresh'});
        let resolveRefresh!: (res: Response) => void;
        let markRefreshStarted!: () => void;
        const refreshStarted = new Promise<void>(resolve => {
            markRefreshStarted = resolve;
        });

        const client = createApiClient({
            baseUrl: 'https://api.example.com',
            refreshPath: '/api/v1/auth/refresh',
            session,
            headers: () => ({}),
            text: () => ({sessionExpired: 'Expired', tooManyRequests: 'Rate limited', failed: s => `HTTP ${s}`}),
            localize: m => m,
            codeOf: () => undefined,
            fetch: (async (input: RequestInfo | URL) => {
                const url = String(input);
                if (url.endsWith('/auth/refresh')) {
                    markRefreshStarted();
                    return new Promise<Response>(resolve => {
                        resolveRefresh = resolve;
                    });
                }
                return jsonResponse({message: 'Unauthorized'}, 401);
            }) as typeof fetch,
        });

        const reqPromise = client.get('/api/v1/missions').catch(err => err);
        await refreshStarted;
        // User logs out while /auth/refresh is still in flight
        await session.clear('signed-out');
        resolveRefresh(jsonResponse({accessToken: 'resurrected', refreshToken: 'new-refresh'}, 200));

        const err = await reqPromise;
        expect(err).toBeInstanceOf(ApiError);
        expect(session.save).not.toHaveBeenCalled();
        expect(session.read()).toBeNull();
    });

    test('createApiClient: /auth/apple 401 does not trigger refresh or clear session, and 403 triggers onForbidden', async () => {
        const session = makeMemorySession({accessToken: 'tok', refreshToken: 'ref'});
        const onForbidden = vi.fn();
        const calls: string[] = [];

        const client = createApiClient({
            baseUrl: 'https://api.example.com',
            refreshPath: '/api/v1/auth/refresh',
            session,
            onForbidden,
            headers: () => ({}),
            text: () => ({sessionExpired: 'Expired', tooManyRequests: 'Rate limited', failed: s => `HTTP ${s}`}),
            localize: m => m,
            codeOf: () => undefined,
            fetch: (async (input: RequestInfo | URL) => {
                const url = String(input);
                calls.push(url);
                if (url.endsWith('/auth/apple')) return jsonResponse({message: 'Invalid Apple token'}, 401);
                return jsonResponse({message: 'Forbidden'}, 403);
            }) as typeof fetch,
        });

        await expect(client.post('/api/v1/auth/apple', {idToken: 'bad'})).rejects.toMatchObject({status: 401});
        expect(calls.some(u => u.endsWith('/auth/refresh'))).toBe(false);
        expect(session.clear).not.toHaveBeenCalled();

        await expect(client.get('/api/v1/admin/settings')).rejects.toMatchObject({status: 403});
        expect(onForbidden).toHaveBeenCalledWith('/api/v1/admin/settings');
    });

    test('createApiClient: aborts hung requests after timeoutMs', async () => {
        vi.useFakeTimers();
        const session = makeMemorySession(null);

        const client = createApiClient({
            baseUrl: 'https://api.example.com',
            refreshPath: '/api/v1/auth/refresh',
            session,
            timeoutMs: 50,
            headers: () => ({}),
            text: () => ({sessionExpired: 'Expired', tooManyRequests: 'Rate limited', failed: s => `HTTP ${s}`}),
            localize: m => m,
            codeOf: () => undefined,
            fetch: ((_input: RequestInfo | URL, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () => {
                        const err = new Error('Aborted');
                        err.name = 'AbortError';
                        reject(err);
                    });
                })) as typeof fetch,
        });

        const pending = client.get('/api/v1/slow').catch(err => err);
        await vi.advanceTimersByTimeAsync(60);
        const err = await pending;
        expect(err).toBeInstanceOf(ApiError);
        expect((err as ApiError).status).toBe(0);
        expect((err as ApiError).code).toBe('NETWORK_ERROR');
    });

    test('uploadProviderDocumentAsset: validates blob size bounds and discards orphan upload on PUT failure', async () => {
        const post = vi.fn(async () => ({mediaId: 77, url: 'https://storage.example/put'}));
        const uploadBlob = vi.fn(async () => {
            throw new Error('storage down');
        });
        const discardUpload = vi.fn(async () => undefined);

        await expect(
            uploadProviderDocumentAsset(
                {uri: 'file:///empty.jpg', fileName: 'empty.jpg', mimeType: 'image/jpeg'},
                {
                    uploadUrlPath: '/api/v1/marketplace/provider/me/documents/upload-url',
                    confirmUrlPath: id => `/api/v1/marketplace/provider/me/documents/${id}/confirm`,
                    readBlob: async () => new Blob([]),
                    post: post as never,
                    uploadBlob,
                    discardUpload,
                },
            ),
        ).rejects.toMatchObject({code: 'FILE_TOO_LARGE'});
        expect(post).not.toHaveBeenCalled();

        await expect(
            uploadProviderDocumentAsset(
                {uri: 'file:///doc.jpg', fileName: 'doc.jpg', mimeType: 'image/jpeg'},
                {
                    uploadUrlPath: '/api/v1/marketplace/provider/me/documents/upload-url',
                    confirmUrlPath: id => `/api/v1/marketplace/provider/me/documents/${id}/confirm`,
                    readBlob: async () => new Blob(['payload']),
                    post: post as never,
                    uploadBlob,
                    discardUpload,
                },
            ),
        ).rejects.toThrow('storage down');
        expect(post).toHaveBeenCalledTimes(1);
        expect(discardUpload).toHaveBeenCalledWith(77);
    });

    test('createRealtimeWsClient: 1008 session_revoked stops reconnect and notifies onSessionRevoked', async () => {
        vi.useFakeTimers();
        const onSessionRevoked = vi.fn();
        const ws = createRealtimeWsClient({
            getBaseUrl: () => 'https://api.example.com',
            getAccessTokenSync: () => 'jwt-1',
            onSessionRevoked,
            getWebSocket: () => FakeSocket,
        });

        const unsub = ws.subscribe(vi.fn());
        await vi.advanceTimersByTimeAsync(1);
        expect(FakeSocket.instances).toHaveLength(1);
        FakeSocket.instances[0].open();
        FakeSocket.instances[0].emitClose(1008, 'session_revoked');

        expect(onSessionRevoked).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(10_000);
        // Must NOT reconnect after session revocation
        expect(FakeSocket.instances).toHaveLength(1);
        unsub();
    });

    test('createRealtimeWsClient: unauthenticated CONNECTED with active JWT refreshes access token', async () => {
        vi.useFakeTimers();
        let currentToken = 'expired-jwt';
        const refreshAccessToken = vi.fn(async () => {
            currentToken = 'fresh-jwt';
            return currentToken;
        });
        const ws = createRealtimeWsClient({
            getBaseUrl: () => 'https://api.example.com',
            getAccessTokenSync: () => currentToken,
            refreshAccessToken,
            getWebSocket: () => FakeSocket,
        });

        const unsub = ws.subscribe(vi.fn());
        await vi.advanceTimersByTimeAsync(1);
        expect(FakeSocket.instances).toHaveLength(1);
        FakeSocket.instances[0].open();
        FakeSocket.instances[0].emitFrame({type: 'CONNECTED', authenticated: false});

        await vi.advanceTimersByTimeAsync(1);
        expect(refreshAccessToken).toHaveBeenCalledTimes(1);
        unsub();
    });

    test('query-cache: excludes sensitive segments and purges corrupted/NaN persisted payloads', async () => {
        const okState = {status: 'success'} as never;
        expect(shouldPersistQuery({queryKey: ['session', 5, 'missions'], state: okState}, 5)).toBe(true);
        expect(shouldPersistQuery({queryKey: ['session', 5, 'marketplace', 'my-wallet'], state: okState}, 5)).toBe(false);
        expect(shouldPersistQuery({queryKey: ['session', 5, 'marketplace', 'my-profile'], state: okState}, 5)).toBe(false);
        expect(shouldPersistQuery({queryKey: ['session', 5, 'admin-quick', 'users'], state: okState}, 5)).toBe(false);
        expect(shouldPersistQuery({queryKey: ['session', 5, 'profile', '2fa-status'], state: okState}, 5)).toBe(false);

        const client = new QueryClient();
        vi.mocked(readSavedQueryCache).mockResolvedValueOnce('{broken-json');
        await restoreQueryCache(client, 5);
        expect(saveQueryCache).toHaveBeenCalledWith(5, null);

        vi.mocked(saveQueryCache).mockClear();
        vi.mocked(readSavedQueryCache).mockResolvedValueOnce(JSON.stringify({savedAt: null, state: {queries: []}}));
        await restoreQueryCache(client, 5);
        expect(saveQueryCache).toHaveBeenCalledWith(5, null);
    });

    test('portal-routing: supports moduleCode fallbacks, USER profile, and admin marketplace routing', () => {
        expect(resolveNotificationTarget({type: 'SYSTEM', moduleCode: 'BILLING', referenceType: null, referenceId: null}, 'customer')).toEqual({
            pathname: '/customer/billing',
        });
        expect(resolveNotificationTarget({type: 'SYSTEM', referenceType: 'USER', referenceId: 5}, 'customer')).toEqual({
            pathname: '/customer/profile',
        });
        expect(resolveNotificationTarget({type: 'SYSTEM', referenceType: 'INVOICE', referenceId: null}, 'customer')).toEqual({
            pathname: '/customer/billing',
        });
        expect(resolveNotificationTarget({type: 'SYSTEM', referenceType: 'AIRSPACE', referenceId: null}, 'customer', 'ROLE_CUSTOMER')).toEqual({
            pathname: '/customer/missions',
        });
        expect(
            resolveNotificationTarget(
                {type: 'SYSTEM', referenceType: 'PROVIDER', referenceId: 12},
                'operations',
                'ROLE_ADMIN',
                ['MARKETPLACE_MODERATE'],
            ),
        ).toEqual({
            pathname: '/operations/admin-quick',
        });
    });
});
