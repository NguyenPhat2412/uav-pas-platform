import {createRequire} from 'node:module';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {act, cleanupHooks, renderHook} from './_helpers/renderHook';

const nodeRequire = createRequire(import.meta.url);
const NodeModule = nodeRequire('node:module') as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
};
const origLoad = NodeModule._load;

const state = vi.hoisted(() => ({
    platformOS: 'android' as 'ios' | 'android' | 'web',
    sessionId: '!!!' as string | undefined,
    deviceName: '' as string | undefined,
    projectId: 'eas-proj-1' as string | undefined,
    pushTokenManagerPresent: true,
    permissionsMod: null as null | {
        getPermissionsAsync?: () => Promise<Record<string, unknown> | null>;
        requestPermissionsAsync?: () => Promise<Record<string, unknown> | null>;
    },
    getExpoPushTokenAsync: vi.fn(async (..._args: unknown[]) => ({data: '  ExponentPushToken[real-native-token]  '})),
    setNotificationHandler: vi.fn(),
    throwOnRequireNotifications: false,
}));

vi.mock('react-native', () => ({
    Platform: {
        get OS() {
            return state.platformOS;
        },
    },
}));

vi.mock('expo-constants', () => ({
    default: {
        get sessionId() {
            return state.sessionId;
        },
        get deviceName() {
            return state.deviceName;
        },
        get expoConfig() {
            return {version: '2.0.0', extra: state.projectId ? {eas: {projectId: state.projectId}} : {}};
        },
    },
}));

vi.mock('expo-modules-core', () => ({
    requireOptionalNativeModule: vi.fn((name: string) => {
        if (name === 'ExpoPushTokenManager') return state.pushTokenManagerPresent ? {} : null;
        if (name === 'ExpoNotificationPermissionsModule') return state.permissionsMod;
        return null;
    }),
}));

vi.mock('expo-notifications', () => ({
    setNotificationHandler: (...args: unknown[]) => {
        if (state.throwOnRequireNotifications) throw new Error('native load fail');
        return state.setNotificationHandler(...args);
    },
    getExpoPushTokenAsync: (...args: unknown[]) => state.getExpoPushTokenAsync(...args),
}));

vi.mock('@/api/notifications.api', () => ({
    notificationsService: {
        recent: vi.fn(async () => ({content: []})),
        unreadCount: vi.fn(async () => ({unreadCount: 4})),
        markRead: vi.fn(async () => ({})),
        markAllRead: vi.fn(async () => ({})),
        registerPushEndpoint: vi.fn(async (p: unknown) => p),
        unregisterPushEndpoint: vi.fn(async () => undefined),
        listPreferences: vi.fn(async () => []),
        updatePreference: vi.fn(async () => ({})),
    },
}));

vi.mock('@/lib/storage/preferences', () => ({
    readSavedPushEndpoint: vi.fn(async () => null),
    savePushEndpoint: vi.fn(async () => undefined),
}));

vi.mock('@/lib/api/session', () => ({
    sessionStore: {read: vi.fn(() => null)},
}));

