import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {requireOptionalNativeModule} from 'expo-modules-core';
import {notificationsService} from '@/api/notifications.api';
import {
    useNotifications,
    useRealtimeMobileNotifications,
    useUserNotificationPreferenceActions,
    useUserNotificationPreferences,
} from '@/hooks/useNotifications';
import {sessionStore} from '@/lib/api/session';
import {realtimeWs, type RealtimeServerFrame} from '@/lib/realtime/realtime-ws';
import {readSavedPushEndpoint, savePushEndpoint} from '@/lib/storage/preferences';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('react-native', () => ({
    Platform: {OS: 'ios'},
}));

vi.mock('expo-constants', () => ({
    default: {
        sessionId: 'sess-1234',
        deviceName: 'iPhone 16 Pro',
        expoConfig: {version: '1.2.3', extra: {eas: {projectId: 'proj-eas-1'}}},
    },
}));

vi.mock('expo-modules-core', () => ({
    requireOptionalNativeModule: vi.fn(() => null),
}));

vi.mock('@/api/notifications.api', () => ({
    notificationsService: {
        recent: vi.fn(),
        unreadCount: vi.fn(),
        markRead: vi.fn(),
        markAllRead: vi.fn(),
        registerPushEndpoint: vi.fn(),
        unregisterPushEndpoint: vi.fn(),
        listPreferences: vi.fn(),
        updatePreference: vi.fn(),
    },
}));

vi.mock('@/lib/storage/preferences', () => ({
    readSavedPushEndpoint: vi.fn(),
    savePushEndpoint: vi.fn(),
}));

vi.mock('@/lib/api/session', () => ({
    sessionStore: {
        read: vi.fn(),
    },
}));

