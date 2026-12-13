"use client";

import {useEffect} from 'react';
import {keepPreviousData, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {acquireRealtimeConnection, subscribeRealtimeEvents, type RealtimeServerFrame} from '@/lib/realtime-ws';
import {useAuth} from "@/providers/AuthContext";
import {useI18n} from '@/providers/I18nContext';
import {queryKeys} from '@/lib/query';
import {notificationsService} from '@/api/notifications.api';
import {usersService} from '@/api/users.api';
import type {
    NotificationItem,
    NotificationModuleCode,
    NotificationResponse,
    RealtimeNotificationPopupPayload,
    UpdateUserNotificationPreferenceInput,
} from '@/types/notification.types';

export type {NotificationItem};

export function toNotificationItem(item: NotificationResponse): NotificationItem {
    return {
        ...item,
        id: String(item.id),
        message: item.content,
        type:
            item.severity === 'CRITICAL' || item.type === 'SAR_TARGET_FOUND'
                ? 'ALERT'
                : item.type === 'QUOTA_WARNING'
                  ? 'WARNING'
                  : 'INFO',
    };
}

export interface IncomingRealtimeNotificationEvent {
    notification: RealtimeNotificationPopupPayload;
    screenPopup: boolean;
    desktopOs: boolean;
}

function invalidateCustomerNotificationDomain(
    client: ReturnType<typeof useQueryClient>,
    userId: number,
    moduleCode?: string | null,
    referenceType?: string | null,
) {
    const mod = (moduleCode ?? '').toUpperCase();
    const ref = (referenceType ?? '').toUpperCase();
    const features = new Set<string>();
    let invalidateMarketplace = false;

    if (mod === 'MISSION' || ref === 'MISSION' || ref === 'PERMIT') {
        features.add('customer');
        features.add('orders');
        features.add('projects');
        features.add('dashboard');
        invalidateMarketplace = true;
    } else if (mod === 'MARKETPLACE' || ['MARKETPLACE', 'ESCROW', 'PAYOUT', 'LISTING', 'PROVIDER', 'PROVIDER_DOCUMENT'].includes(ref)) {
        features.add('customer');
        features.add('orders');
        features.add('dashboard');
        invalidateMarketplace = true;
    } else if (mod === 'BILLING' || ['INVOICE', 'BILLING', 'QUOTA', 'PAYMENT'].includes(ref)) {
        features.add('customer');
        features.add('dashboard');
        invalidateMarketplace = true;
    } else if (mod === 'AIRSPACE' || ref === 'AIRSPACE') {
        features.add('airspace');
        features.add('customer');
    } else if (mod === 'SAR' || ref === 'SAR') {
        features.add('customer');
        features.add('dashboard');
    } else {
        features.add('profile');
        features.add('dashboard');
    }

    for (const f of features) {
        void client.invalidateQueries({queryKey: queryKeys.feature(userId, f)});
    }
    if (invalidateMarketplace) {
        void client.invalidateQueries({queryKey: ['marketplace']});
    }
}

export function useRealtimeNotificationFeed(
    onIncoming?: (event: IncomingRealtimeNotificationEvent) => void,
) {
    const {user} = useAuth();
    const client = useQueryClient();
    const userId = user?.id;

    useEffect(() => {
        if (userId == null) return;
        const feature = queryKeys.feature(userId, 'notifications');
        const onFrame = (frame: RealtimeServerFrame) => {
            if (frame.type === 'NOTIFICATION_UNREAD_SYNC') {
                client.setQueryData([...feature, 'unread'], {unreadCount: frame.unreadCount ?? 0});
                void client.invalidateQueries({queryKey: [...feature, 'recent']});
                return;
            }
            if (frame.type !== 'NOTIFICATION_CREATED') return;
            client.setQueryData([...feature, 'unread'], {unreadCount: frame.unreadCount ?? 0});
            void client.invalidateQueries({queryKey: [...feature, 'recent']});
            invalidateCustomerNotificationDomain(
                client,
                userId,
                frame.notification?.moduleCode,
                frame.notification?.referenceType,
            );
            if (onIncoming && frame.notification) {
                onIncoming({
                    notification: frame.notification,
                    screenPopup: frame.screenPopup !== false,
                    desktopOs: frame.desktopOs !== false,
                });
            }
        };
        const release = acquireRealtimeConnection({authenticated: true});
        const unsubscribe = subscribeRealtimeEvents(onFrame);
        return () => {
            unsubscribe();
            release();
        };
    }, [userId, client, onIncoming]);
}

export function useNotifications() {
    const {user} = useAuth();
    const {t} = useI18n();
    const client = useQueryClient();
    const key = queryKeys.feature(user?.id, 'notifications');
    const list = useQuery({
        queryKey: [...key, 'recent'],
        enabled: !!user,
        retry: false,
        queryFn: async ({signal}) =>
            (await notificationsService.recent(50, signal)).content.map(toNotificationItem),
    });
    const count = useQuery({
        queryKey: [...key, 'unread'],
        enabled: !!user,
        retry: false,
        queryFn: ({signal}) => notificationsService.unreadCount(signal),
    });
    const recentKey = [...key, 'recent'] as const;
    const unreadKey = [...key, 'unread'] as const;
    const mutation = useMutation({
        mutationFn: (id: string | null) =>
            id === null ? notificationsService.markAllRead() : notificationsService.markRead(id),
        onMutate: async (id: string | null) => {
            await client.cancelQueries({queryKey: key});
            const prevRecent = client.getQueryData<NotificationItem[]>(recentKey);
            const prevUnread = client.getQueryData<{unreadCount: number}>(unreadKey);
            if (prevRecent) {
                const targetWasUnread =
                    id !== null && prevRecent.some(item => item.id === id && !item.isRead);
                client.setQueryData<NotificationItem[]>(
                    recentKey,
                    prevRecent.map(item =>
                        id === null || item.id === id ? {...item, isRead: true} : item,
                    ),
                );
                if (prevUnread) {
                    client.setQueryData<{unreadCount: number}>(unreadKey, {
                        unreadCount:
                            id === null
                                ? 0
                                : Math.max(0, prevUnread.unreadCount - (targetWasUnread ? 1 : 0)),
                    });
                }
            } else if (id === null && prevUnread) {
                client.setQueryData<{unreadCount: number}>(unreadKey, {unreadCount: 0});
            }
            return {prevRecent, prevUnread};
        },
        onError: (_err, _id, ctx) => {
            if (!ctx) return;
            if (ctx.prevRecent !== undefined) client.setQueryData(recentKey, ctx.prevRecent);
            if (ctx.prevUnread !== undefined) client.setQueryData(unreadKey, ctx.prevUnread);
        },
        onSettled: () => client.invalidateQueries({queryKey: key}),
    });
    useRealtimeNotificationFeed();
    return {
        notifications: user ? (list.data ?? []) : [],
        unreadCount: user ? (count.data?.unreadCount ?? 0) : 0,
        loading: !!user && (list.isPending || count.isPending),
        busy: mutation.isPending,
        error: mutation.error
            ? t('notificationsShared.markReadError')
            : list.error || count.error
              ? t('notificationsShared.loadError')
              : null,
        reload: () => {
            mutation.reset();
            void client.invalidateQueries({queryKey: key});
        },
        markAllRead: () => mutation.mutate(null),
        markOneRead: (id: string) => mutation.mutate(id),
    };
}

export function useNotificationPage(page: number, size: number) {
    const {user} = useAuth();
    return useQuery({
        queryKey: queryKeys.of(user?.id, 'notifications', 'admin-page', page),
        placeholderData: keepPreviousData,
        queryFn: ({signal}) => notificationsService.page(page, size, signal),
        enabled: !!user,
    });
}

export function useNotificationReadActions() {
    const client = useQueryClient();
    const {user} = useAuth();
    const refresh = () => client.invalidateQueries({queryKey: queryKeys.feature(user?.id, 'notifications')});
    return {
        markOne: useMutation({mutationFn: notificationsService.markRead, onSuccess: refresh}),
        markAll: useMutation({mutationFn: notificationsService.markAllRead, onSuccess: refresh}),
        refresh,
    };
}

export function useRecipientSearch(keyword: string, enabled: boolean) {
    const {user} = useAuth();
    return useQuery({
        queryKey: queryKeys.of(user?.id, 'notifications', 'recipients', keyword),
        queryFn: ({signal}) => usersService.users(0, keyword, undefined, signal, undefined, 8),
        enabled: enabled && keyword.trim().length >= 2,
    });
}

export function useSendNotification() {
    return useMutation({mutationFn: notificationsService.send});
}

export function useUserNotificationPreferences() {
    const {user} = useAuth();
    return useQuery({
        queryKey: queryKeys.of(user?.id, 'notifications', 'preferences'),
        queryFn: ({signal}) => notificationsService.listPreferences(signal),
        enabled: !!user,
    });
}

export function useUserNotificationPreferenceActions() {
    const client = useQueryClient();
    const {user} = useAuth();
    const refresh = () =>
        void client.invalidateQueries({queryKey: queryKeys.of(user?.id, 'notifications', 'preferences')});
    return {
        updatePreference: useMutation({
            mutationFn: ({
                moduleCode,
                payload,
            }: {
                moduleCode: NotificationModuleCode;
                payload: UpdateUserNotificationPreferenceInput;
            }) => notificationsService.updatePreference(moduleCode, payload),
            onSettled: refresh,
        }),
    };
}
