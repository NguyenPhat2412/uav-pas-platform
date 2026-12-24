"use client";

// Per-portal (not synced): which caches a realtime notification refreshes differs by portal.
import {useEffect} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {adminRealtimeClient, type AdminRealtimeFrame} from '@/lib/realtime-ws';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/lib/query';
import type {RealtimeNotificationPopupPayload} from '@/types/notification.types';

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

