import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {adminRealtimeClient, buildRealtimeWsUrl, type AdminRealtimeFrame} from '@/lib/realtime-ws';

class FakeWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    static instances: FakeWebSocket[] = [];

    readyState = FakeWebSocket.CONNECTING;
    url: string;
    sent: string[] = [];
    closed = false;
    onopen: (() => void) | null = null;
    onmessage: ((event: {data: unknown}) => void) | null = null;
    onerror: (() => void) | null = null;
    onclose: (() => void) | null = null;

    constructor(url: string) {
        this.url = url;
        FakeWebSocket.instances.push(this);
    }

    send(payload: string) {
        this.sent.push(payload);
    }

    close() {
        this.closed = true;
        this.readyState = FakeWebSocket.CLOSED;
    }

    triggerOpen() {
        this.readyState = FakeWebSocket.OPEN;
        this.onopen?.();
    }

    triggerMessage(data: unknown) {
        this.onmessage?.({data});
    }

    triggerClose() {
        this.readyState = FakeWebSocket.CLOSED;
        this.onclose?.();
    }
}

describe('lib/realtime-ws', () => {
    beforeEach(() => {
        FakeWebSocket.instances = [];
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('buildRealtimeWsUrl normalizes http/https/ws/wss, relative paths, and default fallback', () => {
        expect(buildRealtimeWsUrl('http://api.local:8080/')).toBe('ws://api.local:8080/api/v1/ws/realtime');
        expect(buildRealtimeWsUrl('https://api.uav.vn/api/v1')).toBe('wss://api.uav.vn/api/v1/ws/realtime');
        expect(buildRealtimeWsUrl('https://api.uav.vn/api/v1/ws/realtime')).toBe('wss://api.uav.vn/api/v1/ws/realtime');
        expect(buildRealtimeWsUrl('wss://ws.uav.vn/')).toBe('wss://ws.uav.vn/api/v1/ws/realtime');
        expect(buildRealtimeWsUrl('')).toBe('ws://localhost:8080/api/v1/ws/realtime');

        vi.stubGlobal('window', {location: {protocol: 'https:', host: 'admin.uav.vn'}});
        expect(buildRealtimeWsUrl('/api')).toBe('wss://admin.uav.vn/api/v1/ws/realtime');

        vi.stubGlobal('window', {location: {protocol: 'http:', host: 'localhost:3300'}});
        expect(buildRealtimeWsUrl('/api')).toBe('ws://localhost:3300/api/v1/ws/realtime');
    });

    it('connects on first subscriber, delivers valid JSON frames, sends heartbeat, reconnects with backoff, and tears down when idle', () => {
        const fakeWindow = new EventTarget();
        vi.stubGlobal('window', fakeWindow);
        vi.stubGlobal('WebSocket', FakeWebSocket);

        const statuses: boolean[] = [];
        const frames: AdminRealtimeFrame[] = [];

        const unsubStatus = adminRealtimeClient.subscribeStatus(s => statuses.push(s));
        const unsubFrames = adminRealtimeClient.subscribeFrames(f => frames.push(f));

        expect(statuses).toEqual([false]);
        expect(FakeWebSocket.instances).toHaveLength(1);
        expect(adminRealtimeClient.send({type: 'PING'})).toBe(false);

        const ws1 = FakeWebSocket.instances[0];
        ws1.triggerOpen();
        expect(adminRealtimeClient.isConnected()).toBe(true);
        expect(statuses).toEqual([false, true]);
        expect(adminRealtimeClient.send({type: 'SUBSCRIBE', topic: 'support'})).toBe(true);
        expect(ws1.sent).toEqual([JSON.stringify({type: 'SUBSCRIBE', topic: 'support'})]);

        // Valid JSON frame delivered; invalid JSON & binary frames ignored safely
        ws1.triggerMessage(JSON.stringify({type: 'PONG', timestamp: '2026-12-05T00:00:00Z'}));
        ws1.triggerMessage('not-json');
        ws1.triggerMessage(new Uint8Array([1, 2, 3]));
        expect(frames).toEqual([{type: 'PONG', timestamp: '2026-12-05T00:00:00Z'}]);

        // Heartbeat fires after 25s
        vi.advanceTimersByTime(25_000);
        expect(ws1.sent.at(-1)).toBe(JSON.stringify({type: 'PING'}));

        // Unexpected close triggers reconnect backoff: 1s then 2s
        ws1.onerror?.();
        ws1.triggerClose();
        expect(adminRealtimeClient.isConnected()).toBe(false);
        expect(FakeWebSocket.instances).toHaveLength(1);

        vi.advanceTimersByTime(1000);
        expect(FakeWebSocket.instances).toHaveLength(2);
        const ws2 = FakeWebSocket.instances[1];
        ws2.triggerClose();

        vi.advanceTimersByTime(1999);
        expect(FakeWebSocket.instances).toHaveLength(2);
        vi.advanceTimersByTime(1);
        expect(FakeWebSocket.instances).toHaveLength(3);

        // Session change resets connection immediately
        const ws3 = FakeWebSocket.instances[2];
        ws3.triggerOpen();
        fakeWindow.dispatchEvent(new Event('uav:session'));
        expect(ws3.closed).toBe(true);
        expect(FakeWebSocket.instances).toHaveLength(4);

        // Browser online event reconnects when disconnected
        const ws4 = FakeWebSocket.instances[3];
        ws4.triggerClose();
        fakeWindow.dispatchEvent(new Event('online'));
        expect(FakeWebSocket.instances).toHaveLength(5);

        // Unsubscribing all listeners tears down socket and stops timers
        unsubFrames();
        unsubStatus();
        expect(FakeWebSocket.instances[4].closed).toBe(true);
        expect(adminRealtimeClient.isConnected()).toBe(false);
    });

    it('keeps active WebSocket open during same-user token refresh and only reconnects when user changes or signs out', () => {
        const fakeWindow = Object.assign(new EventTarget(), {
            localStorage: {getItem: (k: string) => (k === 'uav_session' ? '1:1700000000' : null)},
        });
        vi.stubGlobal('window', fakeWindow);
        vi.stubGlobal('WebSocket', FakeWebSocket);

        const unsub = adminRealtimeClient.subscribeFrames(() => {});
        try {
            expect(FakeWebSocket.instances).toHaveLength(1);
            const ws1 = FakeWebSocket.instances[0];
            ws1.triggerOpen();

            // Routine token refresh for the same user (id=1) must NOT disconnect WebSocket
            fakeWindow.dispatchEvent(new CustomEvent('uav:session', {detail: {accessToken: 't2', user: {id: 1}}}));
            expect(ws1.closed).toBe(false);
            expect(FakeWebSocket.instances).toHaveLength(1);

            // Switching to another user (id=2) reconnects immediately
            fakeWindow.dispatchEvent(new CustomEvent('uav:session', {detail: {accessToken: 't3', user: {id: 2}}}));
            expect(ws1.closed).toBe(true);
            expect(FakeWebSocket.instances).toHaveLength(2);

            const ws2 = FakeWebSocket.instances[1];
            ws2.triggerOpen();

            // Refreshing user 2 again keeps ws2 open
            fakeWindow.dispatchEvent(new CustomEvent('uav:session', {detail: {accessToken: 't4', user: {id: 2}}}));
            expect(ws2.closed).toBe(false);
            expect(FakeWebSocket.instances).toHaveLength(2);

            // Signing out (detail=null) closes connection without triggering an unauthenticated reconnect storm
            fakeWindow.dispatchEvent(new CustomEvent('uav:session', {detail: null}));
            expect(ws2.closed).toBe(true);
            expect(FakeWebSocket.instances).toHaveLength(2);
        } finally {
            unsub();
        }
    });
});
