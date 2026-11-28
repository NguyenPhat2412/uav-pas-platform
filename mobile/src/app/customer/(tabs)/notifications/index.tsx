import React from 'react';
import {NotificationsScreen} from '@/components/notification/NotificationsScreen';

export interface RouteMeta {
    id: string;
    portal: 'auth' | 'customer' | 'operations';
    section: string;
    requiresAuth: boolean;
}

export const ROUTE_META: RouteMeta = {
    id: 'customer.tabs.notifications',
    portal: 'customer',
    section: 'notifications',
    requiresAuth: false,
};

/** Expo Router tab entry for the customer notifications inbox (Shopee-style tab 4). */
export default function CustomerNotificationsTabRoute() {
    return <NotificationsScreen/>;
}
