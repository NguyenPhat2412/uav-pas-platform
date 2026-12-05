// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {OperationsRealtimeFrame} from '@/lib/realtime-ws';
import {queryKeys} from '@/lib/query';
import {
    toNotificationItem,
    useNotificationPage,
    useNotificationReadActions,
    useNotifications,
    useRealtimeNotificationFeed,
    useRecipientSearch,
    useSendNotification,
    useUserNotificationPreferenceActions,
    useUserNotificationPreferences,
} from '@/hooks/useNotifications';
import type {NotificationResponse} from '@/types/notification.types';

const wsListeners = new Set<(frame: OperationsRealtimeFrame) => void>();
const authState = {user: {id: 15} as { id: number } | null};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: authState.user}),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (key: string) => key}),
}));

vi.mock('@/lib/realtime-ws', () => ({
    operationsRealtimeClient: {
        subscribeFrames: (cb: (frame: OperationsRealtimeFrame) => void) => {
            wsListeners.add(cb);
            return () => wsListeners.delete(cb);
        },
    },
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function createWrapper(client?: QueryClient) {
    const qc = client ?? new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    function Wrapper({children}: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return {qc, Wrapper};
}

describe('hooks/useNotifications', () => {
    beforeEach(() => {
        wsListeners.clear();
        authState.user = {id: 15};
    });

    afterEach(cleanup);

    it('maps severities and types correctly in toNotificationItem', () => {
        const base = {id: 1, title: 'T', content: 'Body', isRead: false, createdAt: '2026-06-01T00:00:00Z'} as NotificationResponse;
        expect(toNotificationItem({...base, severity: 'CRITICAL', type: 'INFO'}).type).toBe('ALERT');
        expect(toNotificationItem({...base, severity: 'INFO', type: 'SAR_TARGET_FOUND'}).type).toBe('ALERT');
        expect(toNotificationItem({...base, severity: 'INFO', type: 'QUOTA_WARNING'}).type).toBe('WARNING');
        expect(toNotificationItem({...base, severity: 'INFO', type: 'MISSION_UPDATE'}).type).toBe('INFO');
    });

    it('updates unread count and fires onIncoming on NOTIFICATION_CREATED realtime frames', () => {
        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const onIncoming = vi.fn();

        renderHook(() => useRealtimeNotificationFeed(onIncoming), {wrapper: Wrapper});

        act(() => {
            for (const listener of wsListeners) {
                listener({type: 'ORDER_UPDATED', missionId: 1, status: 'READY'} as OperationsRealtimeFrame);
                listener({
                    type: 'NOTIFICATION_CREATED',
                    unreadCount: 4,
                    screenPopup: true,
                    desktopOs: false,
                    notification: {id: 9, title: 'Cảnh báo', content: 'SAR'},
                } as OperationsRealtimeFrame);
            }
        });

        const feature = queryKeys.feature(15, 'notifications');
        expect(qc.getQueryData([...feature, 'unread'])).toEqual({unreadCount: 4});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: [...feature, 'recent']});
        expect(onIncoming).toHaveBeenCalledWith({
            notification: {id: 9, title: 'Cảnh báo', content: 'SAR'},
            screenPopup: true,
            desktopOs: false,
        });
    });

    it('optimistically decrements unread count on markOneRead and rolls back on server failure', async () => {
        let rejectMarkRead = false;
        let resolveMarkRead: ((res: Response) => void) | null = null;

        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            if (init.method === 'PATCH' || init.method === 'POST' || url.includes('/read')) {
                if (rejectMarkRead) return json({message: 'fail'}, 500);
                return await new Promise<Response>(resolve => {
                    resolveMarkRead = resolve;
                });
            }
            if (url.includes('unread')) return json({unreadCount: 2});
            return json({
                content: [
                    {id: 1, title: 'A', content: 'Msg A', isRead: false, type: 'INFO', createdAt: '2026-06-01T00:00:00Z'},
                    {id: 2, title: 'B', content: 'Msg B', isRead: false, type: 'QUOTA_WARNING', createdAt: '2026-06-01T00:00:00Z'},
                ],
            });
        }));

        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => useNotifications(), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.notifications).toHaveLength(2);
            expect(result.current.unreadCount).toBe(2);
        });

        // Optimistic update while request is in flight
        act(() => {
            result.current.markOneRead('1');
        });
        await waitFor(() => {
            expect(result.current.unreadCount).toBe(1);
            expect(result.current.notifications[0].isRead).toBe(true);
        });

        // Finish request cleanly
        await act(async () => {
            resolveMarkRead?.(new Response(null, {status: 204}));
        });

        // Now trigger failure -> rolls back unreadCount and exposes markReadError
        rejectMarkRead = true;
        act(() => {
            result.current.markAllRead();
        });
        await waitFor(() => {
            expect(result.current.error).toBe('notificationsShared.markReadError');
            expect(result.current.unreadCount).toBe(2);
        });

        // Reload resets mutation error
        act(() => {
            result.current.reload();
        });
        await waitFor(() => expect(result.current.error).toBeNull());
    });

    it('returns empty state when logged out and supports page, readActions, recipientSearch, send, and preferences', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/users')) return json({content: [{id: 2, fullName: 'Minh'}]});
            if (url.includes('/preferences')) return json([{moduleCode: 'MISSION', inAppEnabled: true}]);
            if (url.includes('/notifications')) return json({content: [{id: 1}], totalElements: 1});
            return json({ok: true});
        });
        vi.stubGlobal('fetch', fetchMock);

        // Logged out: no fetch
        authState.user = null;
        const {Wrapper: Anon} = createWrapper();
        const {result: anonResult} = renderHook(() => useNotifications(), {wrapper: Anon});
        expect(anonResult.current.notifications).toEqual([]);
        expect(anonResult.current.unreadCount).toBe(0);
        expect(fetchMock).not.toHaveBeenCalled();

        // Logged in: test auxiliary hooks + keyword length gate (<2 skipped)
        authState.user = {id: 15};
        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            page: useNotificationPage(0, 20),
            readActions: useNotificationReadActions(),
            shortSearch: useRecipientSearch('a', true),
            validSearch: useRecipientSearch('mi', true),
            send: useSendNotification(),
            prefs: useUserNotificationPreferences(),
            prefActions: useUserNotificationPreferenceActions(),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.page.data?.content).toHaveLength(1);
            expect(result.current.validSearch.data?.content).toHaveLength(1);
            expect(result.current.prefs.data).toHaveLength(1);
        });
        expect(result.current.shortSearch.fetchStatus).toBe('idle');

        await act(async () => {
            await result.current.readActions.markOne.mutateAsync('1');
            await result.current.readActions.markAll.mutateAsync();
            await result.current.send.mutateAsync({title: 'Hi', content: 'Body'} as never);
            await result.current.prefActions.updatePreference.mutateAsync({
                moduleCode: 'MISSION' as never,
                payload: {inAppEnabled: false} as never,
            });
        });
    });
});
