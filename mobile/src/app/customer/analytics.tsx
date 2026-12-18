import React from 'react';
import {CustomerAnalyticsScreen} from '@/components/dashboard/CustomerAnalyticsScreen';

export interface RouteMeta {
    id: string;
    portal: 'auth' | 'customer' | 'operations';
    section: string;
    requiresAuth: boolean;
}

export const ROUTE_META: RouteMeta = {
    id: 'customer.analytics',
    portal: 'customer',
    section: 'analytics',
    requiresAuth: true,
};

/** Expo Router screen entry for the customer analytics route. */
export default function CustomerAnalyticsRoute() {
    return <CustomerAnalyticsScreen/>;
}
