package com.uav.platform.service;

import com.uav.platform.dto.request.McpRpcRequest;
import com.uav.platform.dto.response.McpRpcResponse;
import com.uav.platform.dto.response.McpToolDescriptorResponse;
import com.uav.platform.enums.McpPortalScope;

import org.springframework.security.core.Authentication;

import java.util.List;

/**
 * Model Context Protocol (MCP) JSON-RPC 2.0 Streamable HTTP engine for Admin & Operations portals.
 */
public interface McpProtocolService {
    /**
     * Handles a single JSON-RPC 2.0 MCP message. Returns {@code null} for notifications (no {@code
     * id}) which the controller turns into HTTP 202 Accepted.
     */
    McpRpcResponse handleMessage(McpRpcRequest message, Authentication authentication);

    /** Lists the read-only MCP tools accessible to the authenticated user in the given portal. */
    List<McpToolDescriptorResponse> listAvailableTools(
            McpPortalScope portal, Authentication authentication);

    /** Lists all registered MCP tools for Admin system-level configuration. */
    List<McpToolDescriptorResponse> listAllTools();
}
