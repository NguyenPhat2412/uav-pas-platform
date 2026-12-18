package com.uav.platform.dto.request;

import java.util.Map;

/** Inbound MCP JSON-RPC 2.0 request or notification payload. */
public record McpRpcRequest(String jsonrpc, Object id, String method, Map<String, Object> params) {}
