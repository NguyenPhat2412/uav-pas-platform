package com.uav.platform.dto.record;

import com.uav.platform.enums.McpPortalScope;
import com.uav.platform.enums.UserRole;

import java.util.Set;

/** Authenticated identity attached to an MCP personal API key request. */
public record McpPrincipal(
        Long keyId,
        Long userId,
        String username,
        UserRole role,
        McpPortalScope portal,
        Set<String> scopes,
        Set<String> allowedTools) {

    public McpPrincipal(
            Long keyId,
            Long userId,
            String username,
            UserRole role,
            McpPortalScope portal,
            Set<String> scopes) {
        this(keyId, userId, username, role, portal, scopes, Set.of());
    }
}
