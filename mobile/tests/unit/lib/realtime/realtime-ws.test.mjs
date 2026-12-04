import assert from 'node:assert/strict';
import {test, vi} from 'vitest';
import {
    HEARTBEAT_INTERVAL_MS,
    buildRealtimeWsUrl,
    createRealtimeWsClient,
} from '@/lib/realtime/realtime-ws';

vi.mock('expo-secure-store', () => {
    const mem = new Map();
    return {
        WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
        getItemAsync: async k => mem.get(k) ?? null,
        setItemAsync: async (k, v) => {
            mem.set(k, v);
        },
        deleteItemAsync: async k => {
            mem.delete(k);
        },
    };
});

class MockSocket {
    static instances = [];
    readyState = 0;
    onopen = null;
    onmessage = null;
    onerror = null;
    onclose = null;
    sent = [];

    constructor(url) {
        this.url = url;
        MockSocket.instances.push(this);
    }

    open() {
        this.readyState = 1;
        this.onopen?.();
    }

    serverSend(payload) {
        this.onmessage?.({data: typeof payload === 'string' ? payload : JSON.stringify(payload)});
    }

    send(data) {
        this.sent.push(JSON.parse(data));
    }

    close() {
        this.readyState = 3;
        this.onclose?.();
    }
}

const flushAsync = () => new Promise(resolve => setTimeout(resolve, 15));

test('realtime-ws: buildRealtimeWsUrl maps http/https to ws/wss with encoded handshake tokens', () => {
    assert.equal(HEARTBEAT_INTERVAL_MS, 25_000);
    assert.equal(
        buildRealtimeWsUrl('http://192.168.1.20:8080/'),
        'ws://192.168.1.20:8080/api/v1/ws/realtime',
    );
    assert.equal(
        buildRealtimeWsUrl('https://api.uav.all1.vn/api/v1', {
            accessToken: 'jwt+tok/1=2',
            visitorToken: 'vis tok',
        }),
        'wss://api.uav.all1.vn/api/v1/ws/realtime?accessToken=jwt%2Btok%2F1%3D2&visitorToken=vis%20tok',
    );
    assert.equal(
        buildRealtimeWsUrl('http://localhost:8080', {visitorToken: 'vis-only'}),
        'ws://localhost:8080/api/v1/ws/realtime?visitorToken=vis-only',
    );
});

test('realtime-ws: safe when WebSocket constructor is absent in Node environment', async () => {
    const client = createRealtimeWsClient({
        getBaseUrl: () => 'http://localhost:8080',
        getWebSocket: () => undefined,
    });

    const statuses = [];
    const unsubStatus = client.subscribeStatus(s => statuses.push(s));
    const unsubFrames = client.subscribe(() => undefined);
    await flushAsync();

    assert.equal(client.isConnected(), false);
    assert.deepEqual(statuses, [false]);
    assert.equal(client.sendVisitorTyping('tok-1', true), false);
    assert.equal(client.sendAdminTyping(12, true), false);

    unsubFrames();
    unsubStatus();
});

test('realtime-ws: handshake, PING heartbeat, dynamic visitor subscription, typing frames and auto-reconnect', async () => {
    MockSocket.instances = [];
    let currentJwt = 'jwt-initial';

    const client = createRealtimeWsClient({
        getBaseUrl: () => 'http://10.0.0.8:8080',
        getAccessTokenSync: () => currentJwt,
        getVisitorTokenAsync: async () => 'vis-boot',
        getWebSocket: () => MockSocket,
        heartbeatMs: 30,
        backoffBaseMs: 25,
        backoffMaxMs: 100,
    });

    const received = [];
    const statuses = [];
    const unsubStatus = client.subscribeStatus(state => statuses.push(state));
    const unsubFrames = client.subscribe(frame => received.push(frame));

    await flushAsync();
    assert.equal(MockSocket.instances.length, 1);
    const ws1 = MockSocket.instances[0];
    assert.equal(
        ws1.url,
        'ws://10.0.0.8:8080/api/v1/ws/realtime?accessToken=jwt-initial&visitorToken=vis-boot',
    );

    ws1.open();
    assert.equal(client.isConnected(), true);

    ws1.serverSend({type: 'CONNECTED', timestamp: '2026-11-12T17:00:00Z', authenticated: true, adminSupport: false});
    ws1.serverSend({
        type: 'INVOICE_UPDATED',
        timestamp: '2026-11-12T17:00:01Z',
        invoiceId: 501,
        invoiceCode: 'INV-501',
        status: 'PAID',
    });

    assert.equal(received.length, 2);
    assert.equal(received[1].type, 'INVOICE_UPDATED');
    assert.equal(received[1].invoiceId, 501);
    assert.equal(received[1].status, 'PAID');

    // Wait for at least one 30ms heartbeat PING frame
    await new Promise(resolve => setTimeout(resolve, 45));
    assert.ok(ws1.sent.some(frame => frame.type === 'PING'), 'should emit heartbeat PING');

    // Dynamic visitor subscription and typing frames over open socket
    client.setVisitorToken('vis-live-2');
    assert.ok(
        ws1.sent.some(frame => frame.type === 'SUBSCRIBE_VISITOR' && frame.visitorToken === 'vis-live-2'),
    );
    assert.equal(client.sendVisitorTyping('vis-live-2', true), true);
    assert.ok(
        ws1.sent.some(
            frame => frame.type === 'VISITOR_TYPING' && frame.visitorToken === 'vis-live-2' && frame.typing === true,
        ),
    );
    assert.equal(client.sendAdminTyping(123, true), true);
    assert.ok(
        ws1.sent.some(frame => frame.type === 'ADMIN_TYPING' && frame.threadId === 123 && frame.typing === true),
    );

    // Unexpected server close triggers auto-reconnect with latest visitor token
    ws1.close();
    assert.equal(client.isConnected(), false);
    await new Promise(resolve => setTimeout(resolve, 45));
    assert.equal(MockSocket.instances.length, 2);
    const ws2 = MockSocket.instances[1];
    assert.equal(
        ws2.url,
        'ws://10.0.0.8:8080/api/v1/ws/realtime?accessToken=jwt-initial&visitorToken=vis-live-2',
    );
    ws2.open();
    assert.equal(client.isConnected(), true);

    // Token rotation reconnects immediately with updated JWT
    currentJwt = 'jwt-refreshed';
    client.syncAccessToken(currentJwt);
    await flushAsync();
    assert.equal(MockSocket.instances.length, 3);
    assert.match(MockSocket.instances[2].url, /accessToken=jwt-refreshed/);

    unsubFrames();
    unsubStatus();
    assert.equal(client.isConnected(), false);
    assert.ok(statuses.includes(true) && statuses.at(-1) === false);
});

