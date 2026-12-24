'use client';

import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useAuth} from '@/providers/AuthContext';
import {afterSuccess, queryKeys, type MutationOptions} from '@/lib/query';
import {mcpService} from '@/api/mcp.api';
import type {
    CreatedMcpKey,
    CreateMcpKeyInput,
    McpAdminConfig,
    McpKeyItem,
    McpPortalScope,
    UpdateMcpAdminConfigInput,
} from '@/types/mcp.types';

const mcpQueryKeys = {
    workspace: (userId: number | undefined, portal: McpPortalScope) =>
        queryKeys.of(userId, 'mcp', portal),
    adminConfig: (userId: number | undefined) => queryKeys.of(userId, 'mcp', 'admin-config'),
    adminKeys: (userId: number | undefined) => queryKeys.of(userId, 'mcp', 'admin-keys'),
};

export function useMcpWorkspace(portal: McpPortalScope) {
    const {user, isAuthenticated} = useAuth();
    const query = useQuery({
        queryKey: mcpQueryKeys.workspace(user?.id, portal),
        queryFn: ({signal}) => mcpService.workspace(portal, signal),
        enabled: isAuthenticated && !!user?.id,
    });
    return {query};
}

export function useMcpAdminConfig(enabled: boolean) {
    const {user, isAuthenticated} = useAuth();
    return useQuery({
        queryKey: mcpQueryKeys.adminConfig(user?.id),
        queryFn: ({signal}) => mcpService.getAdminConfig(signal),
        enabled: enabled && isAuthenticated && !!user?.id,
    });
}

export function useMcpAllAdminKeys(enabled: boolean) {
    const {user, isAuthenticated} = useAuth();
    return useQuery({
        queryKey: mcpQueryKeys.adminKeys(user?.id),
        queryFn: ({signal}) => mcpService.listAllAdminKeys(signal),
        enabled: enabled && isAuthenticated && !!user?.id,
    });
}

export function useUpdateMcpAdminConfig(portal: McpPortalScope, options?: MutationOptions<McpAdminConfig, UpdateMcpAdminConfigInput>) {
    const {user} = useAuth();
    const client = useQueryClient();
    return useMutation({
        ...options,
        mutationFn: (input: UpdateMcpAdminConfigInput) => mcpService.updateAdminConfig(input),
        onSuccess: afterSuccess(options, () => {
            void client.invalidateQueries({queryKey: mcpQueryKeys.adminConfig(user?.id)});
            void client.invalidateQueries({queryKey: mcpQueryKeys.workspace(user?.id, portal)});
        }),
    });
}

export function useCreateMcpKey(portal: McpPortalScope, options?: MutationOptions<CreatedMcpKey, CreateMcpKeyInput>) {
    const {user} = useAuth();
    const client = useQueryClient();
    return useMutation({
        ...options,
        mutationFn: (input: CreateMcpKeyInput) => mcpService.createKey(input),
        onSuccess: afterSuccess(options, () => {
            void client.invalidateQueries({queryKey: mcpQueryKeys.workspace(user?.id, portal)});
            void client.invalidateQueries({queryKey: mcpQueryKeys.adminKeys(user?.id)});
        }),
    });
}

export function useRevokeMcpKey(portal: McpPortalScope, options?: MutationOptions<McpKeyItem, number>) {
    const {user} = useAuth();
    const client = useQueryClient();
    return useMutation({
        ...options,
        mutationFn: (id: number) => mcpService.revokeKey(id),
        onSuccess: afterSuccess(options, () => {
            void client.invalidateQueries({queryKey: mcpQueryKeys.workspace(user?.id, portal)});
            void client.invalidateQueries({queryKey: mcpQueryKeys.adminKeys(user?.id)});
        }),
    });
}
