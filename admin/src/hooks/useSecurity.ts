'use client';
import {keepPreviousData, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useAuth} from '@/providers/AuthContext';
import {afterSuccess, QUIET, type MutationOptions} from '@/lib/query';
import {securityService} from '@/api/security.api';
import {securityKeys} from '@/hooks/security-query-keys';
import type {SecurityActionResult, SessionFilter} from '@/types/security.types';

export function useSecurityPolicy() {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: securityKeys.policy(user?.id),
        queryFn: ({signal}) => securityService.policy(signal),
        enabled: permissionsReady && can('USER_PERMISSION_MANAGE'),
    });
}

export function useSecuritySecrets() {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: securityKeys.secrets(user?.id),
        queryFn: ({signal}) => securityService.secrets(signal),
        enabled: permissionsReady && can('USER_PERMISSION_MANAGE'),
    });
}

export function useSecuritySessions(filter: SessionFilter) {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: securityKeys.sessions(user?.id, filter),
        queryFn: ({signal}) => securityService.sessions(filter, signal),
        placeholderData: keepPreviousData,
        enabled: permissionsReady && can('USER_PERMISSION_MANAGE'),
    });
}

/** Session and 2FA actions; each refreshes every security view, then reports through `options.onSuccess`. */
export function useSecurityActions(options?: Pick<MutationOptions<SecurityActionResult, unknown>, 'onSuccess'>) {
    const client = useQueryClient();
    const {user} = useAuth();
    const onSuccess = afterSuccess<SecurityActionResult, unknown>(options, () => void client.invalidateQueries({queryKey: securityKeys.all(user?.id)}));
    return {
        revokeUser: useMutation({meta: QUIET, mutationFn: (id: number) => securityService.revokeUserSessions(id), onSuccess}),
        revokeAll: useMutation({meta: QUIET, mutationFn: () => securityService.revokeAllSessions(), onSuccess}),
        resetTwoFactor: useMutation({
            meta: QUIET,
            mutationFn: ({id, revoke}: { id: number; revoke: boolean }) => securityService.resetTwoFactor(id, revoke),
            onSuccess,
        }),
    };
}
