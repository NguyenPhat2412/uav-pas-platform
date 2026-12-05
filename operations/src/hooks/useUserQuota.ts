'use client';

import {useQuery} from '@tanstack/react-query';
import {quotaService} from '@/api/quota.api';
import {queryKeys} from '@/lib/query';
import {useAuth} from '@/providers/AuthContext';

/** Lightweight query for the signed-in user's service plan and SAR/AI entitlement. */
export function useMyQuota(enabled = true) {
    const {user} = useAuth();
    return useQuery({
        queryKey: queryKeys.feature(user?.id, 'billing-quota'),
        queryFn: ({signal}) => quotaService.getMyQuota(signal),
        enabled: !!user && enabled,
        staleTime: 60_000,
        retry: false,
    });
}
