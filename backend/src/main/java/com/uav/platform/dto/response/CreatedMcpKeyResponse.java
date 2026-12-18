package com.uav.platform.dto.response;

/** Returned once when creating an MCP API key; the raw secret is never retrievable again. */
public record CreatedMcpKeyResponse(McpKeyResponse key, String secret) {}
