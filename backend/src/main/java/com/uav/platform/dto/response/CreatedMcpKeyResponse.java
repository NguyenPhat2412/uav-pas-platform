package com.uav.platform.dto.response;

/** Returned once when creating an MCP key; includes the 1-click Claude connector URL. */
public record CreatedMcpKeyResponse(McpKeyResponse key, String secret, String connectUrl) {}
