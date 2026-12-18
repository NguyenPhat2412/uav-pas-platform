package com.uav.platform.rest;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dto.request.CreateMcpKeyRequest;
import com.uav.platform.dto.request.McpRpcRequest;
import com.uav.platform.dto.request.UpdateMcpAdminConfigRequest;
import com.uav.platform.dto.response.CreatedMcpKeyResponse;
import com.uav.platform.dto.response.McpAdminConfigResponse;
import com.uav.platform.dto.response.McpKeyResponse;
import com.uav.platform.dto.response.McpKeyWorkspaceResponse;
import com.uav.platform.dto.response.McpRpcResponse;
import com.uav.platform.enums.McpPortalScope;
import com.uav.platform.service.McpKeyService;
import com.uav.platform.service.McpProtocolService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.util.List;
import java.util.UUID;

/**
 * Pure Model Context Protocol (MCP) Streamable HTTP server endpoint (Bearer header + 1-click
 * tokenized Claude connector URL) and Admin/Operations key + system configuration management.
 */
@RestController
@RequestMapping(ApiRoutes.Mcp.BASE)
@RequiredArgsConstructor
@Tag(name = "MCP Server", description = "Pure MCP Streamable HTTP endpoint and key management")
public class McpController {
    private static final String SESSION_HEADER = "Mcp-Session-Id";

    private final McpProtocolService mcpProtocol;
    private final McpKeyService mcpKeys;

    @Operation(summary = "Handle an MCP JSON-RPC 2.0 Streamable HTTP message (Bearer header)")
    @PostMapping(
            consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<McpRpcResponse> handleMcp(
            @RequestHeader(value = SESSION_HEADER, required = false) String sessionId,
            @RequestBody McpRpcRequest body,
            Authentication authentication) {
        return dispatchMcp(sessionId, body, authentication);
    }

    @Operation(summary = "Handle an MCP JSON-RPC 2.0 Streamable HTTP message (1-click connect URL)")
    @PostMapping(
            value = ApiRoutes.Mcp.CONNECT,
            consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<McpRpcResponse> handleMcpConnect(
            @PathVariable String token,
            @RequestHeader(value = SESSION_HEADER, required = false) String sessionId,
            @RequestBody McpRpcRequest body,
            Authentication authentication) {
        return dispatchMcp(sessionId, body, authentication);
    }

    @Operation(summary = "Streamable HTTP GET probe (direct JSON responses only; no server SSE)")
    @GetMapping
    public ResponseEntity<Void> streamNotOffered() {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).build();
    }

    @Operation(summary = "Streamable HTTP GET probe for 1-click connect URL")
    @GetMapping(ApiRoutes.Mcp.CONNECT)
    public ResponseEntity<Void> streamConnectNotOffered(@PathVariable String token) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).build();
    }

    @Operation(summary = "Close an MCP Streamable HTTP session")
    @DeleteMapping
    public ResponseEntity<Void> closeSession() {
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Close an MCP Streamable HTTP session on 1-click connect URL")
    @DeleteMapping(ApiRoutes.Mcp.CONNECT)
    public ResponseEntity<Void> closeConnectSession(@PathVariable String token) {
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "List current user's MCP keys, endpoint URL, and authorized tools")
    @GetMapping(ApiRoutes.Mcp.KEYS)
    public ResponseEntity<McpKeyWorkspaceResponse> workspace(
            @RequestParam(defaultValue = "OPERATIONS") McpPortalScope portal,
            Authentication authentication) {
        String endpointUrl =
                ServletUriComponentsBuilder.fromCurrentContextPath()
                        .path(ApiRoutes.Mcp.FULL_ENDPOINT)
                        .build()
                        .toUriString();
        return ResponseEntity.ok(
                new McpKeyWorkspaceResponse(
                        endpointUrl,
                        mcpKeys.isMcpEnabled(),
                        mcpKeys.isPortalEnabled(portal),
                        portal,
                        mcpKeys.listMyKeys(portal, authentication),
                        mcpProtocol.listAvailableTools(portal, authentication)));
    }

    @Operation(summary = "Create a new user-scoped MCP key & 1-click Claude connector URL")
    @PostMapping(ApiRoutes.Mcp.KEYS)
    public ResponseEntity<CreatedMcpKeyResponse> createKey(
            @Valid @RequestBody CreateMcpKeyRequest request, Authentication authentication) {
        String baseUrl = ServletUriComponentsBuilder.fromCurrentContextPath().build().toUriString();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(mcpKeys.createKey(request, baseUrl, authentication));
    }

    @Operation(summary = "Revoke an MCP personal API key")
    @DeleteMapping(ApiRoutes.Mcp.KEY_ID)
    public ResponseEntity<McpKeyResponse> revokeKey(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(mcpKeys.revokeKey(id, authentication));
    }

    @Operation(summary = "Read system-wide MCP configuration (Admin)")
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping(ApiRoutes.Mcp.CONFIG)
    public ResponseEntity<McpAdminConfigResponse> getAdminConfig() {
        return ResponseEntity.ok(
                new McpAdminConfigResponse(
                        mcpKeys.isMcpEnabled(),
                        mcpKeys.isPortalEnabled(McpPortalScope.ADMIN),
                        mcpKeys.isPortalEnabled(McpPortalScope.OPERATIONS),
                        mcpKeys.disabledTools().stream().sorted().toList(),
                        mcpProtocol.listAllTools()));
    }

    @Operation(summary = "Update system-wide MCP switches and disabled tools (Admin)")
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping(ApiRoutes.Mcp.CONFIG)
    public ResponseEntity<McpAdminConfigResponse> updateAdminConfig(
            @Valid @RequestBody UpdateMcpAdminConfigRequest request,
            Authentication authentication) {
        mcpKeys.updateAdminConfig(request, authentication);
        return getAdminConfig();
    }

    @Operation(summary = "List all MCP keys across all users (Admin)")
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping(ApiRoutes.Mcp.ADMIN_KEYS)
    public ResponseEntity<List<McpKeyResponse>> listAllKeysForAdmin(Authentication authentication) {
        return ResponseEntity.ok(mcpKeys.listAllKeysForAdmin(authentication));
    }

    private ResponseEntity<McpRpcResponse> dispatchMcp(
            String sessionId, McpRpcRequest body, Authentication authentication) {
        String effectiveSession =
                StringUtils.hasText(sessionId) ? sessionId.trim() : UUID.randomUUID().toString();
        McpRpcResponse response = mcpProtocol.handleMessage(body, authentication);
        if (response == null) {
            return ResponseEntity.accepted().header(SESSION_HEADER, effectiveSession).build();
        }
        return ResponseEntity.ok().header(SESSION_HEADER, effectiveSession).body(response);
    }
}
