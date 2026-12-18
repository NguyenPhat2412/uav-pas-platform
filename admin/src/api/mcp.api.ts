import {apiClient, API_ROUTES} from '@/lib/api';
import type {
    CreatedMcpKey,
    CreateMcpKeyInput,
    McpAdminConfig,
    McpKeyItem,
    McpKeyWorkspace,
    McpPortalScope,
    UpdateMcpAdminConfigInput,
} from '@/types/mcp.types';

export const mcpService = {
    workspace: (portal: McpPortalScope, signal?: AbortSignal) =>
        apiClient.get<McpKeyWorkspace>(`${API_ROUTES.mcp.keys}?portal=${portal}`, {signal}),
    createKey: (input: CreateMcpKeyInput) =>
        apiClient.post<CreatedMcpKey>(API_ROUTES.mcp.keys, input),
    revokeKey: (id: number) =>
        apiClient.delete<McpKeyItem>(API_ROUTES.mcp.key(id)),
    getAdminConfig: (signal?: AbortSignal) =>
        apiClient.get<McpAdminConfig>(API_ROUTES.mcp.config, {signal}),
    updateAdminConfig: (input: UpdateMcpAdminConfigInput) =>
        apiClient.put<McpAdminConfig>(API_ROUTES.mcp.config, input),
    listAllAdminKeys: (signal?: AbortSignal) =>
        apiClient.get<McpKeyItem[]>(API_ROUTES.mcp.adminKeys, {signal}),
};
