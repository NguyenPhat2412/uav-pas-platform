"use client";

import {useEffect} from 'react';
import {keepPreviousData, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {adminRealtimeClient, type AdminRealtimeFrame} from '@/lib/realtime-ws';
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
    UpdateNotificationModulePolicyInput,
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

function invalidateAdminNotificationDomain(
    client: ReturnType<typeof useQueryClient>,
    userId: number,
    moduleCode?: string | null,
    referenceType?: string | null,
) {
    const mod = (moduleCode ?? '').toUpperCase();
    const ref = (referenceType ?? '').toUpperCase();
    const features = new Set<string>(['admin-dashboard', 'admin-alert-center']);

    if (mod === 'MARKETPLACE' || ['MARKETPLACE', 'ESCROW', 'PAYOUT', 'LISTING', 'PROVIDER'].includes(ref)) {
        features.add('admin-marketplace');
        features.add('billing-admin');
    } else if (mod === 'BILLING' || ['INVOICE', 'BILLING', 'QUOTA', 'PAYMENT'].includes(ref)) {
        features.add('billing-admin');
        features.add('admin-marketplace');
    } else if (mod === 'SUPPORT' || ref === 'SUPPORT') {
        features.add('admin-support');
    } else if (mod === 'AIRSPACE' || ref === 'AIRSPACE' || ref === 'PERMIT') {
        features.add('airspace');
        features.add('admin-pending-missions');
    } else if (mod === 'MISSION' || ref === 'MISSION') {
        features.add('admin-pending-missions');
        features.add('admin-marketplace');
        features.add('fleet-map');
    } else if (mod === 'MAINTENANCE' || ref === 'MAINTENANCE' || ref === 'REPAIR') {
        features.add('fleet-map');
        features.add('system-health');
    } else if (mod === 'STORAGE' || ['STORAGE', 'DRIVE', 'FILE'].includes(ref)) {
        features.add('storage-pool');
        features.add('admin-files');
        features.add('infrastructure');
    } else if (ref === 'USER') {
        features.add('admin-users');
        features.add('admin-user');
        features.add('admin-security');
    } else if (mod === 'SAR' || ref === 'SAR') {
        features.add('sar');
        features.add('fleet-map');
    }

    for (const f of features) {
        void client.invalidateQueries({queryKey: queryKeys.feature(userId, f)});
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
        const onFrame = (frame: AdminRealtimeFrame) => {
            if (frame.type === 'NOTIFICATION_UNREAD_SYNC') {
                client.setQueryData([...feature, 'unread'], {unreadCount: frame.unreadCount ?? 0});
                void client.invalidateQueries({queryKey: [...feature, 'recent']});
                void client.invalidateQueries({queryKey: [...feature, 'admin-page']});
                return;
            }
            if (frame.type !== 'NOTIFICATION_CREATED') return;
            client.setQueryData([...feature, 'unread'], {unreadCount: frame.unreadCount ?? 0});
            void client.invalidateQueries({queryKey: [...feature, 'recent']});
            void client.invalidateQueries({queryKey: [...feature, 'admin-page']});
            invalidateAdminNotificationDomain(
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
        return adminRealtimeClient.subscribeFrames(onFrame);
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

export function useNotificationModules() {
    const {user} = useAuth();
    return useQuery({
        queryKey: queryKeys.of(user?.id, 'notifications', 'modules'),
        queryFn: ({signal}) => notificationsService.listModules(signal),
        enabled: !!user,
    });
}

export function useNotificationModuleActions() {
    const client = useQueryClient();
    const {user} = useAuth();
    const refresh = () => {
        void client.invalidateQueries({queryKey: queryKeys.of(user?.id, 'notifications', 'modules')});
        void client.invalidateQueries({queryKey: queryKeys.of(user?.id, 'notifications', 'preferences')});
    };
    return {
        updateModule: useMutation({
            mutationFn: ({
                moduleCode,
                payload,
            }: {
                moduleCode: NotificationModuleCode;
                payload: UpdateNotificationModulePolicyInput;
            }) => notificationsService.updateModule(moduleCode, payload),
            onSettled: refresh,
        }),
        testModule: useMutation({
            mutationFn: (moduleCode: NotificationModuleCode) => notificationsService.testModule(moduleCode),
            onSettled: () =>
                void client.invalidateQueries({queryKey: queryKeys.feature(user?.id, 'notifications')}),
        }),
    };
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
