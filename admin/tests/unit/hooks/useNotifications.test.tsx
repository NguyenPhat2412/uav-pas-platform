// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    toNotificationItem,
    useNotificationModuleActions,
    useNotificationModules,
    useNotificationPage,
    useNotificationReadActions,
    useNotifications,
    useRealtimeNotificationFeed,
    useRecipientSearch,
    useSendNotification,
    useUserNotificationPreferenceActions,
    useUserNotificationPreferences,
} from '@/hooks/useNotifications';
import type {AdminRealtimeFrame} from '@/lib/realtime-ws';

const frameListeners: Array<(frame: AdminRealtimeFrame) => void> = [];

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 7, username: 'admin'}, can: () => true, permissionsReady: true}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));
vi.mock('@/lib/realtime-ws', () => ({
    adminRealtimeClient: {
        subscribeFrames: vi.fn((cb: (frame: AdminRealtimeFrame) => void) => {
            frameListeners.push(cb);
            return () => {
                const idx = frameListeners.indexOf(cb);
                if (idx >= 0) frameListeners.splice(idx, 1);
            };
        }),
    },
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useNotifications hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        frameListeners.length = 0;
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-notif';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('maps severity/type, handles optimistic mark-read with rollback on failure, realtime feed, and module/preference actions', async () => {
        expect(toNotificationItem({id: 1, title: 'T', content: 'C', severity: 'CRITICAL', type: 'INFO', isRead: false, createdAt: ''} as never).type).toBe('ALERT');
        expect(toNotificationItem({id: 2, title: 'T', content: 'C', severity: 'INFO', type: 'QUOTA_WARNING', isRead: false, createdAt: ''} as never).type).toBe('WARNING');
        expect(toNotificationItem({id: 3, title: 'T', content: 'C', severity: 'INFO', type: 'MISSION', isRead: false, createdAt: ''} as never).type).toBe('INFO');

        let failMark = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/unread-count')) return json({unreadCount: 2});
            if (path.endsWith('/notifications') && (init.method ?? 'GET') === 'GET') {
                return json({content: [{id: 1, title: 'A', content: 'Body', type: 'INFO', isRead: false, createdAt: '2026-05-01'}]});
            }
            if (path.endsWith('/read') && failMark) return json({message: 'fail'}, 500);
            return json({content: []});
        }));

        const onIncoming = vi.fn();
        renderHook(() => useRealtimeNotificationFeed(onIncoming), {wrapper});
        const {result} = renderHook(() => useNotifications(), {wrapper});
        await waitFor(() => expect(result.current.unreadCount).toBe(2));

        act(() => {
            for (const cb of [...frameListeners]) {
                cb({
                    type: 'NOTIFICATION_CREATED',
                    unreadCount: 5,
                    notification: {id: 99, title: 'New', content: 'Hi', moduleCode: 'MISSION', severity: 'ACTION'},
                    screenPopup: true,
                    desktopOs: false,
                } as unknown as AdminRealtimeFrame);
            }
        });
        expect(onIncoming).toHaveBeenCalledWith(expect.objectContaining({screenPopup: true, desktopOs: false}));

        failMark = true;
        act(() => result.current.markOneRead('1'));
        await waitFor(() => expect(result.current.error).toBe('notificationsShared.markReadError'));

        failMark = false;
        act(() => result.current.reload());
        act(() => result.current.markAllRead());
        await waitFor(() => expect(result.current.busy).toBe(false));

        const page = renderHook(() => useNotificationPage(0, 20), {wrapper});
        const recipients = renderHook(() => useRecipientSearch('al', true), {wrapper});
        const modules = renderHook(() => useNotificationModules(), {wrapper});
        const prefs = renderHook(() => useUserNotificationPreferences(), {wrapper});
        const readActions = renderHook(() => useNotificationReadActions(), {wrapper});
        const send = renderHook(() => useSendNotification(), {wrapper});
        const modActions = renderHook(() => useNotificationModuleActions(), {wrapper});
        const prefActions = renderHook(() => useUserNotificationPreferenceActions(), {wrapper});

        await waitFor(() => {
            expect(page.result.current.isSuccess).toBe(true);
            expect(recipients.result.current.isSuccess).toBe(true);
            expect(modules.result.current.isSuccess).toBe(true);
            expect(prefs.result.current.isSuccess).toBe(true);
        });

        await act(async () => {
            await readActions.result.current.markOne.mutateAsync('1');
            await readActions.result.current.markAll.mutateAsync();
            await send.result.current.mutateAsync({userId: 2, title: 'T', content: 'C', type: 'INFO'} as never);
            await modActions.result.current.updateModule.mutateAsync({
                moduleCode: 'MISSION',
                payload: {enabled: true} as never,
            });
            await modActions.result.current.testModule.mutateAsync('MISSION');
            await prefActions.result.current.updatePreference.mutateAsync({
                moduleCode: 'MISSION',
                payload: {muted: false, screenPopupEnabled: true, desktopOsEnabled: false, mobilePushEnabled: true, emailEnabled: false},
            });
        });
        await waitFor(() => expect(prefActions.result.current.updatePreference.isSuccess).toBe(true));
    });
});
