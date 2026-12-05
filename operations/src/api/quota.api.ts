import {apiClient} from '@/lib/api';
import {API_ROUTES} from '@/lib/api/routes';
import type {UserQuota} from '@/types';

/** Fetches the signed-in user's active service plan and quota entitlement. */
export const quotaService = {
    getMyQuota: (signal?: AbortSignal) =>
        apiClient.get<UserQuota>(API_ROUTES.billing.subscription, {signal}),
};
