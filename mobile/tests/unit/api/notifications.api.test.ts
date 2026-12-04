import {afterEach, describe, expect, test, vi} from 'vitest';
import {notificationsService} from '@/api/notifications.api';
import {ApiError} from '@/lib/api/client';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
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


const json = (body: unknown, status = 200) =>
    new Response(body === undefined ? null : JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('notificationsService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('fetches recent notifications, unread count, and marks read / all read', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({unreadCount: 3}));
        vi.stubGlobal('fetch', fetchMock);

        await notificationsService.recent(25);
        await notificationsService.recent();
        await notificationsService.unreadCount();
        await notificationsService.markRead(42);
        await notificationsService.markAllRead();

        expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/v1/notifications?size=25');
        expect(fetchMock.mock.calls[1]?.[0]).toContain('/api/v1/notifications?size=50');
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/notifications\/unread-count$/);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/notifications\/42\/read$/);
        expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe('PATCH');
        expect(fetchMock.mock.calls[4]?.[0]).toMatch(/\/api\/v1\/notifications\/read-all$/);
    });

    test('registerPushEndpoint formats deviceName + appVersion, caps at 120 chars, and omits empty deviceName', async () => {
        const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
            init?.method === 'DELETE' ? new Response(null, {status: 204}) : json({id: 1}),
        );
        vi.stubGlobal('fetch', fetchMock);

        await notificationsService.registerPushEndpoint({
            token: '  ExpoToken[123]  ',
            platform: 'IOS',
            deviceName: '  iPhone 16 Pro  ',
            appVersion: ' 1.2.0 ',
        });
        expect(JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))).toEqual({
            token: 'ExpoToken[123]',
            platform: 'IOS',
            deviceName: 'iPhone 16 Pro · v1.2.0',
        });

        await notificationsService.registerPushEndpoint({
            token: 'ExpoToken[456]',
            platform: 'ANDROID',
            deviceName: '   ',
        });
        const body2 = JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body));
        expect(body2).toEqual({token: 'ExpoToken[456]', platform: 'ANDROID'});
        expect('deviceName' in body2).toBe(false);

        await notificationsService.registerPushEndpoint({
            token: 'tok-long',
            platform: 'IOS',
            deviceName: 'X'.repeat(150),
        });
        const body3 = JSON.parse(String((fetchMock.mock.calls[2]?.[1] as RequestInit).body));
        expect(body3.deviceName.length).toBe(120);

        await notificationsService.unregisterPushEndpoint('  ExpoToken[123]  ');
        expect(fetchMock.mock.calls[3]?.[0]).toContain('/api/v1/notifications/push-tokens?token=ExpoToken%5B123%5D');
        expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe('DELETE');
    });

    test('manages notification modules and user preferences', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json([]));
        vi.stubGlobal('fetch', fetchMock);

        await notificationsService.listModules();
        await notificationsService.updateModule('BILLING' as never, {enabled: true} as never);
        await notificationsService.testModule('BILLING' as never);
        await notificationsService.listPreferences();
        await notificationsService.updatePreference('BILLING' as never, {pushEnabled: false} as never);

        const paths = fetchMock.mock.calls.map(c => new URL(String(c[0])).pathname);
        expect(paths).toEqual([
            '/api/v1/notifications/modules',
            '/api/v1/notifications/modules/BILLING',
            '/api/v1/notifications/modules/BILLING/test',
            '/api/v1/notifications/preferences',
            '/api/v1/notifications/preferences/BILLING',
        ]);
    });

    test('surfaces 403 ApiError when updating admin notification modules without permission', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Forbidden'}, 403)));
        await expect(notificationsService.updateModule('SYSTEM' as never, {} as never)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 403,
        );
    });
});