vi.mock('@/lib/realtime/realtime-ws', () => ({
    realtimeWs: {
        syncAccessToken: vi.fn(),
        subscribe: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useNotifications hooks', () => {
    let frameListeners: ((frame: RealtimeServerFrame) => void)[] = [];

    beforeEach(() => {
        vi.clearAllMocks();
        frameListeners = [];
        vi.mocked(requireOptionalNativeModule).mockReturnValue(null);
        vi.mocked(sessionStore.read).mockReturnValue({accessToken: 'jwt-notif'} as never);
        vi.mocked(realtimeWs.subscribe).mockImplementation(cb => {
            frameListeners.push(cb);
            return () => {
                frameListeners = frameListeners.filter(fn => fn !== cb);
            };
        });
        vi.mocked(useAuth).mockReturnValue({user: {id: 31}} as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useRealtimeMobileNotifications updates unread count, invalidates module-scoped queries, handles unread sync, and fires onIncoming', async () => {
        const onIncoming = vi.fn();
        const {queryClient} = await renderHook(() => useRealtimeMobileNotifications(onIncoming));
        queryClient.setQueryData(['session', 31, 'customer', 'missions'], []);
        queryClient.setQueryData(['marketplace', 'public-listings'], []);
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            frameListeners.forEach(fn =>
                fn({
                    type: 'NOTIFICATION_CREATED',
                    unreadCount: 5,
                    screenPopup: true,
                    notification: {
                        id: 901,
                        title: 'Mission Assigned',
                        message: 'UAV ready',
                        moduleCode: 'MISSION',
                        referenceType: 'MISSION',
                        referenceId: 55,
                    },
                } as unknown as RealtimeServerFrame),
            );
        });

        expect(queryClient.getQueryData([...queryKeys.feature(31, 'notifications'), 'unread'])).toEqual({unreadCount: 5});
        expect(onIncoming).toHaveBeenCalledWith({
            notification: {
                id: 901,
                title: 'Mission Assigned',
                message: 'UAV ready',
                moduleCode: 'MISSION',
                referenceType: 'MISSION',
                referenceId: 55,
            },
            screenPopup: true,
        });
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: [...queryKeys.feature(31, 'notifications'), 'recent']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(31, 'customer')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(31, 'operations')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['marketplace']});

        await act(async () => {
            frameListeners.forEach(fn =>
                fn({
                    type: 'NOTIFICATION_UNREAD_SYNC',
                    timestamp: '2026-12-08T00:00:00Z',
                    unreadCount: 2,
                }),
            );
        });
        expect(queryClient.getQueryData([...queryKeys.feature(31, 'notifications'), 'unread'])).toEqual({unreadCount: 2});
    });

    test('useNotifications loads list/unread/pushEndpoint, marks read, registers & unregisters push endpoints', async () => {
        vi.mocked(notificationsService.recent).mockResolvedValue({content: [{id: 1, read: false}]} as never);
        vi.mocked(notificationsService.unreadCount).mockResolvedValue({unreadCount: 3});
        vi.mocked(readSavedPushEndpoint).mockResolvedValue('ExponentPushToken[saved]');
        vi.mocked(savePushEndpoint).mockResolvedValue(undefined);
        vi.mocked(notificationsService.markRead).mockResolvedValue(undefined as never);
        vi.mocked(notificationsService.markAllRead).mockResolvedValue(undefined as never);
        vi.mocked(notificationsService.registerPushEndpoint).mockResolvedValue({id: 1} as never);
        vi.mocked(notificationsService.unregisterPushEndpoint).mockResolvedValue(undefined as never);

        const {result} = await renderHook(() => useNotifications());
        await waitFor(() => {
            expect(result.current.list.data).toEqual([{id: 1, read: false}]);
            expect(result.current.unreadCount).toBe(3);
            expect(result.current.savedPushEndpoint).toBe('ExponentPushToken[saved]');
        });

        await act(async () => {
            await result.current.markOne.mutateAsync(1);
            await result.current.markAll.mutateAsync();
        });
        expect(notificationsService.markRead).toHaveBeenCalledWith(1);
        expect(notificationsService.markAllRead).toHaveBeenCalledTimes(1);

        // Register with fallback generated device token
        await act(async () => {
            await result.current.registerPushDevice.mutateAsync(undefined);
        });
        expect(notificationsService.registerPushEndpoint).toHaveBeenCalledWith({
            token: 'ExponentPushToken[uav-ios-31-sess-1234]',
            platform: 'IOS',
            deviceName: 'iPhone 16 Pro',
            appVersion: '1.2.3',
        });
        expect(savePushEndpoint).toHaveBeenCalledWith('ExponentPushToken[uav-ios-31-sess-1234]');

        // Register with denied native permission throws PUSH_PERMISSION_DENIED
        vi.mocked(requireOptionalNativeModule).mockReturnValueOnce({
            getPermissionsAsync: vi.fn(async () => ({granted: false, status: 'undetermined'})),
            requestPermissionsAsync: vi.fn(async () => ({granted: false, status: 'denied'})),
        });
        await act(async () => {
            await expect(result.current.registerPushDevice.mutateAsync(undefined)).rejects.toMatchObject({
                code: 'PUSH_PERMISSION_DENIED',
            });
        });

        // Unregister removes saved endpoint even if backend call succeeds
        await act(async () => {
            await result.current.unregisterPushDevice.mutateAsync();
        });
        expect(notificationsService.unregisterPushEndpoint).toHaveBeenCalledWith('ExponentPushToken[saved]');
        expect(savePushEndpoint).toHaveBeenCalledWith(null);
    });

    test('useUserNotificationPreferences and useUserNotificationPreferenceActions fetch and update preferences', async () => {
        vi.mocked(notificationsService.listPreferences).mockResolvedValue([{moduleCode: 'MISSIONS', pushEnabled: true}] as never);
        vi.mocked(notificationsService.updatePreference).mockResolvedValue({moduleCode: 'MISSIONS', pushEnabled: false} as never);

        const prefs = await renderHook(() => useUserNotificationPreferences());
        await waitFor(() => expect(prefs.result.current.isSuccess).toBe(true));

        const actions = await renderHook(() => useUserNotificationPreferenceActions(), {
            queryClient: prefs.queryClient,
        });
        const invalidateSpy = vi.spyOn(prefs.queryClient, 'invalidateQueries');
        await act(async () => {
            await actions.result.current.updatePreference.mutateAsync({
                moduleCode: 'MISSIONS' as never,
                payload: {pushEnabled: false} as never,
            });
        });

        expect(notificationsService.updatePreference).toHaveBeenCalledWith('MISSIONS', {pushEnabled: false});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.of(31, 'notifications', 'preferences')});
    });
});
