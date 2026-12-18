'use client';
import {useQuery} from '@tanstack/react-query';
import {useAuth} from '@/providers/AuthContext';
import {alertsService} from '@/api/alerts.api';
import {alertKeys} from '@/hooks/alerts-query-keys';

/** Current platform alerts (GET /api/v1/admin/alerts), refreshed every minute for accounts with USER_PERMISSION_MANAGE. */
export function useAlertCenter() {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: alertKeys.center(user?.id),
        queryFn: ({signal}) => alertsService.current(signal),
        enabled: permissionsReady && can('USER_PERMISSION_MANAGE'),
        refetchInterval: 60_000,
    });
}
