package com.uav.platform.dto.request;

import java.util.List;

/** Admin system configuration update for UAV PAS MCP server. */
public record UpdateMcpAdminConfigRequest(
        boolean enabled,
        boolean adminEnabled,
        boolean operationsEnabled,
        List<String> disabledTools) {}
