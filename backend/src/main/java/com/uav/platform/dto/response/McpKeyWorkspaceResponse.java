package com.uav.platform.dto.response;

import com.uav.platform.enums.McpPortalScope;

import java.util.List;

/** Self-service MCP connection workspace returned to Admin & Operations portals. */
public record McpKeyWorkspaceResponse(
        String endpointUrl,
        McpPortalScope portal,
        List<McpKeyResponse> keys,
        List<McpToolDescriptorResponse> availableTools) {}
