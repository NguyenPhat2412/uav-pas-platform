import {apiClient, API_ROUTES} from '@/lib/api';
import type {CreatedMcpKey, CreateMcpKeyInput, McpKeyItem, McpKeyWorkspace, McpPortalScope} from '@/types/mcp.types';

export const mcpService = {
    workspace: (portal: McpPortalScope, signal?: AbortSignal) =>
        apiClient.get<McpKeyWorkspace>(`${API_ROUTES.mcp.keys}?portal=${portal}`, {signal}),
    createKey: (input: CreateMcpKeyInput) =>
        apiClient.post<CreatedMcpKey>(API_ROUTES.mcp.keys, input),
    revokeKey: (id: number) =>
        apiClient.delete<McpKeyItem>(API_ROUTES.mcp.key(id)),
};
