"use client";

// Per-portal (not synced): which caches a realtime notification refreshes differs by portal.
import {useEffect} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {acquireRealtimeConnection, subscribeRealtimeEvents, type RealtimeServerFrame} from '@/lib/realtime-ws';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/lib/query';
import type {RealtimeNotificationPopupPayload} from '@/types/notification.types';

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

