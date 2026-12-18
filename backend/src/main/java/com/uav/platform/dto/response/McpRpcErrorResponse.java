package com.uav.platform.dto.response;

/** JSON-RPC 2.0 error body returned inside {@link McpRpcResponse}. */
public record McpRpcErrorResponse(int code, String message) {}
