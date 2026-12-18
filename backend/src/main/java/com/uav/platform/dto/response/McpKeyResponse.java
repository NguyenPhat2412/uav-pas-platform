package com.uav.platform.dto.response;

import com.uav.platform.enums.DeviceKeyStatus;
import com.uav.platform.enums.McpPortalScope;

import java.time.LocalDateTime;

/** Non-secret metadata for a user's MCP personal API key. */
public record McpKeyResponse(
        Long id,
        String name,
        McpPortalScope portal,
        String keyPrefix,
        String scopes,
        DeviceKeyStatus status,
        LocalDateTime createdAt,
        LocalDateTime lastUsedAt,
        LocalDateTime expiresAt,
        LocalDateTime revokedAt) {}
