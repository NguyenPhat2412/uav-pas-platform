export type McpPortalScope = 'ADMIN' | 'OPERATIONS';

export type McpKeyStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export interface McpKeyItem {
    id: number;
    name: string;
    portal: McpPortalScope;
    keyPrefix: string;
    scopes: string;
    status: McpKeyStatus;
    createdAt: string;
    lastUsedAt: string | null;
    expiresAt: string | null;
    revokedAt: string | null;
}

export interface CreatedMcpKey {
    key: McpKeyItem;
    secret: string;
}

export interface CreateMcpKeyInput {
    name: string;
    portal: McpPortalScope;
    expiresInDays: number | null;
}

export interface McpToolDescriptor {
    name: string;
    description: string;
    portal: string;
    requiredPermission: string;
}

export interface McpKeyWorkspace {
    endpointUrl: string;
    portal: McpPortalScope;
    keys: McpKeyItem[];
    availableTools: McpToolDescriptor[];
}
