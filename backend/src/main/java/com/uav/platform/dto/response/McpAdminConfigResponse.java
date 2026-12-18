package com.uav.platform.dto.response;

import java.util.List;

/** Admin system-level configuration for MCP portals and global tool policy. */
public record McpAdminConfigResponse(
        boolean enabled,
        boolean adminEnabled,
        boolean operationsEnabled,
        List<String> disabledTools,
        List<McpToolDescriptorResponse> allTools) {}