vi.mock('@/lib/realtime/realtime-ws', () => ({
    realtimeWs: {
        syncAccessToken: vi.fn(),
        subscribe: vi.fn(() => () => undefined),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(() => ({user: {id: 12}})),
}));

describe('useNotifications branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.platformOS = 'android';
        state.sessionId = '!!!';
        state.deviceName = '';
        state.projectId = 'eas-proj-1';
        state.pushTokenManagerPresent = true;
        state.permissionsMod = null;
        state.throwOnRequireNotifications = false;
        state.getExpoPushTokenAsync.mockResolvedValue({data: '  ExponentPushToken[real-native-token]  '});
        NodeModule._load = (request: string, parent: unknown, isMain: boolean) => {
            if (request === 'expo-notifications') {
                if (state.throwOnRequireNotifications) throw new Error('native load fail');
                return {
                    setNotificationHandler: (...args: unknown[]) => state.setNotificationHandler(...args),
                    getExpoPushTokenAsync: (...args: unknown[]) => state.getExpoPushTokenAsync(...args),
                };
            }
            return origLoad(request, parent, isMain);
        };
    });

    afterEach(async () => {
        NodeModule._load = origLoad;
        await cleanupHooks();
    });

    test('covers native expo-notifications handler, getExpoPushTokenAsync success & failure, android default name, and unregister when null', async () => {
        const mod = await import('@/hooks/useNotifications');
        const {notificationsService} = await import('@/api/notifications.api');
        const {readSavedPushEndpoint} = await import('@/lib/storage/preferences');
        const {useAuth} = await import('@/providers/AuthContext');

        const hook = await renderHook(() => mod.useNotifications());
        // Native foreground handler configured on mount (lines 43-54)
        expect(state.setNotificationHandler).toHaveBeenCalled();
        const handlerCfg = state.setNotificationHandler.mock.calls[0][0] as {
            handleNotification: () => Promise<Record<string, boolean>>;
        };
        const decision = await handlerCfg.handleNotification();
        expect(decision.shouldShowAlert).toBe(true);

        // 1) Permissions module without getPermissionsAsync + ios status=2 -> granted, then getExpoPushTokenAsync succeeds
        state.permissionsMod = {
            requestPermissionsAsync: vi.fn(async () => ({ios: {status: 2}})),
        };
        await act(async () => {
            await hook.result.current.registerPushDevice.mutateAsync();
        });
        expect(notificationsService.registerPushEndpoint).toHaveBeenLastCalledWith(
            expect.objectContaining({
                token: 'ExponentPushToken[real-native-token]',
                platform: 'ANDROID',
                deviceName: 'Android Field Device',
            }),
        );

        // 2) Permissions already granted via status:'granted', getExpoPushTokenAsync throws -> fallback defaultDevicePushEndpoint with 'device'
        state.permissionsMod = {
            getPermissionsAsync: vi.fn(async () => ({status: 'granted'})),
            requestPermissionsAsync: vi.fn(async () => ({granted: false})),
        };
        state.getExpoPushTokenAsync.mockRejectedValueOnce(new Error('no aps'));
        await act(async () => {
            await hook.result.current.registerPushDevice.mutateAsync();
        });
        expect(notificationsService.registerPushEndpoint).toHaveBeenLastCalledWith(
            expect.objectContaining({
                token: 'ExponentPushToken[uav-android-12-device]',
            }),
        );

        // 3) getExpoPushTokenAsync returns empty string, ios fallback device name, explicit endpoint bypasses resolve
        state.platformOS = 'ios';
        state.sessionId = undefined;
        state.getExpoPushTokenAsync.mockResolvedValueOnce({data: '   '});
        await act(async () => {
            await hook.result.current.registerPushDevice.mutateAsync();
        });
        expect(notificationsService.registerPushEndpoint).toHaveBeenLastCalledWith(
            expect.objectContaining({
                platform: 'IOS',
                deviceName: 'iPhone Field Device',
            }),
        );

        // 4) Permission denied throws PUSH_PERMISSION_DENIED (lines 81-83)
        state.permissionsMod = {
            getPermissionsAsync: vi.fn(async () => null),
            requestPermissionsAsync: vi.fn(async () => ({granted: false, ios: {status: 1}})),
        };
        await expect(hook.result.current.registerPushDevice.mutateAsync()).rejects.toThrow('PUSH_PERMISSION_DENIED');

        // 5) unregisterPushDevice when no saved endpoint does nothing (line 202 false)
        vi.mocked(readSavedPushEndpoint).mockResolvedValueOnce(null);
        await act(async () => {
            await hook.result.current.unregisterPushDevice.mutateAsync();
        });
        expect(notificationsService.unregisterPushEndpoint).not.toHaveBeenCalled();

        // 6) Signed-out user: useRealtimeMobileNotifications early return + unreadCount=0 (lines 114, 215)
        vi.mocked(useAuth).mockReturnValue({user: null} as never);
        const signedOutHook = await renderHook(() => mod.useNotifications());
        expect(signedOutHook.result.current.unreadCount).toBe(0);
    });

    test('covers non-NOTIFICATION_CREATED frame, missing onIncoming, and loadNotifications catch', async () => {
        vi.resetModules();
        state.throwOnRequireNotifications = true;
        const {realtimeWs} = await import('@/lib/realtime/realtime-ws');
        let listener: ((frame: unknown) => void) | null = null;
        vi.mocked(realtimeWs.subscribe).mockImplementation(cb => {
            listener = cb as (frame: unknown) => void;
            return () => undefined;
        });
        const mod = await import('@/hooks/useNotifications');
        await renderHook(() => mod.useRealtimeMobileNotifications());
        await act(async () => {
            listener?.({type: 'PONG', timestamp: '2026-12-06T10:00:00Z'});
            listener?.({
                type: 'NOTIFICATION_CREATED',
                timestamp: '2026-12-06T10:00:01Z',
                unreadCount: 7,
                notification: {id: 1, title: 'T', message: 'M'},
            });
        });
    });
});
