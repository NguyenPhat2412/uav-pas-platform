import React from 'react';
import {PublicSupportSheetScreen} from '@/components/support/PublicSupportSheetScreen';

export interface RouteMeta {
    id: string;
    portal: 'auth' | 'customer' | 'operations';
    section: string;
    requiresAuth: boolean;
}

export const ROUTE_META: RouteMeta = {
    id: 'customer.support',
    portal: 'customer',
    section: 'support',
    requiresAuth: false,
};

/** Expo Router stack route for customer AI concierge, FAQs & live 2-way support chat. */
export default function CustomerSupportRoute() {
    return <PublicSupportSheetScreen/>;
}
