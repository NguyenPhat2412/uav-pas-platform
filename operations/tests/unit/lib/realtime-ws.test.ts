// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {buildOperationsRealtimeWsUrl, operationsRealtimeClient, type OperationsRealtimeFrame} from '@/lib/realtime-ws';

class FakeWebSocket {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSING = 2;
    static readonly CLOSED = 3;
    static instances: FakeWebSocket[] = [];

    readonly url: string;
    readyState = FakeWebSocket.CONNECTING;
    sent: string[] = [];
    closed = false;
    onopen: (() => void) | null = null;
    onmessage: ((ev: {data: unknown}) => void) | null = null;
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
        this.onclose?.();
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

describe('buildOperationsRealtimeWsUrl', () => {
    it('normalizes http, https, ws, wss, /api/v1 suffixes, relative paths, and empty fallback', () => {
        expect(buildOperationsRealtimeWsUrl('http://api.local:8080/api/v1/')).toBe('ws://api.local:8080/api/v1/ws/realtime');
        expect(buildOperationsRealtimeWsUrl('https://ops.example.com/api/v1/ws/realtime')).toBe('wss://ops.example.com/api/v1/ws/realtime');
        expect(buildOperationsRealtimeWsUrl('wss://ws.example.com/')).toBe('wss://ws.example.com/api/v1/ws/realtime');
        expect(buildOperationsRealtimeWsUrl('/api/v1')).toMatch(/^wss?:\/\/.*\/api\/v1\/ws\/realtime$/);
        expect(buildOperationsRealtimeWsUrl('')).toBe('ws://localhost:8080/api/v1/ws/realtime');
    });
});

describe('operationsRealtimeClient', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        FakeWebSocket.instances = [];
        vi.stubGlobal('WebSocket', FakeWebSocket);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('connects on subscribe, dispatches valid JSON frames, ignores malformed payloads, sends PING heartbeat, and tears down when idle', () => {
        const frames: OperationsRealtimeFrame[] = [];
        const statuses: boolean[] = [];

        const unsubFrame = operationsRealtimeClient.subscribeFrames(f => frames.push(f));
        const unsubStatus = operationsRealtimeClient.subscribeStatus(s => statuses.push(s));

        expect(FakeWebSocket.instances).toHaveLength(1);
        const ws = FakeWebSocket.instances[0];
        expect(operationsRealtimeClient.isConnected()).toBe(false);
        expect(operationsRealtimeClient.send({type: 'PING'})).toBe(false);

        ws.triggerOpen();
        expect(operationsRealtimeClient.isConnected()).toBe(true);
        expect(statuses).toEqual([false, true]);
        expect(operationsRealtimeClient.send({type: 'PING'})).toBe(true);
        expect(ws.sent).toEqual(['{"type":"PING"}']);

        ws.triggerMessage(JSON.stringify({type: 'PONG', timestamp: '2026-01-01T00:00:00Z'}));
        ws.triggerMessage('{not-json');
        ws.triggerMessage(JSON.stringify({noType: true}));
        ws.triggerMessage(new ArrayBuffer(4));
        expect(frames).toEqual([{type: 'PONG', timestamp: '2026-01-01T00:00:00Z'}]);

        // Heartbeat fires every 25s
        vi.advanceTimersByTime(25_000);
        expect(ws.sent).toHaveLength(2);

        unsubFrame();
        unsubStatus();
        expect(ws.closed).toBe(true);
        expect(operationsRealtimeClient.isConnected()).toBe(false);
    });

    it('reconnects with backoff on close, and reconnects immediately on uav:session and browser online events', () => {
        const unsub = operationsRealtimeClient.subscribeFrames(() => {});
        try {
            const ws1 = FakeWebSocket.instances[0];
            ws1.triggerOpen();
            ws1.triggerClose();

            // First retry delay is 1000ms
            vi.advanceTimersByTime(999);
            expect(FakeWebSocket.instances).toHaveLength(1);
            vi.advanceTimersByTime(1);
            expect(FakeWebSocket.instances).toHaveLength(2);

            const ws2 = FakeWebSocket.instances[1];
            ws2.triggerOpen();

            // Session change forces fresh WebSocket immediately
            window.dispatchEvent(new CustomEvent('uav:session'));
            expect(FakeWebSocket.instances).toHaveLength(3);

            // Close and fire browser 'online' -> reconnects immediately without waiting timer
            const ws3 = FakeWebSocket.instances[2];
            ws3.triggerClose();
            window.dispatchEvent(new Event('online'));
            expect(FakeWebSocket.instances).toHaveLength(4);
        } finally {
            unsub();
        }
    });

    it('keeps WebSocket alive on same-user token refresh and reconnects when user switches or logs out', () => {
        window.localStorage.setItem('uav_session', '7:1700000000');
        const unsub = operationsRealtimeClient.subscribeFrames(() => {});
        try {
            const ws1 = FakeWebSocket.instances[0];
            ws1.triggerOpen();

            window.dispatchEvent(new CustomEvent('uav:session', {detail: {accessToken: 'new-tok', user: {id: 7}}}));
            expect(ws1.closed).toBe(false);
            expect(FakeWebSocket.instances).toHaveLength(1);

            window.dispatchEvent(new CustomEvent('uav:session', {detail: {accessToken: 'other-tok', user: {id: 8}}}));
            expect(ws1.closed).toBe(true);
            expect(FakeWebSocket.instances).toHaveLength(2);
        } finally {
            unsub();
            window.localStorage.removeItem('uav_session');
        }
    });
});
