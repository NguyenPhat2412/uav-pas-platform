'use client';

import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useAuth} from '@/providers/AuthContext';
import {afterSuccess, queryKeys, type MutationOptions} from '@/lib/query';
import {mcpService} from '@/api/mcp.api';
import type {CreatedMcpKey, CreateMcpKeyInput, McpKeyItem, McpPortalScope} from '@/types/mcp.types';

const mcpQueryKeys = {
    workspace: (userId: number | undefined, portal: McpPortalScope) =>
        queryKeys.of(userId, 'mcp', portal),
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

export function useCreateMcpKey(portal: McpPortalScope, options?: MutationOptions<CreatedMcpKey, CreateMcpKeyInput>) {
    const {user} = useAuth();
    const client = useQueryClient();
    return useMutation({
        ...options,
        mutationFn: (input: CreateMcpKeyInput) => mcpService.createKey(input),
        onSuccess: afterSuccess(options, () => void client.invalidateQueries({queryKey: mcpQueryKeys.workspace(user?.id, portal)})),
    });
}

export function useRevokeMcpKey(portal: McpPortalScope, options?: MutationOptions<McpKeyItem, number>) {
    const {user} = useAuth();
    const client = useQueryClient();
    return useMutation({
        ...options,
        mutationFn: (id: number) => mcpService.revokeKey(id),
        onSuccess: afterSuccess(options, () => void client.invalidateQueries({queryKey: mcpQueryKeys.workspace(user?.id, portal)})),
    });
}
