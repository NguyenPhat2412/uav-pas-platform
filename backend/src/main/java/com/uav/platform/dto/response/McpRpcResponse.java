package com.uav.platform.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;

/** Outbound MCP JSON-RPC 2.0 response envelope. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record McpRpcResponse(String jsonrpc, Object id, Object result, McpRpcErrorResponse error) {
    public static McpRpcResponse ok(Object id, Object result) {
        return new McpRpcResponse("2.0", id, result, null);
    }

    public static McpRpcResponse fail(Object id, int code, String message) {
        return new McpRpcResponse("2.0", id, null, new McpRpcErrorResponse(code, message));
    }
}