test('realtime-ws: guards unauthenticated empty sockets and connects immediately on setVisitorToken or re-login', async () => {
    MockSocket.instances = [];
    let currentJwt = null;

    const client = createRealtimeWsClient({
        getBaseUrl: () => 'http://localhost:8080',
        getAccessTokenSync: () => currentJwt,
        getVisitorTokenAsync: async () => null,
        getWebSocket: () => MockSocket,
        heartbeatMs: 50,
        backoffBaseMs: 500,
        backoffMaxMs: 1000,
    });

    const unsub = client.subscribe(() => undefined);
    await flushAsync();
    assert.equal(MockSocket.instances.length, 0, 'must not open doomed 401 socket with empty credentials');

    client.setVisitorToken('vis-fresh');
    await flushAsync();
    assert.equal(MockSocket.instances.length, 1, 'must connect immediately once visitorToken arrives');
    assert.equal(MockSocket.instances[0].url, 'ws://localhost:8080/api/v1/ws/realtime?visitorToken=vis-fresh');
    MockSocket.instances[0].open();

    // Clear visitor token and simulate logout -> re-login without poison pill
    client.setVisitorToken(null);
    client.syncAccessToken(null);
    await flushAsync();
    assert.equal(client.isConnected(), false);

    currentJwt = 'jwt-after-relogin';
    client.syncAccessToken(currentJwt);
    await flushAsync();
    assert.equal(MockSocket.instances.length, 2);
    assert.equal(MockSocket.instances[1].url, 'ws://localhost:8080/api/v1/ws/realtime?accessToken=jwt-after-relogin');

    unsub();
});

test('realtime-ws: handles subscribeVisitor, malformed frames, throwing constructor reconnect, and disconnect()', async () => {
    MockSocket.instances = [];
    let throwFirst = true;
    class FlakySocket extends MockSocket {
        constructor(url) {
            if (throwFirst) {
                throwFirst = false;
                throw new Error('socket init failed');
            }
            super(url);
        }
    }

    const client = createRealtimeWsClient({
        getBaseUrl: () => 'https://api.example.test',
        getAccessTokenAsync: async () => 'async-jwt',
        getWebSocket: () => FlakySocket,
        backoffBaseMs: 15,
        backoffMaxMs: 50,
    });

    const frames = [];
    const unsub = client.subscribe(f => frames.push(f));
    await new Promise(resolve => setTimeout(resolve, 45));
    assert.equal(MockSocket.instances.length, 1);

    const ws = MockSocket.instances[0];
    ws.open();
    // Invalid / non-JSON / non-string payloads are safely ignored
    ws.onmessage?.({data: 123});
    ws.onmessage?.({data: '{bad-json'});
    ws.onmessage?.({data: JSON.stringify({noType: true})});
    assert.equal(frames.length, 0);

    // subscribeVisitor validates non-empty tokens and sends frame over open socket
    assert.equal(client.subscribeVisitor('   '), false);
    assert.equal(client.subscribeVisitor('vis-sub-1'), true);
    assert.ok(ws.sent.some(f => f.type === 'SUBSCRIBE_VISITOR' && f.visitorToken === 'vis-sub-1'));
    ws.serverSend({type: 'SUBSCRIBED_VISITOR', visitorToken: 'vis-sub-1', timestamp: '2026-11-12T17:05:00Z'});
    assert.equal(frames.length, 1);

    // Invalid typing arguments are rejected
    assert.equal(client.sendVisitorTyping('   ', true), false);
    assert.equal(client.sendAdminTyping(0, true), false);
    assert.equal(client.sendAdminTyping(-5, true), false);

    client.disconnect();
    assert.equal(client.isConnected(), false);
    unsub();
});
