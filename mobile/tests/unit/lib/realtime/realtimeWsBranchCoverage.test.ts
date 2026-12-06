import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

vi.mock('@/config/env', () => ({
    getApiBaseUrl: () => 'https://api.example.com',
}));

vi.mock('@/lib/storage/secure-tokens', () => ({
    readTokens: vi.fn(async () => ({accessToken: 'stored-tok'})),
    readSupportVisitorToken: vi.fn(async () => 'stored-vis'),
}));

import {
    createRealtimeWsClient,
    realtimeWs,
    type RealtimeSocketLike,
} from '@/lib/realtime/realtime-ws';
import {sessionStore} from '@/lib/api/session';

class FakeSocket implements RealtimeSocketLike {
    static instances: FakeSocket[] = [];
    readyState = 0;
    onopen: (() => void) | null = null;
    onmessage: ((event: { data?: unknown }) => void) | null = null;
    onerror: (() => void) | null = null;
    onclose: (() => void) | null = null;
    sent: string[] = [];
    closed = false;
    failSend = false;
    url: string;

    constructor(url: string) {
        this.url = url;
        FakeSocket.instances.push(this);
    }

    send(data: string): void {
        if (this.failSend) throw new Error('send failed');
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
}

describe('realtime-ws branch coverage', () => {
    beforeEach(() => {
        FakeSocket.instances = [];
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('covers token rotation during ensureConnected, visitor subscribe on open, stale socket events, and subscribeVisitor offline path', async () => {
        let syncToken: string | null = 'tok-1';
        const client = createRealtimeWsClient({
            getBaseUrl: () => 'https://api.example.com',
            getAccessTokenSync: () => syncToken,
            getWebSocket: () => FakeSocket,
            heartbeatMs: 1000,
            backoffBaseMs: 500,
            backoffMaxMs: 2000,
        });

        const frames: unknown[] = [];
        const l1 = (f: unknown) => frames.push(f);
        const l2 = () => {};

        const unsub1 = client.subscribe(l1);
        await vi.advanceTimersByTimeAsync(0);
        expect(FakeSocket.instances).toHaveLength(1);
        const ws1 = FakeSocket.instances[0];

        // Set visitor token before socket opens so onopen triggers SUBSCRIBE_VISITOR (lines 206-208)
        client.setVisitorToken('vis-before-open');
        ws1.open();
        expect(ws1.sent).toContain(JSON.stringify({type: 'SUBSCRIBE_VISITOR', visitorToken: 'vis-before-open'}));

        // Setting same visitor token while open does not resend
        const sentCount = ws1.sent.length;
        client.setVisitorToken('vis-before-open');
        expect(ws1.sent).toHaveLength(sentCount);

        // Changing sync token then adding second subscriber triggers ensureConnected teardown (lines 246-249)
        syncToken = 'tok-2';
        const unsub2 = client.subscribe(l2);
        await vi.advanceTimersByTimeAsync(0);
        expect(FakeSocket.instances).toHaveLength(2);
        const ws2 = FakeSocket.instances[1];

        // Stale events on ws1 are ignored (lines 199, 234)
        ws1.onopen?.();
        ws1.onclose?.();

        // Unsubscribing l2 while l1 still active keeps socket alive (line 263 false branch)
        unsub2();
        expect(ws2.closed).toBe(false);

        // subscribeVisitor while socket is not yet open triggers ensureConnected branch (lines 320-325)
        ws2.readyState = 0;
        expect(client.subscribeVisitor('vis-offline')).toBe(false);

        // Open ws2, test subscribeVisitor when send fails (line 317 false branch)
        ws2.open();
        ws2.failSend = true;
        expect(client.subscribeVisitor('vis-fail')).toBe(false);
        ws2.failSend = false;

        // Clear visitor token while open triggers teardown & reconnect (lines 303-308)
        client.setVisitorToken('vis-live');
        client.setVisitorToken(null);
        await vi.advanceTimersByTimeAsync(0);
        expect(FakeSocket.instances.length).toBeGreaterThanOrEqual(3);

        // syncAccessToken(undefined) resets knownAccessToken to undefined (line 275)
        client.syncAccessToken(undefined);
        await vi.advanceTimersByTimeAsync(0);

        // Close triggers reconnect timer; clearing before fire exercises clearReconnect & unsub before timer
        const lastWs = FakeSocket.instances.at(-1)!;
        lastWs.open();
        lastWs.onclose?.();
        // Calling onclose while reconnect timer already pending or unsubscribing before timer fires
        unsub1();
        await vi.advanceTimersByTimeAsync(1000);
        expect(client.isConnected()).toBe(false);
    });

    test('covers no-listener guards, syncAccessToken with no listeners, and visitor token clear with no listeners', async () => {
        const client = createRealtimeWsClient({
            getBaseUrl: () => 'http://localhost:8080/api/v1',
            getAccessTokenSync: () => 'tok-a',
            getWebSocket: () => FakeSocket,
            backoffBaseMs: 200,
        });

        // subscribeVisitor with no listeners returns false without opening socket (line 320 false)
        expect(client.subscribeVisitor('vis-only')).toBe(false);
        expect(FakeSocket.instances).toHaveLength(0);

        // setVisitorToken with no listeners (line 298 false)
        client.setVisitorToken('vis-2');
        expect(FakeSocket.instances).toHaveLength(0);

        // syncAccessToken while no listeners
        client.syncAccessToken('tok-b');
        expect(FakeSocket.instances).toHaveLength(0);

        // Open, disconnect when token removed and reconnect timer cancelled
        const unsub = client.subscribe(() => {});
        await vi.advanceTimersByTimeAsync(0);
        const ws = FakeSocket.instances[0];
        ws.open();

        // Trigger close to schedule reconnect, then call syncAccessToken while reconnectTimer is active (line 117)
        ws.onclose?.();
        client.syncAccessToken('tok-c');
        await vi.advanceTimersByTimeAsync(0);
        expect(FakeSocket.instances).toHaveLength(2);

        // Remove visitor token while still connecting
        client.setVisitorToken(null);
        await vi.advanceTimersByTimeAsync(0);

        unsub();
    });

    test('covers unrefTimer non-object fallback and singleton realtimeWs accessors', async () => {
        const origSetTimeout = globalThis.setTimeout;
        const origSetInterval = globalThis.setInterval;
        vi.stubGlobal('setTimeout', ((fn: () => void, ms?: number) => {
            origSetTimeout(fn, ms);
            return 123 as unknown as ReturnType<typeof setTimeout>;
        }) as typeof setTimeout);
        vi.stubGlobal('setInterval', ((fn: () => void, ms?: number) => {
            origSetInterval(fn, ms);
            return 456 as unknown as ReturnType<typeof setInterval>;
        }) as typeof setInterval);

        const client = createRealtimeWsClient({
            getBaseUrl: () => 'https://api.example.com',
            getAccessTokenSync: () => 'tok-num',
            getWebSocket: () => FakeSocket,
            heartbeatMs: 5000,
            backoffBaseMs: 5000,
        });
        const unsub = client.subscribe(() => {});
        await Promise.resolve();
        await Promise.resolve();
        FakeSocket.instances[0]?.open();
        unsub();

        // Singleton realtimeWs sessionStore read branch (line 347)
        const spy = vi.spyOn(sessionStore, 'read').mockReturnValue({accessToken: 'singleton-tok'} as never);
        realtimeWs.syncAccessToken(undefined);
        spy.mockReturnValue(null);
        realtimeWs.syncAccessToken(undefined);
        realtimeWs.disconnect();
    });
});
