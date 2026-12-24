"use client";

// Per-portal (not synced): which caches a realtime notification refreshes differs by portal.
import {useEffect} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {operationsRealtimeClient, type OperationsRealtimeFrame} from '@/lib/realtime-ws';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/lib/query';
import type {RealtimeNotificationPopupPayload} from '@/types/notification.types';

export interface IncomingRealtimeNotificationEvent {
    notification: RealtimeNotificationPopupPayload;
    screenPopup: boolean;
    desktopOs: boolean;
}

function invalidateOperationsNotificationDomain(
    client: ReturnType<typeof useQueryClient>,
    userId: number,
    moduleCode?: string | null,
    referenceType?: string | null,
) {
    const mod = (moduleCode ?? '').toUpperCase();
    const ref = (referenceType ?? '').toUpperCase();
    const features = new Set<string>();
    let invalidateMissions = false;
    let invalidateMarketplace = false;

    if (mod === 'MISSION' || ref === 'MISSION' || ref === 'PERMIT') {
        invalidateMissions = true;
        invalidateMarketplace = true;
        features.add('dashboard');
        features.add('admin-pending-missions');
        features.add('fleet-map');
    } else if (mod === 'SAR' || ref === 'SAR') {
        invalidateMissions = true;
        features.add('sar');
        features.add('dashboard');
        features.add('fleet-map');
    } else if (mod === 'MAINTENANCE' || ref === 'MAINTENANCE' || ref === 'REPAIR') {
        features.add('maintenance');
        features.add('uavs');
        features.add('dashboard');
    } else if (mod === 'AIRSPACE' || ref === 'AIRSPACE') {
        features.add('airspace');
        features.add('fleet-map');
    } else if (mod === 'MARKETPLACE' || ['MARKETPLACE', 'ESCROW', 'PAYOUT', 'LISTING', 'PROVIDER', 'PROVIDER_DOCUMENT'].includes(ref)) {
        invalidateMarketplace = true;
        invalidateMissions = true;
        features.add('dashboard');
    } else if (mod === 'BILLING' || ['INVOICE', 'BILLING', 'QUOTA', 'PAYMENT'].includes(ref)) {
        features.add('billing-quota');
        features.add('dashboard');
    } else if (mod === 'SUPPORT' || ref === 'SUPPORT') {
        features.add('admin-support');
        void client.invalidateQueries({queryKey: ['ops-support']});
    } else {
        features.add('dashboard');
        features.add('profile');
    }

    for (const f of features) {
        void client.invalidateQueries({queryKey: queryKeys.feature(userId, f)});
    }
    if (invalidateMissions) {
        void client.invalidateQueries({queryKey: ['missions']});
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
        const onFrame = (frame: OperationsRealtimeFrame) => {
            if (frame.type === 'ORDER_UPDATED') {
                void client.invalidateQueries({queryKey: ['missions']});
                void client.invalidateQueries({queryKey: ['marketplace']});
                void client.invalidateQueries({queryKey: queryKeys.feature(userId, 'dashboard')});
                return;
            }
            if (frame.type === 'NOTIFICATION_UNREAD_SYNC') {
                client.setQueryData([...feature, 'unread'], {unreadCount: frame.unreadCount ?? 0});
                void client.invalidateQueries({queryKey: [...feature, 'recent']});
                return;
            }
            if (frame.type !== 'NOTIFICATION_CREATED') return;
            client.setQueryData([...feature, 'unread'], {unreadCount: frame.unreadCount ?? 0});
            void client.invalidateQueries({queryKey: [...feature, 'recent']});
            invalidateOperationsNotificationDomain(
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
        return operationsRealtimeClient.subscribeFrames(onFrame);
    }, [userId, client, onIncoming]);
}

