export type McpPortalScope = 'ADMIN' | 'OPERATIONS';

export type McpKeyStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export interface McpKeyItem {
    id: number;
    name: string;
    ownerUsername: string;
    portal: McpPortalScope;
    keyPrefix: string;
    scopes: string;
    allowedTools: string[];
    status: McpKeyStatus;
    createdAt: string;
    lastUsedAt: string | null;
    expiresAt: string | null;
    revokedAt: string | null;
}

export interface CreatedMcpKey {
    key: McpKeyItem;
    secret: string;
    connectUrl: string;
}

export interface CreateMcpKeyInput {
    name: string;
    portal: McpPortalScope;
    expiresInDays: number | null;
    allowedTools?: string[];
}

export interface McpToolDescriptor {
    name: string;
    description: string;
    portal: string;
    requiredPermission: string;
    write: boolean;
}

export interface McpKeyWorkspace {
    endpointUrl: string;
    mcpEnabled: boolean;
    portalEnabled: boolean;
    portal: McpPortalScope;
    keys: McpKeyItem[];
    availableTools: McpToolDescriptor[];
}

export interface McpAdminConfig {
    enabled: boolean;
    adminEnabled: boolean;
    operationsEnabled: boolean;
    disabledTools: string[];
    allTools: McpToolDescriptor[];
}

export interface UpdateMcpAdminConfigInput {
    enabled: boolean;
    adminEnabled: boolean;
    operationsEnabled: boolean;
    disabledTools: string[];
}
