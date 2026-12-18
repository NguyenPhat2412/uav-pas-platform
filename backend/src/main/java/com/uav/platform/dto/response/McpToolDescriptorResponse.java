package com.uav.platform.dto.response;

/** Summary of an MCP tool available to the current user in the requested portal. */
public record McpToolDescriptorResponse(
        String name, String description, String portal, String requiredPermission, boolean write) {}
